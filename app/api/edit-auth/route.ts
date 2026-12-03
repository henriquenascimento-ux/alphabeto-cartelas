import {
  createEditSessionToken,
  editSessionCookie,
  expiredEditSessionCookie,
  hasValidEditSession,
  isSameOriginMutation,
  verifyEditPassword,
} from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";

export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function json(
  body: Record<string, unknown>,
  status = 200,
  headers: HeadersInit = {},
): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function clientKey(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

function attemptState(key: string): { count: number; resetAt: number } {
  const now = Date.now();
  if (failedAttempts.size > 1_000) {
    for (const [candidate, state] of failedAttempts) {
      if (state.resetAt <= now) failedAttempts.delete(candidate);
    }
  }
  const current = failedAttempts.get(key);
  if (!current || current.resetAt <= now) {
    return { count: 0, resetAt: now + WINDOW_MS };
  }
  return current;
}

export async function GET(request: Request): Promise<Response> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET) {
    return json({ authenticated: false, code: "session_not_configured" }, 503);
  }
  return json({
    authenticated: await hasValidEditSession(request, EDIT_SESSION_SECRET),
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return json({ authenticated: false, code: "origin_rejected" }, 403);
  }
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET) {
    return json({ authenticated: false, code: "session_not_configured" }, 503);
  }

  const key = clientKey(request);
  const state = attemptState(key);
  if (state.count >= MAX_FAILED_ATTEMPTS) {
    return json({ authenticated: false, code: "too_many_attempts" }, 429, {
      "Retry-After": String(Math.ceil((state.resetAt - Date.now()) / 1000)),
    });
  }

  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === "string") password = body.password.slice(0, 128);
  } catch {
    return json({ authenticated: false, code: "invalid_request" }, 400);
  }

  if (!(await verifyEditPassword(password))) {
    failedAttempts.set(key, { ...state, count: state.count + 1 });
    return json({ authenticated: false, code: "invalid_password" }, 401);
  }

  failedAttempts.delete(key);
  const token = await createEditSessionToken(EDIT_SESSION_SECRET);
  return json(
    { authenticated: true },
    200,
    { "Set-Cookie": editSessionCookie(token) },
  );
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return json({ authenticated: false, code: "origin_rejected" }, 403);
  }
  return json(
    { authenticated: false },
    200,
    { "Set-Cookie": expiredEditSessionCookie() },
  );
}
