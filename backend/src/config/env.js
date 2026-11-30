import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
const file = fileURLToPath(
  new URL(
    "../../../" + (process.env.NODE_ENV === "test" ? ".env.test" : ".env"),
    import.meta.url,
  ),
);
if (existsSync(file)) process.loadEnvFile(file);
const bool = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");
const port = z.coerce.number().int().min(1).max(65535);
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: port.default(8080),
  APP_HOST: z.string().default("127.0.0.1"),
  APP_ORIGIN: z
    .string()
    .min(1)
    .transform(
      (value) =>
        new Set(value.split(",").map((part) => new URL(part.trim()).origin)),
    ),
  DB_HOST: z.string().min(1),
  DB_PORT: port,
  DB_NAME: z.string().min(1),
  DB_USER: z
    .string()
    .min(1)
    .refine((v) => v !== "root"),
  DB_PASSWORD: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  ENABLE_API_DOCS: bool,
  TRUST_PROXY: bool,
  LOG_LEVEL: z.enum(["error", "warn", "info", "debug"]).default("info"),
});
const result = schema.safeParse(process.env);
if (!result.success)
  throw new Error(
    "Invalid GearLoan configuration: " +
      result.error.issues.map((issue) => issue.path.join(".")).join(", "),
  );
export const env = result.data;
export const database = {
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
};
