import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import bcrypt from "bcrypt";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env.js";
import { User } from "../../models/index.js";
import {
  body,
  email,
  fail,
  forbidden,
  parse,
  send,
  userDto,
} from "../../common/http.js";

export const cookieName = "gearloan.sid";
export const lifetime = 8 * 60 * 60 * 1000;
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/",
};
const token = () => randomBytes(32).toString("hex");
const fallback = await bcrypt.hash(token(), 12);
const fingerprint = (hash) =>
  createHmac("sha256", env.SESSION_SECRET).update(hash).digest("hex");
const equal = (left, right) =>
  typeof left === "string" &&
  typeof right === "string" &&
  /^[0-9a-f]{64}$/.test(left) &&
  /^[0-9a-f]{64}$/.test(right) &&
  timingSafeEqual(Buffer.from(left), Buffer.from(right));
const sessionCall = (req, method) =>
  new Promise((resolve, reject) =>
    req.session[method]((error) => (error ? reject(error) : resolve())),
  );
const credentials = body({
  email,
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value) <= 72),
});
const throttle = (limit, keyGenerator) =>
  rateLimit({
    limit,
    windowMs: 15 * 60 * 1000,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: () =>
      fail(429, "RATE_LIMITED", "Too many sign-in attempts. Try again later."),
  });
export const auth = Router();
export function csrf(req, res, next) {
  if (["POST", "PATCH"].includes(req.method)) {
    const origin = req.get("origin");
    if (
      (origin && !env.APP_ORIGIN.has(origin)) ||
      !equal(req.get("x-csrf-token"), req.session.csrfToken)
    )
      fail(403, "CSRF_INVALID", "Refresh your session and try again.");
  }
  next();
}
export async function authenticated(req, res, next) {
  const user = req.session.userId && (await User.findByPk(req.session.userId));
  if (
    !user?.isActive ||
    !equal(req.session.fingerprint, fingerprint(user.passwordHash))
  ) {
    if (req.session.userId) await sessionCall(req, "destroy");
    fail(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  req.user = userDto(user);
  next();
}
export const requires = (role) => (req, res, next) => {
  if (req.user.role !== role) forbidden();
  next();
};
auth.get("/csrf", (req, res) => {
  req.session.csrfToken ??= token();
  send(res, { csrfToken: req.session.csrfToken });
});
auth.post(
  "/login",
  throttle(25),
  (req, res, next) => {
    req.credentials = parse(credentials, req.body);
    next();
  },
  throttle(10, (req) => req.credentials.email),
  async (req, res) => {
    const user = await User.findOne({
      where: { email: req.credentials.email },
    });
    const valid = await bcrypt.compare(
      req.credentials.password,
      user?.passwordHash ?? fallback,
    );
    if (!valid || !user?.isActive)
      fail(401, "UNAUTHENTICATED", "Email or password is incorrect.");
    await sessionCall(req, "regenerate");
    Object.assign(req.session, {
      userId: user.id,
      csrfToken: token(),
      fingerprint: fingerprint(user.passwordHash),
    });
    await sessionCall(req, "save");
    send(res, { user: userDto(user), csrfToken: req.session.csrfToken });
  },
);
auth.get("/me", authenticated, (req, res) => send(res, req.user));
auth.post("/logout", authenticated, async (req, res) => {
  await sessionCall(req, "destroy");
  res.clearCookie(cookieName, cookieOptions).status(204).end();
});
