// Admin sign-in. The email and password come from the ADMIN_EMAIL and
// ADMIN_PASSWORD environment variables set in Vercel; they are never stored in code.
import crypto from "node:crypto";

const COOKIE = "pyrox_admin";
const MAX_AGE = 60 * 60 * 8; // 8 hours

export function loginConfigured() {
  return Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
}

// Signing key: changes whenever the admin email, password or SESSION_SECRET
// changes, which signs out every existing session.
function key() {
  return crypto
    .createHash("sha256")
    .update(`${process.env.SESSION_SECRET || ""}|${process.env.ADMIN_EMAIL}|${process.env.ADMIN_PASSWORD}`)
    .digest();
}

function sameText(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkLogin(email, password) {
  if (!loginConfigured()) return false;
  const okEmail = sameText(String(email || "").trim().toLowerCase(), process.env.ADMIN_EMAIL.trim().toLowerCase());
  const okPass = sameText(String(password || ""), process.env.ADMIN_PASSWORD);
  return okEmail && okPass;
}

function sign(payload) {
  return crypto.createHmac("sha256", key()).update(payload).digest("base64url");
}

function makeToken() {
  const payload = Buffer.from(JSON.stringify({ x: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function validToken(token) {
  if (!loginConfigured() || typeof token !== "string") return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !sameText(sig, sign(payload))) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()).x > Date.now();
  } catch {
    return false;
  }
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const isLocalHost = req => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(String(req.headers.host || ""));

export function isAdmin(req) {
  return validToken(cookies(req)[COOKIE]);
}

export function signInCookie(req) {
  return `${COOKIE}=${makeToken()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${isLocalHost(req) ? "" : "; Secure"}`;
}

export function signOutCookie(req) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${isLocalHost(req) ? "" : "; Secure"}`;
}
