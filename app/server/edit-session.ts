const SESSION_COOKIE_NAME = "alpha_cartelas_edit_session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const EDIT_PASSWORD_SHA256 =
  "2618be5da8aefa55ea5834d506110cf6fab41a09236ffaa6798f8a1a83125a9c";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |=
      (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hmac(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value),
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

function readCookie(request: Request, name: string): string | null {
  const cookies = request.headers.get("cookie") ?? "";
  for (const entry of cookies.split(";")) {
    const separator = entry.indexOf("=");
    if (separator < 0) continue;
    if (entry.slice(0, separator).trim() !== name) continue;
    return entry.slice(separator + 1).trim() || null;
  }
  return null;
}

export async function verifyEditPassword(password: string): Promise<boolean> {
  const passwordHash = await sha256Hex(password);
  return constantTimeEqual(passwordHash, EDIT_PASSWORD_SHA256);
}

export async function createEditSessionToken(secret: string): Promise<string> {
  const payload = bytesToBase64Url(
    encoder.encode(
      JSON.stringify({
        exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
        nonce: crypto.randomUUID(),
      }),
    ),
  );
  return payload + "." + (await hmac(payload, secret));
}

export async function getVerifiedEditSessionExpiry(
  request: Request,
  secret: string,
): Promise<number | null> {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!token) return null;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const payload = token.slice(0, separator);
  const suppliedSignature = token.slice(separator + 1);
  const expectedSignature = await hmac(payload, secret);
  if (!constantTimeEqual(suppliedSignature, expectedSignature)) return null;

  try {
    const parsed = JSON.parse(decoder.decode(base64UrlToBytes(payload))) as {
      exp?: number;
    };
    return Number.isFinite(parsed.exp) && Number(parsed.exp) > Math.floor(Date.now() / 1000)
      ? Number(parsed.exp) * 1000 : null;
  } catch {
    return null;
  }
}

export async function hasValidEditSession(request: Request, secret: string): Promise<boolean> {
  return await getVerifiedEditSessionExpiry(request, secret) !== null;
}

export function editSessionCookie(token: string): string {
  return [
    SESSION_COOKIE_NAME + "=" + token,
    "Path=/",
    "Max-Age=" + SESSION_DURATION_SECONDS,
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
  ].join("; ");
}

export function expiredEditSessionCookie(): string {
  return [
    SESSION_COOKIE_NAME + "=",
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
  ].join("; ");
}

export function isSameOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
}
