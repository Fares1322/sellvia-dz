// Cloudflare Worker: إشعارات طلبات Sellvia DZ عبر تيليغرام
// Secrets المطلوبة: BOT_TOKEN و FIREBASE_SERVICE_ACCOUNT و WEBHOOK_SECRET
const b64 = d => btoa(String.fromCharCode(...new Uint8Array(typeof d === "string" ? new TextEncoder().encode(d) : d)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const data = b64(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(data));
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${data}.${b64(sig)}` }) });
  return (await res.json()).access_token;
}
const telegram = (env, method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`,
  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function notify(env, orderId) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
  const headers = { Authorization: `Bearer ${await accessToken(sa)}`, "Content-Type": "application/json" };
  const get = async path => { const r = await fetch(`${base}/${path}`, { headers }); return r.ok ? r.json() : null; };
  const val = v => v && (v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.timestampValue ?? v.booleanValue);
  const doc = await get(`orders/${orderId}`);
  if (!doc) return;
  const o = Object.fromEntries(Object.entries(doc.fields).map(([k, v]) => [k, val(v)]));
  // إشعار واحد فقط، وللطلبات الحديثة فقط
  if (o.notified || Date.now() - Date.parse(o.createdAt) > 10 * 60000) return;
  const chat = val((await get(`users/${o.ownerUid}`))?.fields?.telegramChatId);
  if (!chat) return;
  const product = val((await get(`pages/${o.pageId}`))?.fields?.productName) || "";
  const sent = await telegram(env, "sendMessage", { chat_id: chat, text:
    `🛒 طلب جديد\n${product} × ${o.quantity} ${o.color || ""} ${o.size || ""}\n` +
    `${o.customerFirstName} ${o.customerLastName}\n📞 ${o.phone}\n📍 ${o.wilaya}، ${o.commune}، ${o.address}\n` +
    `💰 المجموع: ${o.total} (التوصيل ${o.shippingFee})\n${o.notes || ""}` });
  const telegramResult = await sent.json().catch(() => ({}));
  // لا نسجل الطلب كمُبلّغ عنه إلا بعد تأكيد Telegram نجاح الإرسال.
  if (!sent.ok || !telegramResult.ok) throw new Error(`Telegram sendMessage failed: ${JSON.stringify(telegramResult)}`);
  const mark = await fetch(`${base}/orders/${orderId}?updateMask.fieldPaths=notified&currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}`,
    { method: "PATCH", headers, body: JSON.stringify({ fields: { notified: { booleanValue: true } } }) });
  if (!mark.ok) throw new Error(`Could not mark order notified: ${mark.status}`);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // يُفتح مرة واحدة لربط البوت: /setup?key=WEBHOOK_SECRET
    if (url.pathname === "/setup" && url.searchParams.get("key") === env.WEBHOOK_SECRET)
      return telegram(env, "setWebhook", { url: `${url.origin}/telegram`, secret_token: env.WEBHOOK_SECRET });
    if (request.method !== "POST") return new Response("Not found", { status: 404 });
    const body = await request.json().catch(() => ({}));
    if (url.pathname === "/telegram") {
      if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) return new Response("", { status: 403 });
      const id = body.message?.chat?.id;
      if (id) await telegram(env, "sendMessage", { chat_id: id, text: `Chat ID الخاص بك: ${id}\nضعه في إعدادات Sellvia DZ.` });
      return new Response("ok");
    }
    if (url.pathname === "/notify" && /^[A-Za-z0-9]{10,40}$/.test(body.orderId || "")) {
      try {
        await notify(env, body.orderId);
        return new Response(JSON.stringify({ ok: true }), { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
      } catch (error) {
        console.error("Order notification failed:", error);
        return new Response(JSON.stringify({ ok: false, error: "notification_failed" }), { status: 502, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
      }
    }
    return new Response("Not found", { status: 404 });
  }
};
