// Sellvia DZ: أوامر البوت وإشعارات الطلبات
// Secrets: BOT_TOKEN و FIREBASE_SERVICE_ACCOUNT و WEBHOOK_SECRET
const API_KEY = "AIzaSyBxS8ZOCkUBDa__59NKmKzUFjyMZn1PH6k"; // مفتاح الويب العام
const SITE = "https://fares1322.github.io";
const BOT = "SellviaDZ_Notify_bot";
const STATUS = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى", noanswer: "لم يرد", returned: "مرتجع" };
const HELP = "📚 الأوامر\n/start ربط البوت وعرض Chat ID\n/orders أحدث الطلبات\n/status إحصائيات الطلبات\n/support الدعم\n/help هذه القائمة";
const enc = new TextEncoder();
const b64 = d => btoa(String.fromCharCode(...new Uint8Array(typeof d === "string" ? enc.encode(d) : d))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const data = b64(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(data));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${data}.${b64(sig)}` }) });
  if (!r.ok) throw new Error(`google-auth ${r.status}`);
  return (await r.json()).access_token;
}
async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!d.ok) throw new Error(`telegram ${method} ${r.status}`);
}
const send = (env, chat_id, text) => tg(env, "sendMessage", { chat_id, text: text.slice(0, 4000) });

const val = v => !v ? undefined : "integerValue" in v ? Number(v.integerValue) : Object.values(v)[0];
const plain = d => ({ id: d.name.split("/").pop(), updateTime: d.updateTime, ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, val(v)])) });
const fv = v => typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) } : { stringValue: String(v) };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)]));

async function database(env) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const root = `projects/${sa.project_id}/databases/(default)/documents`;
  const url = `https://firestore.googleapis.com/v1/${root}`;
  const headers = { Authorization: `Bearer ${await accessToken(sa)}`, "Content-Type": "application/json" };
  const call = async (u, method = "GET", body) => {
    const r = await fetch(u, { method, headers, body: body && JSON.stringify(body) });
    if (r.status === 404 && method === "GET") return null;
    if (!r.ok) throw new Error(`firestore ${method} ${r.status}`);
    return r.json();
  };
  return {
    async get(path) { const d = await call(`${url}/${path}`); return d && plain(d); },
    async orders(uid) {
      const rows = await call(`${url}:runQuery`, "POST", { structuredQuery: { from: [{ collectionId: "orders" }], where: { fieldFilter: { field: { fieldPath: "ownerUid" }, op: "EQUAL", value: fv(uid) } } } });
      return rows.filter(x => x.document).map(x => plain(x.document)).sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
    },
    async recent(since) {
      const rows = await call(`${url}:runQuery`, "POST", { structuredQuery: { from: [{ collectionId: "orders" }], where: { fieldFilter: { field: { fieldPath: "createdAt" }, op: "GREATER_THAN", value: { timestampValue: since } } } } });
      return rows.filter(x => x.document).map(x => plain(x.document));
    },
    patch(path, data, ifTime) {
      const q = Object.keys(data).map(k => `updateMask.fieldPaths=${k}`);
      if (ifTime) q.push(`currentDocument.updateTime=${encodeURIComponent(ifTime)}`);
      return call(`${url}/${path}?${q.join("&")}`, "PATCH", { fields: fields(data) });
    },
    commit: writes => call(`${url}:commit`, "POST", { writes }),
    set: (path, data) => ({ update: { name: `${root}/${path}`, fields: fields(data) } }),
    del: (path, mustExist) => ({ delete: `${root}/${path}`, ...(mustExist && { currentDocument: { exists: true } }) })
  };
}
// الهوية الحقيقية للتاجر من رمز Firebase
async function verifyUser(idToken) {
  if (typeof idToken !== "string") return null;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, { method: "POST", headers: { "Content-Type": "application/json", Referer: SITE + "/" }, body: JSON.stringify({ idToken }) });
  const u = r.ok && (await r.json()).users?.[0];
  return u && u.emailVerified ? u.localId : null;
}

const code = id => id.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 10);
const when = v => Date.parse(v) ? new Date(v).toLocaleString("fr-DZ", { timeZone: "Africa/Algiers" }) : "بلا تاريخ";

