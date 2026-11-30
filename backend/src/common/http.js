import { z } from "zod";
export class AppError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
export const fail = (status, code, message) => {
  throw new AppError(status, code, message);
};
export const forbidden = () =>
  fail(403, "FORBIDDEN", "You do not have access to this action.");
export const missing = () =>
  fail(404, "NOT_FOUND", "This resource could not be found.");
export const send = (res, data, status = 200) =>
  res.status(status).json({ data });
export const parse = (schema, value) => {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Please check the supplied values.",
      result.error.issues.map((issue) => ({
        field: issue.path.join(".") || issue.keys?.join(", ") || "request",
        message: issue.message,
      })),
    );
  return result.data;
};
export const id = z.number().int().min(1).max(4294967295);
export const queryId = z
  .string()
  .regex(/^[1-9][0-9]*$/)
  .transform(Number)
  .pipe(id);
export const pageKeys = {
  q: z.string().trim().max(100).optional(),
  page: queryId.default(1),
  limit: queryId.refine((v) => v <= 100).default(20),
};
export const bool = z
  .enum(["true", "false"])
  .transform((value) => value === "true");
export const text = (max) => z.string().trim().min(1).max(max);
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const password = z
  .string()
  .min(10)
  .refine(
    (value) => Buffer.byteLength(value) <= 72,
    "Use at most 72 UTF-8 bytes.",
  );
export const body = (keys) => z.strictObject(keys);
export const patch = (keys) =>
  body(
    Object.fromEntries(
      Object.entries(keys).map(([key, value]) => [key, value.optional()]),
    ),
  ).refine(
    (value) => Object.keys(value).length > 0,
    "Provide at least one field.",
  );
export const userDto = ({ id, fullName, email, role, isActive }) => ({
  id,
  fullName,
  email,
  role,
  isActive,
});
export const iso = (value) =>
  new Date(
    typeof value === "string" && !/[Zz]|[+-]\d\d:\d\d$/.test(value)
      ? value.replace(" ", "T") + "Z"
      : value,
  ).toISOString();
export const like = (value) => "%" + value.replace(/[!%_]/g, "!$&") + "%";
export const pageResult = (data, { page, limit }, total) => ({
  data,
  meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
});
