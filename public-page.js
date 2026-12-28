import * as F from "./core.js";
import { startPixels, trackOrder } from "./pixel.js";
import { USE_69_WILAYAS } from "./firebase-config.js";
const { app, db, esc } = F;
export const WILAYAS = "أدرار,الشلف,الأغواط,أم البواقي,باتنة,بجاية,بسكرة,بشار,البليدة,البويرة,تمنراست,تبسة,تلمسان,تيارت,تيزي وزو,الجزائر,الجلفة,جيجل,سطيف,سعيدة,سكيكدة,سيدي بلعباس,عنابة,قالمة,قسنطينة,المدية,مستغانم,المسيلة,معسكر,ورقلة,وهران,البيض,إليزي,برج بوعريريج,بومرداس,الطارف,تندوف,تيسمسيلت,الوادي,خنشلة,سوق أهراس,تيبازة,ميلة,عين الدفلى,النعامة,عين تموشنت,غرداية,غليزان,تيميمون,برج باجي مختار,أولاد جلال,بني عباس,عين صالح,عين قزام,تقرت,جانت,المغير,المنيعة".split(",");
if (USE_69_WILAYAS) WILAYAS.push(..."أفلو,بريكة,قصر الشلالة,مسعد,عين وسارة,بوسعادة,الأبيض سيدي الشيخ,القنطرة,بئر العاتر,قصر البخاري,العريشة".split(","));