// الربط يُخزَّن في مجموعتين لا يصل إليهما إلا الـWorker
async function link(env, chatId, code) {
  const db = await database(env);
  const c = await db.get(`telegramCodes/${code}`);
  if (!c || c.exp < Date.now()) return send(env, chatId, "رابط الربط منتهي. أنشئ رابطًا جديدًا من إعدادات الموقع.");
  const oldChat = await db.get(`telegramByUid/${c.uid}`), oldUser = await db.get(`telegramLinks/${chatId}`);
  const writes = [db.del(`telegramCodes/${code}`, true)];
  if (oldChat && oldChat.chatId !== String(chatId)) writes.push(db.del(`telegramLinks/${oldChat.chatId}`));
  if (oldUser && oldUser.uid !== c.uid) writes.push(db.del(`telegramByUid/${oldUser.uid}`));
  writes.push(db.set(`telegramLinks/${chatId}`, { uid: c.uid }), db.set(`telegramByUid/${c.uid}`, { chatId: String(chatId) }));
  await db.commit(writes);
  return send(env, chatId, "✅ تم ربط متجرك.\n\n" + HELP);
}

async function command(env, chatId, text) {
  const [word, arg] = text.trim().split(/\s+/);
  const cmd = word.split("@")[0].toLowerCase();
  if (cmd === "/start") {
    if (/^[a-f0-9]{24}$/.test(arg || "")) return link(env, chatId, arg);
    return send(env, chatId, `مرحبًا بك في Sellvia DZ 🎉\nChat ID: ${chatId}\n\nللربط: الموقع > الإعدادات > ربط تيليغرام، ثم اضغط «فتح تيليغرام» وبعدها Start.\n\n/help`);
  }
  if (cmd === "/support") return send(env, chatId, "🛟 الدعم\nتواصل مع مسؤول منصة Sellvia DZ، وأرسل وصف المشكلة وChat ID: " + chatId);
  if (cmd !== "/orders" && cmd !== "/status") return send(env, chatId, HELP);
  const db = await database(env);
  const l = await db.get(`telegramLinks/${chatId}`);
  if (!l) return send(env, chatId, "هذه المحادثة غير مربوطة بمتجر. اربطها من: الموقع > الإعدادات > ربط تيليغرام.");
  const list = await db.orders(l.uid);
  if (!list.length) return send(env, chatId, "📦 لا توجد طلبات بعد.");
  if (cmd === "/orders") return send(env, chatId, `📦 أحدث الطلبات\n\n` + list.slice(0, 8).map(o =>
    `• #${code(o.id)} ${o.customerFirstName} ${o.customerLastName} | ${o.phone}\n  ${o.wilaya}، ${o.commune} | ${o.quantity} ${o.color || ""} ${o.size || ""}\n  ${o.total} دج | ${STATUS[o.status] || o.status}\n  ${when(o.createdAt)}`).join("\n\n"));
  const count = s => list.filter(o => o.status === s);
  return send(env, chatId, `📊 إحصائيات الطلبات\nالإجمالي: ${list.length}\n` + Object.entries(STATUS).map(([k, n]) => `${n}: ${count(k).length}`).join("\n") +
    `\n\n💰 قيمة المسلّمة: ${count("delivered").reduce((s, o) => s + (Number(o.total) || 0), 0)} دج`);
}

// المحادثة المربوطة والموثقة فقط
const chatOf = async (db, uid) => (await db.get(`telegramByUid/${uid}`))?.chatId;
const describe = async (db, o) => `${(await db.get(`pages/${o.pageId}`))?.productName || "طلب"} × ${o.quantity} ${o.color || ""} ${o.size || ""}\n${o.customerFirstName} ${o.customerLastName}\n📞 ${o.phone}\n📍 ${o.wilaya}، ${o.commune}، ${o.address}\n💰 ${o.total} دج (التوصيل ${o.shippingFee})`;

