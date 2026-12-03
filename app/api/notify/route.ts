import {
  hasValidEditSession,
  isSameOriginMutation,
} from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";

export const dynamic = "force-dynamic";

const DEFAULT_RECIPIENT = "henrique.nascimento@alphabeto.com";
const ALLOWED_ACTIONS = new Set([
  "Nova cartela adicionada",
  "Nova impressora adicionada",
  "Cor adicionada",
  "Cor editada",
]);

type Snapshot = {
  hex: string;
  name: string;
  reference: string;
  rgb: string;
};

type Modification = {
  action: string;
  after: Snapshot | null;
  before: Snapshot | null;
  changeId: string;
  colorCount: number | null;
  paletteTitle: string;
  printerName: string;
  season: string;
};

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLength)
    : "";
}

function cleanSnapshot(value: unknown): Snapshot | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  return {
    name: cleanText(source.name, 120),
    reference: cleanText(source.reference, 40),
    rgb: cleanText(source.rgb, 40),
    hex: cleanText(source.hex, 16).toUpperCase(),
  };
}

function parseModification(value: unknown): Modification | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const action = cleanText(source.action, 40);
  const changeId = cleanText(source.changeId, 100);
  const paletteTitle = cleanText(source.paletteTitle, 160);
  const printerName = cleanText(source.printerName, 80);
  const season = cleanText(source.season, 40);
  const rawColorCount = Number(source.colorCount);
  if (
    !ALLOWED_ACTIONS.has(action) ||
    !/^[A-Za-z0-9_-]{8,100}$/.test(changeId) ||
    !paletteTitle
  ) {
    return null;
  }
  return {
    action,
    changeId,
    paletteTitle,
    printerName,
    season,
    colorCount: Number.isInteger(rawColorCount)
      ? Math.max(0, Math.min(2_000, rawColorCount))
      : null,
    before: cleanSnapshot(source.before),
    after: cleanSnapshot(source.after),
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function snapshotRows(label: string, snapshot: Snapshot | null): string {
  if (!snapshot) return "";
  return [
    '<tr><th colspan="2" style="padding:14px 12px 6px;text-align:left;color:#f27f0c;font-size:12px;text-transform:uppercase;letter-spacing:.08em">',
    escapeHtml(label),
    '</th></tr>',
    '<tr><td style="padding:6px 12px;color:#66706e">Nome</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(snapshot.name || "—"),
    '</td></tr>',
    '<tr><td style="padding:6px 12px;color:#66706e">Referência</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(snapshot.reference || "—"),
    '</td></tr>',
    '<tr><td style="padding:6px 12px;color:#66706e">RGB</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(snapshot.rgb || "—"),
    '</td></tr>',
    '<tr><td style="padding:6px 12px;color:#66706e">Hexadecimal</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(snapshot.hex || "—"),
    '</td></tr>',
  ].join("");
}

function buildEmail(modification: Modification): {
  html: string;
  subject: string;
  text: string;
} {
  const changedAt = new Date();
  const localTime = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "full",
    timeStyle: "medium",
  }).format(changedAt);
  const timestamp = localTime + " (horário de Brasília)";
  const subject =
    "[ALPHA CARTELAS] " +
    modification.action +
    " — " +
    modification.paletteTitle;
  const textParts = [
    "ALPHA CARTELAS — alteração registrada",
    "Ação: " + modification.action,
    "Impressora: " + (modification.printerName || "Cores Digitais"),
    "Cartela: " + modification.paletteTitle,
    "Coleção: " + (modification.season || "—"),
    modification.colorCount === null
      ? null
      : "Quantidade de cores: " + modification.colorCount,
    "Data e hora: " + timestamp,
    modification.before
      ? "Antes: " +
        modification.before.name +
        " | " +
        modification.before.reference +
        " | " +
        modification.before.rgb +
        " | " +
        modification.before.hex
      : null,
    modification.after
      ? "Depois: " +
        modification.after.name +
        " | " +
        modification.after.reference +
        " | " +
        modification.after.rgb +
        " | " +
        modification.after.hex
      : null,
  ].filter((value): value is string => Boolean(value));

  const colorCountRow =
    modification.colorCount === null
      ? ""
      : '<tr><td style="padding:6px 12px;color:#66706e">Quantidade de cores</td><td style="padding:6px 12px;font-weight:700">' +
        modification.colorCount +
        "</td></tr>";

  const printerRow =
    '<tr><td style="padding:6px 12px;color:#66706e">Impressora</td><td style="padding:6px 12px;font-weight:700">' +
    escapeHtml(modification.printerName || "Cores Digitais") +
    "</td></tr>";

  const html = [
    '<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f6f5;font-family:Arial,sans-serif;color:#17211f">',
    '<div style="max-width:640px;margin:0 auto;padding:28px 16px">',
    '<div style="background:#101918;border-radius:16px 16px 0 0;padding:22px 24px;color:white">',
    '<div style="color:#ff8500;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase">ALPHA CARTELAS</div>',
    '<h1 style="font-size:22px;line-height:1.25;margin:8px 0 0">Alteração registrada</h1></div>',
    '<div style="background:white;border:1px solid #dde3e1;border-top:0;border-radius:0 0 16px 16px;padding:20px 12px 24px">',
    '<table role="presentation" style="border-collapse:collapse;width:100%;font-size:14px">',
    '<tr><td style="padding:6px 12px;color:#66706e">Ação</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(modification.action),
    "</td></tr>",
    printerRow,
    '<tr><td style="padding:6px 12px;color:#66706e">Cartela</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(modification.paletteTitle),
    '</td></tr><tr><td style="padding:6px 12px;color:#66706e">Coleção</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(modification.season || "—"),
    "</td></tr>",
    colorCountRow,
    '<tr><td style="padding:6px 12px;color:#66706e">Data e hora</td><td style="padding:6px 12px;font-weight:700">',
    escapeHtml(timestamp),
    "</td></tr>",
    snapshotRows("Antes", modification.before),
    snapshotRows(modification.before ? "Depois" : "Dados da cor", modification.after),
    "</table></div>",
    '<p style="margin:14px 4px 0;color:#7b8582;font-size:11px">Notificação automática do ALPHA CARTELAS · Desenvolvido por Henrique Design</p>',
    "</div></body></html>",
  ].join("");

  return { subject, text: textParts.join("\n"), html };
}

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return json({ ok: false, code: "origin_rejected" }, 403);
  }

  const runtime = getAlphaCartelasRuntimeEnv();
  if (!runtime.EDIT_SESSION_SECRET) {
    return json({ ok: false, code: "session_not_configured" }, 503);
  }
  if (!(await hasValidEditSession(request, runtime.EDIT_SESSION_SECRET))) {
    return json({ ok: false, code: "edit_session_required" }, 401);
  }
  if (!runtime.RESEND_API_KEY || !runtime.RESEND_FROM_EMAIL) {
    return json({ ok: false, code: "email_not_configured" }, 503);
  }

  let modification: Modification | null = null;
  try {
    modification = parseModification(await request.json());
  } catch {
    return json({ ok: false, code: "invalid_request" }, 400);
  }
  if (!modification) {
    return json({ ok: false, code: "invalid_request" }, 400);
  }

  const recipient =
    cleanText(runtime.NOTIFICATION_TO_EMAIL, 200) || DEFAULT_RECIPIENT;
  const email = buildEmail(modification);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + runtime.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "alpha-cartelas-" + modification.changeId,
      "User-Agent": "alpha-cartelas/1.0",
    },
    body: JSON.stringify({
      from: runtime.RESEND_FROM_EMAIL,
      to: [recipient],
      subject: email.subject,
      html: email.html,
      text: email.text,
      tags: [
        { name: "app", value: "alpha_cartelas" },
        {
          name: "action",
          value: modification.action.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        },
      ],
    }),
  });

  if (!response.ok) {
    console.error("Resend rejected an ALPHA CARTELAS notification", {
      status: response.status,
    });
    return json({ ok: false, code: "email_provider_error" }, 502);
  }

  const providerResult = (await response.json().catch(() => ({}))) as {
    id?: string;
  };
  return json({ ok: true, id: providerResult.id ?? null });
}
