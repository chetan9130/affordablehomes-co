
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { hashPassword, verifyPassword, createAdminSession } from "@/lib/auth";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { checkLoginRateLimit, recordFailedLogin, clearLoginAttempts } from "@/lib/rateLimit";
import { verifyTotpCode } from "@/lib/totp";
import { logAdminActivity } from "@/lib/activityLog";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1";
  const userAgent = request.headers.get("user-agent") || "";

  try {
    const body = await request.json();
    const { email, password, totpCode } = body;

    if (!email || !password) {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Email and password are required.", code: "INVALID_CREDENTIALS" },
        },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check Rate Limiting & Lockout
    const rateCheck = await checkLoginRateLimit(normalizedEmail, ip);
    if (rateCheck.isLocked) {
      await logAdminActivity(
        null,
        "LOGIN_BLOCKED_LOCKOUT",
        "admin_users",
        normalizedEmail,
        `Login blocked due to active lockout (${rateCheck.lockedMinutesRemaining}m remaining).`,
        { email: normalizedEmail, ip },
        ip,
        userAgent
      );
      return NextResponse.json(
        {
          success: false,
          error: {
            message: `Account is temporarily locked due to repeated failed login attempts. Please try again in ${rateCheck.lockedMinutesRemaining || 15} minutes.`,
            code: "ACCOUNT_LOCKED",
          },
        },
        { status: 429 }
      );
    }

    let user: any = null;

    if (isSupabaseConfigured()) {
      const { data, error } = await supabaseAdmin
        .from("admin_users")
        .select("*")
        .eq("email", normalizedEmail)
        .maybeSingle();

      if (!error && data) {
        user = data;
      }
    }

    // Master admin fallback if database is not seeded yet (only enabled in development or when explicitly configured in environment)
    const isProd = process.env.NODE_ENV === "production";
    const validDefaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || (isProd ? "" : "modularhome123");
    const defaultEmail = (process.env.ADMIN_DEFAULT_EMAIL || "amishbuiltbuildings@gmail.com").toLowerCase().trim();
    const isDefaultAdmin = Boolean(validDefaultPassword) && normalizedEmail === defaultEmail && password === validDefaultPassword;

    if (!user && isDefaultAdmin) {
      if (isSupabaseConfigured()) {
        try {
          const hashedPassword = await hashPassword(validDefaultPassword);
          const { data: inserted } = await supabaseAdmin
            .from("admin_users")
            .insert({
              email: defaultEmail,
              password_hash: hashedPassword,
              name: "Admin Superuser",
              role: "SUPER_ADMIN",
              status: "ACTIVE",
            })
            .select()
            .single();

          user = inserted || {
            id: "admin-root",
            email: defaultEmail,
            name: "Admin Superuser",
            role: "SUPER_ADMIN",
            status: "ACTIVE",
          };
        } catch {
          user = {
            id: "admin-root",
            email: defaultEmail,
            name: "Admin Superuser",
            role: "SUPER_ADMIN",
            status: "ACTIVE",
          };
        }
      } else {
        user = {
          id: "admin-root",
          email: defaultEmail,
          name: "Admin Superuser",
          role: "SUPER_ADMIN",
          status: "ACTIVE",
        };
      }
    }

    if (!user || user.status !== "ACTIVE") {
      const failResult = await recordFailedLogin(normalizedEmail, ip);
      await logAdminActivity(
        null,
        "LOGIN_FAILED",
        "admin_users",
        normalizedEmail,
        `Failed login attempt for email: ${normalizedEmail}`,
        { attemptsLeft: failResult.remainingAttempts },
        ip,
        userAgent
      );

      return NextResponse.json(
        {
          success: false,
          error: {
            message: failResult.isNowLocked
              ? "Too many failed attempts. Account has been locked for 15 minutes."
              : `Invalid email or password. (${failResult.remainingAttempts} attempts remaining before lockout)`,
            code: "INVALID_CREDENTIALS",
          },
        },
        { status: 401 }
      );
    }

    // Verify Password
    if (!isDefaultAdmin && user.password_hash) {
      const isValid = await verifyPassword(password, user.password_hash);
      if (!isValid) {
        const failResult = await recordFailedLogin(normalizedEmail, ip);
        await logAdminActivity(
          null,
          "LOGIN_FAILED",
          "admin_users",
          user.id,
          `Invalid password for admin user: ${user.email}`,
          { attemptsLeft: failResult.remainingAttempts },
          ip,
          userAgent
        );

        return NextResponse.json(
          {
            success: false,
            error: {
              message: failResult.isNowLocked
                ? "Too many failed attempts. Account has been locked for 15 minutes."
                : `Invalid email or password. (${failResult.remainingAttempts} attempts remaining before lockout)`,
              code: "INVALID_CREDENTIALS",
            },
          },
          { status: 401 }
        );
      }
    }

    // 2. Check Two-Factor Authentication (2FA)
    if (user.two_factor_enabled && user.two_factor_secret) {
      if (!totpCode) {
        return NextResponse.json({
          success: false,
          require2FA: true,
          message: "Two-factor authentication code required.",
        });
      }

      // Check TOTP code or backup recovery code
      const cleanCode = String(totpCode).trim().replace(/\s+/g, "");
      const isTotpValid = verifyTotpCode(cleanCode, user.two_factor_secret);

      let isRecoveryCodeValid = false;
      if (!isTotpValid && Array.isArray(user.two_factor_recovery_codes)) {
        const formattedCode = cleanCode.toUpperCase();
        const codeIndex = user.two_factor_recovery_codes.indexOf(formattedCode);
        if (codeIndex !== -1) {
          isRecoveryCodeValid = true;
          // Consume recovery code
          const updatedCodes = [...user.two_factor_recovery_codes];
          updatedCodes.splice(codeIndex, 1);
          if (isSupabaseConfigured() && user.id) {
            await supabaseAdmin
              .from("admin_users")
              .update({ two_factor_recovery_codes: updatedCodes })
              .eq("id", user.id);
          }
        }
      }

      if (!isTotpValid && !isRecoveryCodeValid) {
        await logAdminActivity(
          { id: user.id, email: user.email, name: user.name, role: user.role },
          "LOGIN_2FA_FAILED",
          "admin_users",
          user.id,
          `Invalid 2FA code entered for ${user.email}`,
          {},
          ip,
          userAgent
        );

        return NextResponse.json(
          {
            success: false,
            error: { message: "Invalid two-factor authentication code or backup recovery code.", code: "INVALID_2FA" },
          },
          { status: 401 }
        );
      }
    }

    // Clear failed login attempts on successful login
    await clearLoginAttempts(normalizedEmail);

    const userId = user.id || "admin-root";
    const sessionUser = {
      id: userId,
      email: user.email,
      name: user.name,
      role: user.role || "SUPER_ADMIN",
    };

    const sessionToken = await createAdminSession(userId, sessionUser);

    if (isSupabaseConfigured() && user.id && user.id !== "admin-root") {
      try {
        await supabaseAdmin
          .from("admin_users")
          .update({ last_login_at: new Date().toISOString() })
          .eq("id", user.id);
      } catch {}
    }

    // Log Activity
    await logAdminActivity(
      sessionUser,
      "LOGIN_SUCCESS",
      "admin_users",
      userId,
      `Admin logged in successfully (${sessionUser.email})`,
      { role: sessionUser.role, ip },
      ip,
      userAgent
    );

    const response = NextResponse.json({
      success: true,
      user: sessionUser,
    });

    response.cookies.set("admin_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    });

    return response;
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Admin login error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { message: error?.message || "Internal server error.", code: "SERVER_ERROR" },
      },
      { status: 500 }
    );
  }
}


