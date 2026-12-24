/**
 * Stop reminder e-mails from the link inside them (lib/email/unsubscribe.ts, signed).
 * GET shows a one-button page and changes nothing (mail scanners open links); POST switches them off. Gmail and Yahoo's own
 * "Unsubscribe" button sends the POST directly (RFC 8058, `List-Unsubscribe=One-Click`).
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { stopTokenOk } from "@/lib/email/unsubscribe";

export const dynamic = "force-dynamic";

function page(fr: boolean, title: string, body: string, button?: string, status = 200) {
  const html = `<!doctype html><html lang="${fr ? "fr" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Parlé 7</title></head>
<body style="margin:0;background:#f2f5fa;font-family:Quicksand,system-ui,-apple-system,sans-serif;color:#0a1a50"><main style="max-width:440px;margin:12vh auto 0;padding:0 16px"><div style="background:#fff;border:1px solid #e3e9f2;border-radius:24px;padding:28px">
<img src="/email/logo.png" width="166" height="44" alt="Parlé 7"><h1 style="font-size:24px;line-height:1.25;margin:20px 0 8px">${title}</h1><p style="font-size:16px;line-height:1.55;color:#4a5677;margin:0 0 20px">${body}</p>
${button ? `<form method="post"><button style="width:100%;min-height:52px;border:0;border-radius:14px;background:#002654;color:#fff;font:700 16px inherit;font-family:inherit;cursor:pointer">${button}</button></form>` : ""}
<p style="margin:16px 0 0;font-size:15px"><a href="/app/me" style="color:#1f4e9e;font-weight:700">${fr ? "Mes réglages de notification" : "My notification settings"}</a></p></div></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" } });
}

async function read(req: Request) {
  const q = new URL(req.url).searchParams;
  const user = q.get("u") ?? "";
  return { user, fr: q.get("l") === "fr", ok: await stopTokenOk(user, q.get("t") ?? "") };
}
const badLink = (fr: boolean) =>
  page(fr, fr ? "Ce lien ne fonctionne plus" : "This link no longer works", fr ? "Vous pouvez désactiver les courriels de rappel dans votre profil." : "You can turn reminder e-mails off in your profile.", undefined, 400);

export async function GET(req: Request) {
  const { fr, ok } = await read(req);
  if (!ok) return badLink(fr);
  return page(
    fr,
    fr ? "Arrêter les courriels de rappel ?" : "Stop reminder e-mails?",
    fr ? "Vous ne recevrez plus de courriels de série ni de rappels. Les codes de connexion et les reçus arrivent toujours." : "You won’t get streak or reminder e-mails any more. Sign-in codes and receipts still arrive.",
    fr ? "Arrêter ces courriels" : "Stop these e-mails",
  );
}

export async function POST(req: Request) {
  const { user, fr, ok } = await read(req);
  if (!ok) return badLink(fr);
  try {
    await serviceRpc("reminder_emails_off", { p_user: user });
  } catch (e) {
    blog("error", "email_stop_failed", { error: errText(e) });
    return page(fr, fr ? "Un petit problème" : "Something went wrong", fr ? "Réessayez dans un instant." : "Please try again in a moment.", fr ? "Réessayer" : "Try again", 503);
  }
  return page(fr, fr ? "C’est fait" : "Done", fr ? "Vous ne recevrez plus de courriels de rappel. Vous pouvez les réactiver dans votre profil." : "You won’t get reminder e-mails any more. You can turn them back on in your profile.");
}
