type AlphaCartelasRuntimeEnv = {
  DB?: D1Database;
  BUCKET?: R2Bucket;
  EDIT_SESSION_SECRET?: string;
  NOTIFICATION_TO_EMAIL?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
};

export function getAlphaCartelasRuntimeEnv(): AlphaCartelasRuntimeEnv {
  const runtime = globalThis as typeof globalThis & {
    __ALPHA_CARTELAS_ENV__?: AlphaCartelasRuntimeEnv;
  };
  return runtime.__ALPHA_CARTELAS_ENV__ ?? process.env;
}
