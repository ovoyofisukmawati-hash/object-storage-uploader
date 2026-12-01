import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE_NAME = "ruang-berkas-session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function sessionSecret() {
  const secret = process.env.APP_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("APP_SESSION_SECRET must be at least 32 characters.");
  return secret;
}

function signature(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function passwordMatches(candidate: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("ADMIN_PASSWORD is not configured.");
  const left = createHmac("sha256", "password-check").update(candidate).digest();
  const right = createHmac("sha256", "password-check").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function setSessionCookie(response: NextResponse) {
  const issuedAt = Math.floor(Date.now() / 1000).toString();
  const value = `${issuedAt}.${signature(issuedAt)}`;
  response.cookies.set(COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export async function hasValidSession() {
  try {
    const jar = await cookies();
    const value = jar.get(COOKIE_NAME)?.value;
    if (!value) return false;
    const [issuedAt, supplied, extra] = value.split(".");
    if (!issuedAt || !supplied || extra) return false;
    const timestamp = Number(issuedAt);
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isSafeInteger(timestamp) || timestamp > now + 60 || now - timestamp > SESSION_SECONDS) return false;
    const expected = signature(issuedAt);
    const actualBuffer = Buffer.from(supplied);
    const expectedBuffer = Buffer.from(expected);
    return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

export function unauthorized() {
  return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
}
