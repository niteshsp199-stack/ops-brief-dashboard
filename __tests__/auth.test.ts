import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createSession, credentialsMatch, isDevelopmentDemoLogin, verifySession } from "@/lib/auth";

const config = {
  email: "admin@example.com",
  password: "a-long-test-password",
  secret: "test-only-session-signing-key",
};

describe("admin session helpers", () => {
  it("creates and verifies a signed session", () => {
    const session = createSession(config.email, config.secret);
    expect(verifySession(session.token, config.secret)?.email).toBe(config.email);
  });

  it("rejects modified tokens and expired sessions", () => {
    const session = createSession(config.email, config.secret);
    expect(verifySession(`${session.token}x`, config.secret)).toBeNull();

    const expiredPayload = Buffer.from(JSON.stringify({ email: config.email, expiresAt: 1 })).toString("base64url");
    const signature = createHmac("sha256", config.secret).update(expiredPayload).digest("base64url");
    expect(verifySession(`${expiredPayload}.${signature}`, config.secret)).toBeNull();
  });

  it("matches the configured admin credentials", () => {
    expect(credentialsMatch("ADMIN@example.com", config.password, config)).toBe(true);
    expect(credentialsMatch(config.email, "wrong-password", config)).toBe(false);
  });

  it("allows the masked one-click demo sign-in only outside production", () => {
    expect(isDevelopmentDemoLogin("*******", "*******", "development")).toBe(true);
    expect(isDevelopmentDemoLogin("*******", "*******", "production")).toBe(false);
  });
});