const money = (n, p) => `${Number(n).toLocaleString("fr-DZ")} ${esc(p.currency)}`;
const feeFor = (p, w) => p.shipping?.[w] ?? p.shippingFee;
export function productView(p) {
  let wa = String(p.contactPhone).replace(/\D/g, "");
  if (wa.startsWith("0")) wa = "213" + wa.slice(1);
  return `<article class="box product">
    ${p.images.length ? `<img class="hero" src="${esc(p.images[0])}" alt="${esc(p.productName)}">
    <div class="row">${p.images.length > 1 ? p.images.map(u => `<button type="button" class="thumb"><img src="${esc(u)}" alt=""></button>`).join("") : ""}</div>` : '<div class="noimg">لا توجد صور</div>'}
    <h1>${esc(p.headline)}</h1><b>${esc(p.productName)}</b>
    <p class="price">${money(p.price, p)}</p>
    <p class="whitespace-pre-line">${esc(p.description)}</p>
    <a class="btn alt mt-3" href="https://wa.me/${wa}" target="_blank" rel="noopener">تواصل عبر واتساب</a></article>`;
}
export function orderForm(p) {
  if (p.quantity < 1) return '<p class="box">نفدت الكمية.</p>';
  const input = (n, l, extra = "") => `<label>${l}<input name="${n}" required maxlength="60" ${extra}></label>`;
  return `<form class="box order"><h1>اطلب الآن</h1>
    <input class="hp" name="website" tabindex="-1" autocomplete="off">
    ${p.colors.length ? `<b>اللون</b><div class="row">${p.colors.map((c, i) => `<label class="sw" title="${esc(c)}"><input type="radio" name="color" value="${esc(c)}" ${i ? "" : "checked"}><span style="background:${esc(p.colorHex?.[i] || "#888")}"></span><small>${esc(c)}</small></label>`).join("")}</div>` : ""}
    ${p.sizes?.length ? `<b>المقاس</b><div class="row">${p.sizes.map(s => `<label class="sz"><input type="radio" name="size" value="${esc(s)}" required><span>${esc(s)}</span></label>`).join("")}</div>` : ""}
    ${input("customerFirstName", "الاسم")}${input("customerLastName", "اللقب")}
    ${input("phone", "رقم الهاتف", 'type="tel" pattern="0[5-7][0-9]{8}" placeholder="0550000000"')}
    <label>الولاية<select name="wilaya" required><option value="">اختر</option>${WILAYAS.map(w => `<option>${w}</option>`).join("")}</select></label>
    ${input("commune", "البلدية")}${input("address", "العنوان")}
    ${input("quantity", "الكمية", `type="number" min="1" max="${Math.min(p.quantity, 20)}" value="1"`)}
    <label>ملاحظات<textarea name="notes" maxlength="500"></textarea></label>
    <div class="total" aria-live="polite"></div>
    <button class="btn w-full">اطلب الآن - الدفع عند الاستلام</button></form>`;
}
// تبديل الصور وحساب المجموع
export function bindView(root, p) {
  root.querySelectorAll(".product .thumb").forEach(b => b.onclick = () => root.querySelector(".hero").src = b.firstChild.src);
  const form = root.querySelector("form.order");
  if (!form) return;
  const update = () => {
    const w = form.wilaya.value, q = Number(form.quantity.value) || 1;
    form.querySelector(".total").innerHTML = `المنتج: ${money(p.price * q, p)}<br>التوصيل: ${w ? money(feeFor(p, w), p) : "اختر الولاية"}<br><b>المجموع: ${money(p.price * q + (w ? feeFor(p, w) : 0), p)}</b>`;
  };
  form.oninput = form.onchange = update;
  form.onsubmit = e => { e.preventDefault(); F.toast("هذه معاينة، لا يُرسل الطلب"); };
  update();
}
// إشعار التاجر؛ فشله لا يؤثر على الطلب
async function notifySeller(orderId) {
  for (const wait of [0, 3000, 10000]) {
    await new Promise(r => setTimeout(r, wait));
    try { await F.callWorker("/notify", { orderId }); return; } catch (e) { console.warn(e.message); }
  }
}
// طلب معلّق محفوظ على الجهاز حتى يؤكده الخادم (نفس المعرّف يمنع التكرار)
const KEY = "pendingOrder";
const store = {
  get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  // Verify local persistence before telling the customer the order is saved.
  set: v => {
    try {
      if (v) {
        const raw = JSON.stringify(v);
        localStorage.setItem(KEY, raw);
        return localStorage.getItem(KEY) === raw;
      }
      localStorage.removeItem(KEY);
      return localStorage.getItem(KEY) === null;
    } catch { return false; }
  }
};
let sending = null;
export function flushPending() {
  return sending ||= (async () => {
    const q = store.get();
    if (!q) return "none";
    if (!navigator.onLine) return "offline";
    const ref = F.doc(db, "orders", q.id);
    try { await F.setDoc(ref, { ...q.data, createdAt: F.serverTimestamp() }); }
    catch (e) {
      if (e.code !== "permission-denied") return "offline";
      // الرفض إما لأنه وصل سابقًا (القراءة ممنوعة) أو لأنه غير صالح
      const exists = await F.getDoc(ref).then(s => s.exists(), x => x.code === "permission-denied");
      if (!exists) { store.set(null); return "rejected"; }
    }
    store.set(null);
    notifySeller(q.id);
    return "sent";
  })().finally(() => sending = null);
}
addEventListener("online", async () => { if (await flushPending() === "sent") F.toast("وصلنا طلبك المحفوظ"); });
export async function publicPage(slug) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  let id, p;
  try {
    id = (await F.getDoc(F.doc(db, "slugs", slug))).data()?.pageId;
    p = id && (await F.getDoc(F.doc(db, "pages", id))).data();
    if (!p?.published) throw { code: "permission-denied" };
  } catch (e) {
    app.innerHTML = e.code === "permission-denied" ? '<p class="box">هذه الصفحة غير متاحة.</p>'
      : '<p class="box">تعذر تحميل المنتج. تأكد من الإنترنت.</p><button class="btn" onclick="location.reload()">إعادة المحاولة</button>';
    return;
  }
  app.innerHTML = productView(p) + orderForm(p);
  bindView(app, p);
  startPixels(p);
  flushPending().then(r => { if (r === "sent") F.toast("وصلنا طلبك المحفوظ"); });
  const form = app.querySelector("form.order");
  if (form) F.onSubmit(form, async ({ website, ...d }) => {
    if (website) return;
    if (store.get() && await flushPending() === "offline") return F.toast("لديك طلب محفوظ لم يُرسل بعد، تأكد من الإنترنت", false);
    for (const k in d) d[k] = d[k].trim();
    const quantity = Number(d.quantity), shippingFee = feeFor(p, d.wilaya);
    const orderId = F.doc(F.collection(db, "orders")).id;
    const saved = store.set({ id: orderId, data: { ...d, color: d.color || "", size: d.size || "", quantity, shippingFee,
      total: p.price * quantity + shippingFee, pageId: id, ownerUid: p.ownerUid, status: "new" } });
    if (!saved) throw new Error("تعذر حفظ الطلب على هذا الهاتف. تحقق من مساحة التخزين أو إعدادات المتصفح ثم أعد المحاولة.");
    const result = await Promise.race([flushPending(), new Promise(r => setTimeout(r, 12000, "offline"))]);
    if (result === "rejected") throw new Error("رُفض الطلب: قد يكون السعر أو المخزون تغيّر. أعد تحميل الصفحة");
    if (result === "sent") trackOrder(p, p.price * quantity + shippingFee);
    const sent = result === "sent";
    const steps = [[sent ? "استلمنا طلبك" : "طلبك محفوظ على هاتفك", sent], ["نتصل بك لتأكيد التفاصيل", false], ["يصلك منتجك وتدفع عند الاستلام", false]];
    app.innerHTML = `<section class="box thanks">
      <div class="tick" aria-hidden="true">${sent ? "✓" : "…"}</div>
      <h1>شكرًا لك، ${esc(d.customerFirstName)}!</h1>
      <p class="lead">${sent ? "تم تقديم طلبك بنجاح، وسيتصل بك فريقنا في أقرب وقت لتأكيده." : "لم يصلنا طلبك بعد. أبقِ هذه الصفحة مفتوحة حتى يعود الإنترنت ليُرسل تلقائيًا."}</p>
      <p class="num">رقم الطلب <b dir="ltr">#${F.orderCode(orderId)}</b></p>
      <div class="summary">${p.images[0] ? `<img src="${esc(p.images[0])}" alt="">` : ""}<span>${esc(p.productName)} × ${quantity}<small>${esc([d.color, d.size, d.wilaya].filter(Boolean).join("، "))}</small></span><b>${money(p.price * quantity + shippingFee, p)}</b></div>
      <ol>${steps.map(([t, done]) => `<li class="${done ? "done" : ""}">${t}</li>`).join("")}</ol>
      <p><small>يرجى إبقاء هاتفك متاحًا لاستقبال مكالمتنا.</small></p>
      <a class="btn w-full wa" target="_blank" rel="noopener" href="https://wa.me/${String(p.contactPhone).replace(/\D/g, "").replace(/^0/, "213")}?text=${encodeURIComponent("مرحبًا، بخصوص طلبي رقم " + F.orderCode(orderId))}">تواصل معنا عبر واتساب</a>
      <button type="button" class="btn alt w-full" id="back">العودة إلى المنتج</button></section>`;
    app.querySelector("#back").onclick = () => publicPage(slug);
    scrollTo(0, 0);
  });
}
