// تهيئة Firebase وأدوات مشتركة
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, RECAPTCHA_SITE_KEY } from "./firebase-config.js";
export * from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
export * from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const fb = initializeApp(firebaseConfig);
export const auth = getAuth(fb), db = getFirestore(fb);
auth.languageCode = "ar";
// استيراد متأخر حتى لا يتعطل التطبيق إن فشل تحميل App Check
if (RECAPTCHA_SITE_KEY) import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js")
  .then(m => m.initializeAppCheck(fb, { provider: new m.ReCaptchaV3Provider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true }))
  .catch(e => console.warn("app-check", e.message));
export const app = document.getElementById("app");
// منع حقن HTML: كل نص من المستخدم يمر من هنا
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const link = slug => `${location.href.split("#")[0]}#/p/${slug}`;
export function toast(msg, ok = true) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.style.background = ok ? "#0f5e55" : "#b42318"; t.style.display = "block";
  clearTimeout(t._h); t._h = setTimeout(() => t.style.display = "none", 4000);
}
// تنفيذ إرسال النموذج مع حالة تحميل ومعالجة الأخطاء
export function onSubmit(form, fn) {
  form.onsubmit = async e => {
    e.preventDefault();
    const b = e.submitter || form.querySelector("button");
    b.disabled = true;
    try { await fn(Object.fromEntries(new FormData(form))); }
    catch (err) { console.error(err); toast(errorText(err), false); }
    finally { b.disabled = false; }
  };
}
// طلب إلى الـWorker (رابطه في config.json)
export async function callWorker(path, data) {
  const { notifyUrl } = await (await fetch("config.json", { cache: "no-store" })).json();
  if (!notifyUrl) return null;
  const r = await fetch(notifyUrl.replace(/\/$/, "") + path, { method: "POST", body: JSON.stringify(data), keepalive: true });
  if (!r.ok) throw new Error("تعذر الاتصال بخدمة الإشعارات");
  return r.json();
}
export function ms(v) {
  if (v?.toMillis) return v.toMillis();
  if (v?.toDate) return v.toDate().getTime();
  if (v instanceof Date) return v.getTime() || null;
  if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
  return v?.seconds ? v.seconds * 1000 : null;
}
export const fmtDate = v => ms(v) ? new Date(ms(v)).toLocaleString("ar-DZ", { timeZone: "Africa/Algiers", dateStyle: "medium", timeStyle: "short" }) : "تاريخ غير مسجل";
export const orderCode = id => id.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 10);
const leaving = [];
export const onLeave = fn => leaving.push(fn);
export const leave = () => leaving.splice(0).forEach(fn => fn());
export const errorText = e => ({
  "auth/email-already-in-use": "البريد مستخدم من قبل",
  "auth/invalid-credential": "البريد أو كلمة المرور غير صحيحة",
  "auth/weak-password": "كلمة المرور ضعيفة",
  "auth/too-many-requests": "محاولات كثيرة، انتظر قليلًا",
  "permission-denied": "غير مسموح بهذه العملية"
})[e.code] || e.message || "حدث خطأ، حاول مجددًا";
