export type AppError = Error & { msg?: string; error_code?: string };

/** JavaScript can throw arbitrary values, including plain API error objects. */
export function normalizeError(value: unknown): AppError {
  if (value instanceof Error) return value;
  const fields = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const error: AppError = new Error(
    typeof fields.message === "string" ? fields.message : String(value ?? "Unknown error"),
    { cause: value },
  );
  if (typeof fields.msg === "string") error.msg = fields.msg;
  if (typeof fields.error_code === "string") error.error_code = fields.error_code;
  return error;
}
