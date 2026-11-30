import express, { Router } from "express";
import session from "express-session";
import sessionFactory from "express-mysql-session";
import helmet from "helmet";
import winston from "winston";
import { rateLimit } from "express-rate-limit";
import swagger from "swagger-ui-express";
import { parse as yaml } from "yaml";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { env, database } from "./config/env.js";
import { db } from "./models/index.js";
import { AppError, missing, fail } from "./common/http.js";
import {
  auth,
  authenticated,
  cookieName,
  cookieOptions,
  csrf,
  lifetime,
} from "./modules/auth/router.js";
import { categories } from "./modules/categories/router.js";
import { users } from "./modules/users/router.js";
import { equipment } from "./modules/equipment/router.js";
import { loans } from "./modules/loans/router.js";
import { dashboard } from "./modules/dashboard/router.js";
export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
  ),
  transports: [new winston.transports.Console()],
});
const MySQLStore = sessionFactory(session);
const assets = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
const queryRoutes = new Set(["/users", "/equipment", "/loans"]);
const conflict = (error, req) => {
  const driver = error.original;
  if (["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(driver?.code))
    return new AppError(
      409,
      "CONCURRENT_UPDATE",
      "The record changed. Refresh and try again.",
    );
  if (error.name === "SequelizeUniqueConstraintError") {
    const type = req.path.split("/")[3];
    const codes = {
      users: ["DUPLICATE_EMAIL", "This email address is already registered."],
      categories: ["DUPLICATE_CATEGORY", "This category name already exists."],
      equipment: ["DUPLICATE_ASSET_CODE", "This asset code is already in use."],
      loans: [
        "EQUIPMENT_UNAVAILABLE",
        "This equipment is already reserved or borrowed.",
      ],
    };
    const [code, message] = codes[type] ?? [
      "CONCURRENT_UPDATE",
      "The record changed. Refresh and try again.",
    ];
    return new AppError(409, code, message);
  }
};
export function createApp() {
  const app = express();
  if (env.TRUST_PROXY) app.set("trust proxy", 1);
  const store = new MySQLStore({
    ...database,
    createDatabaseTable: false,
    expiration: lifetime,
    charset: "utf8mb4_bin",
  });
  const api = Router();
  app.use((req, res, next) => {
    const start = Date.now();
    const path = req.path;
    req.requestId = randomUUID();
    res.set("X-Request-Id", req.requestId);
    res.on("finish", () =>
      logger.info("request", {
        requestId: req.requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Date.now() - start,
        userId: req.user?.id,
        errorCode: res.locals.errorCode,
      }),
    );
    next();
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: env.NODE_ENV === "production" ? [] : null,
        },
      },
    }),
  );
  app.get("/api/v1/health", async (req, res) => {
    if (Object.keys(req.query).length)
      fail(
        400,
        "VALIDATION_ERROR",
        "This endpoint accepts no query parameters.",
      );
    try {
      await db.authenticate();
      res.json({ data: { status: "ok" } });
    } catch {
      res.status(503).json({
        error: {
          code: "DB_UNAVAILABLE",
          message: "Database is unavailable.",
          requestId: req.requestId,
          details: [],
        },
      });
    }
  });
  app.use("/api/v1", api);
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.use(
    rateLimit({
      windowMs: 60_000,
      limit: 240,
      legacyHeaders: false,
      standardHeaders: "draft-8",
      handler: () =>
        fail(
          429,
          "RATE_LIMITED",
          "Too many requests. Please try again shortly.",
        ),
    }),
  );
  api.use(express.json({ limit: "32kb" }));
  api.use(
    session({
      store,
      name: cookieName,
      secret: env.SESSION_SECRET,
      saveUninitialized: false,
      resave: false,
      cookie: { ...cookieOptions, maxAge: lifetime },
    }),
  );
  api.use((req, res, next) => {
    if (
      Object.keys(req.query).length &&
      !(req.method === "GET" && queryRoutes.has(req.path.replace(/\/$/, "")))
    ) {
      fail(
        400,
        "VALIDATION_ERROR",
        "This endpoint accepts no query parameters.",
      );
    }
    if (
      req.path.replace(/\/$/, "") === "/auth/logout" &&
      req.method === "POST" &&
      !(
        req.body === undefined ||
        (req.body &&
          Object.getPrototypeOf(req.body) === Object.prototype &&
          !Object.keys(req.body).length)
      )
    ) {
      fail(400, "VALIDATION_ERROR", "Sign-out accepts an empty request.");
    }
    next();
  });
  api.use(csrf);
  api.use("/auth", auth);
  for (const [path, route] of Object.entries({
    users,
    categories,
    equipment,
    loans,
    dashboard,
  })) {
    api.use("/" + path, authenticated, route);
  }
  api.use(missing);
  if (env.ENABLE_API_DOCS && env.NODE_ENV !== "production") {
    const contract = yaml(
      readFileSync(new URL("../../docs/openapi.yaml", import.meta.url), "utf8"),
    );
    app.get("/api/openapi.json", (req, res) => res.json(contract));
    app.use(
      "/api/docs",
      swagger.serve,
      swagger.setup(contract, { swaggerOptions: { validatorUrl: null } }),
    );
  }
  app.use("/api", missing);
  app.use(express.static(assets));
  app.use((req, res, next) => {
    if (
      req.method === "GET" &&
      req.get("Accept")?.includes("text/html") &&
      !req.path.startsWith("/assets/") &&
      !/\.[^/]+$/.test(req.path)
    )
      return res.sendFile("index.html", { root: assets });
    next();
  });
  app.use(missing);
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    let safe = err instanceof AppError ? err : conflict(err, req);
    if (!safe && ["entity.parse.failed", "entity.too.large"].includes(err.type))
      safe = new AppError(
        400,
        "VALIDATION_ERROR",
        "Submit valid JSON within 32 KB.",
      );
    if (!safe) {
      logger.error("request failed", {
        requestId: req.requestId,
        type: err.name,
        driverCode: err.original?.code,
        stack: err.stack?.split("\n").slice(1, 7).join("\n"),
      });
      safe = new AppError(
        500,
        "INTERNAL_ERROR",
        "Something went wrong. Please try again.",
      );
    }
    res.locals.errorCode = safe.code;
    res.status(safe.status).json({
      error: {
        code: safe.code,
        message: safe.message,
        requestId: req.requestId,
        details: safe.details,
      },
    });
  });
  return { app, store };
}
