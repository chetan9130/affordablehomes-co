/**
 * Repeatable, idempotent import script to migrate local `src/data/custom_*.json`
 * operational records into Supabase before removing tracked JSON files.
 *
 * Usage:
 *   npx tsx migration/scripts/import_custom_json_to_supabase.ts --dry-run
 *   npx tsx migration/scripts/import_custom_json_to_supabase.ts --apply
 */
import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const isApply = process.argv.includes("--apply");
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!supabaseUrl || !serviceRoleKey || serviceRoleKey.startsWith("postgres")) {
  console.error("ERROR: NEXT_PUBLIC_SUPABASE_URL and a valid SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const DATA_DIR = path.join(process.cwd(), "src", "data");

function readJsonArray(filename: string): any[] {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function importTable(filename: string, table: string, onConflict: string, transform?: (row: any) => any) {
  const rows = readJsonArray(filename);
  const mapped = transform ? rows.map(transform).filter(Boolean) : rows;
  console.log(`[${isApply ? "APPLY" : "DRY-RUN"}] ${filename} -> public.${table}: ${mapped.length} record(s)`);

  if (!isApply || mapped.length === 0) return;

  const { error } = await supabase.from(table).upsert(mapped, { onConflict });
  if (error) {
    console.error(`  FAILED ${table}:`, error.message);
  } else {
    console.log(`  OK ${table}: upserted ${mapped.length} record(s).`);
  }
}

async function main() {
  console.log(`Starting custom JSON -> Supabase migration (mode=${isApply ? "APPLY" : "DRY-RUN"})`);

  await importTable("custom_customers.json", "customers", "email", (c) => ({
    id: c.id,
    email: c.email,
    name: c.name,
    phone: c.phone || null,
    password_hash: c.password_hash || null,
    email_verified: Boolean(c.email_verified),
    status: c.status || "ACTIVE",
    created_at: c.created_at || new Date().toISOString(),
  }));

  await importTable("custom_leads.json", "leads", "id", (l) => ({
    id: l.id,
    name: l.name,
    email: l.email,
    phone: l.phone || null,
    zip: l.zip || null,
    project_type: l.projectType || l.project_type || null,
    interest: l.interest || null,
    budget: l.budget || null,
    message: l.message || null,
    source: l.source || "WEBSITE",
    status: l.status || "NEW",
    created_at: l.createdAt || l.created_at || new Date().toISOString(),
  }));

  await importTable("custom_orders.json", "orders", "order_number", (o) => ({
    id: o.id,
    order_number: o.order_number,
    customer_id: o.customer_id || null,
    customer_name: o.customer_name,
    customer_email: o.customer_email,
    customer_phone: o.customer_phone || null,
    total_amount: Number(o.total_amount) || 0,
    currency: o.currency || "USD",
    payment_method: o.payment_method || "STRIPE",
    payment_status: o.payment_status || "PENDING",
    order_status: o.order_status || "PROCESSING",
    payment_id: o.payment_id || null,
    stripe_payment_intent_id: o.stripe_payment_intent_id || null,
    stripe_refund_id: o.stripe_refund_id || null,
    created_at: o.created_at || new Date().toISOString(),
  }));

  console.log("Migration run complete. NOTE: Active session tokens (custom_admin_sessions.json, custom_customer_sessions.json) are intentionally NOT imported and must be invalidated.");
}

main().catch((err) => {
  console.error("Migration script failed:", err);
  process.exit(1);
});
