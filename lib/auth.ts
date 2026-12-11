import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "ops_dashboard_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

interface SessionPayload {
  email: string;
  expiresAt: number;
}

interface AuthConfig {
  email: string;
  password: string;
  secret: string;
}

export function getAuthConfig(): AuthConfig | null {
  const development = process.env.NODE_ENV !== "production";
  const email = process.env.DASHBOARD_ADMIN_EMAIL ?? (development ? "admin@example.com" : "");
  const password = process.env.DASHBOARD_ADMIN_PASSWORD ?? (development ? "ops-demo-2026" : "");
  const secret = process.env.AUTH_SECRET ?? (development ? "local-development-session-key-change-before-deploy" : "");

  if (!email || !password || !secret) return null;
  if (!development && (password.length < 12 || secret.length < 32 || secret.startsWith("replace-with"))) {
    return null;
  }
  return { email: email.toLowerCase(), password, secret };
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createSession(email: string, secret: string): { token: string; maxAge: number } {
  const maxAge = SESSION_TTL_SECONDS;
  const payload: SessionPayload = {
    email,
    expiresAt: Math.floor(Date.now() / 1000) + maxAge,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { token: `${encodedPayload}.${sign(encodedPayload, secret)}`, maxAge };
}

export function verifySession(token: string | undefined, secret: string): SessionPayload | null {
  if (!token) return null;
  const [encodedPayload, signature, extra] = token.split(".");
  if (!encodedPayload || !signature || extra) return null;

  const expected = sign(encodedPayload, secret);
  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (receivedBuffer.length !== expectedBuffer.length || !timingSafeEqual(receivedBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as SessionPayload;
    if (typeof payload.email !== "string" || typeof payload.expiresAt !== "number") return null;
    if (payload.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function credentialsMatch(email: string, password: string, config: AuthConfig): boolean {
  const emailHash = createHash("sha256").update(email.trim().toLowerCase()).digest();
  const expectedEmailHash = createHash("sha256").update(config.email).digest();
  const passwordHash = createHash("sha256").update(password).digest();
  const expectedPasswordHash = createHash("sha256").update(config.password).digest();
  return timingSafeEqual(emailHash, expectedEmailHash) && timingSafeEqual(passwordHash, expectedPasswordHash);
}

export function isDevelopmentDemoLogin(email: string, password: string, environment = process.env.NODE_ENV): boolean {
  return environment !== "production" && email === "*******" && password === "*******";
}