async function newOrder(env, orderId, maxAge = 10 * 60000) {
  const db = await database(env);
  const o = await db.get(`orders/${orderId}`);
  if (!o) return 404;
  if (o.notified || !(Date.now() - Date.parse(o.createdAt) <= maxAge)) return 200;
  if (Date.now() - (o.notifyLock || 0) < 30000) return 409;
  const chat = await chatOf(db, o.ownerUid);
  if (!chat) return 200;
  const text = `🛒 طلب جديد #${code(orderId)}\n${await describe(db, o)}\n${o.notes || ""}`;
  await db.patch(`orders/${orderId}`, { notifyLock: Date.now() }, o.updateTime); // يمنع الإرسال المكرر
  try { await send(env, chat, text); }
  catch (e) { await db.patch(`orders/${orderId}`, { notifyLock: 0 }); throw e; }
  await db.patch(`orders/${orderId}`, { notified: true }); // بعد تأكيد تيليغرام فقط
  return 200;
}
async function statusChanged(env, uid, orderId) {
  const db = await database(env);
  const o = await db.get(`orders/${orderId}`);
  if (!o || o.ownerUid !== uid) return 403;
  if (o.status === "new" && !o.notifiedStatus) return 200;
  if (o.notifiedStatus === o.status) return 200;
  const chat = await chatOf(db, uid);
  if (!chat) return 200;
  await send(env, chat, `🔄 #${code(orderId)} حالة الطلب: ${STATUS[o.status]}\n${await describe(db, o)}`);
  await db.patch(`orders/${orderId}`, { notifiedStatus: o.status });
  return 200;
}

export default {
  // Cron اختياري: يعيد إرسال ما فشل خلال آخر 24 ساعة
  async scheduled(event, env) {
    const db = await database(env);
    const list = (await db.recent(new Date(Date.now() - 864e5).toISOString())).filter(o => !o.notified).slice(0, 15);
    for (const o of list) await newOrder(env, o.id, 864e5).catch(e => console.error("retry", e.message));
  },
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    const origin = env.ALLOWED_ORIGIN || SITE;
    const reply = (status, data = {}) => Response.json({ ok: status < 300, ...data }, { status, headers: { "Access-Control-Allow-Origin": origin } });
    try {
      if (path === "/setup" && env.WEBHOOK_SECRET && url.searchParams.get("key") === env.WEBHOOK_SECRET) {
        await tg(env, "setWebhook", { url: `${url.origin}/telegram`, secret_token: env.WEBHOOK_SECRET, allowed_updates: ["message"] });
        await tg(env, "setMyCommands", { commands: [["start", "ربط البوت"], ["orders", "أحدث الطلبات"], ["status", "الإحصائيات"], ["help", "المساعدة"], ["support", "الدعم"]].map(([command, description]) => ({ command, description })) });
        return reply(200);
      }
      if (request.method !== "POST") return reply(404);
      const body = await request.json().catch(() => ({}));
      if (path === "/telegram") {
        if (!env.WEBHOOK_SECRET || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) return reply(403);
        const m = body.message;
        if (m?.chat?.type === "private" && m.text) {
          try { await command(env, m.chat.id, m.text); }
          catch (e) { console.error("command", e.message); await send(env, m.chat.id, "تعذر تنفيذ الأمر الآن، حاول بعد قليل.").catch(() => {}); }
        }
        return reply(200);
      }
      if (request.headers.get("Origin") !== origin) return reply(403);
      const okId = /^[A-Za-z0-9_-]{10,50}$/.test(body.orderId || "");
      if (path === "/notify" && okId) return reply(await newOrder(env, body.orderId));
      if (path === "/link" || (path === "/status" && okId)) {
        const uid = await verifyUser(body.idToken);
        if (!uid) return reply(401);
        if (path === "/status") return reply(await statusChanged(env, uid, body.orderId));
        const code = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, "0")).join("");
        const db = await database(env);
        await db.commit([db.set(`telegramCodes/${code}`, { uid, exp: Date.now() + 600000 })]);
        return reply(200, { url: `https://t.me/${BOT}?start=${code}` });
      }
      return reply(404);
    } catch (e) {
      console.error(path, e.message); // بلا بيانات زبائن
      return reply(502);
    }
  }
};
