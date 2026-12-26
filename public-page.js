import * as F from "./core.js";
import { USE_69_WILAYAS } from "./firebase-config.js";
const { app, db, esc } = F;
const W = "أدرار,الشلف,الأغواط,أم البواقي,باتنة,بجاية,بسكرة,بشار,البليدة,البويرة,تمنراست,تبسة,تلمسان,تيارت,تيزي وزو,الجزائر,الجلفة,جيجل,سطيف,سعيدة,سكيكدة,سيدي بلعباس,عنابة,قالمة,قسنطينة,المدية,مستغانم,المسيلة,معسكر,ورقلة,وهران,البيض,إليزي,برج بوعريريج,بومرداس,الطارف,تندوف,تيسمسيلت,الوادي,خنشلة,سوق أهراس,تيبازة,ميلة,عين الدفلى,النعامة,عين تموشنت,غرداية,غليزان,تيميمون,برج باجي مختار,أولاد جلال,بني عباس,عين صالح,عين قزام,تقرت,جانت,المغير,المنيعة".split(",");
if (USE_69_WILAYAS) W.push(..."أفلو,بريكة,قصر الشلالة,مسعد,عين وسارة,بوسعادة,الأبيض سيدي الشيخ,القنطرة,بئر العاتر,قصر البخاري,العريشة".split(","));

export function productView(p) {
  let wa = String(p.contactPhone).replace(/\D/g, "");
  if (wa.startsWith("0")) wa = "213" + wa.slice(1);
  return `<article class="box">
    ${p.images.map(u => `<img class="w-full rounded-lg mb-2" src="${esc(u)}" alt="${esc(p.productName)}">`).join("")}
    <h1>${esc(p.headline)}</h1><b>${esc(p.productName)}</b>
    <p class="whitespace-pre-line my-2">${esc(p.description)}</p>
    <p class="text-2xl font-extrabold text-teal-800">${esc(p.price)} ${esc(p.currency)}</p>
    <p>التوصيل: ${p.shippingFee ? `${esc(p.shippingFee)} ${esc(p.currency)}` : "مجاني"}</p>
    ${p.colors.length ? `<p>الألوان: ${esc(p.colors.join("، "))}</p>` : ""}
    <a class="btn alt mt-2" href="https://wa.me/${wa}" target="_blank" rel="noopener">تواصل عبر واتساب</a></article>`;
}
export async function publicPage(slug) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  let id, p;
  try {
    id = (await F.getDoc(F.doc(db, "slugs", slug))).data().pageId;
    p = (await F.getDoc(F.doc(db, "pages", id))).data();
    if (!p.published) throw 0;
  } catch { app.innerHTML = '<p class="box">هذه الصفحة غير متاحة.</p>'; return; }
  const input = (n, l, extra = "") => `<label>${l}<input name="${n}" required maxlength="60" ${extra}></label>`;
  app.innerHTML = productView(p) + (p.quantity < 1 ? '<p class="box">نفدت الكمية.</p>' : `
  <form class="box"><h1>معلومات الطلب</h1>
    <input class="hp" name="website" tabindex="-1" autocomplete="off">
    ${input("customerFirstName", "الاسم")}${input("customerLastName", "اللقب")}
    ${input("phone", "رقم الهاتف", 'type="tel" pattern="0[5-7][0-9]{8}" placeholder="0550000000"')}
    <label>الولاية<select name="wilaya" required><option value="">اختر</option>${W.map(w => `<option>${w}</option>`).join("")}</select></label>
    ${input("commune", "البلدية")}${input("address", "العنوان")}
    ${input("quantity", "الكمية", `type="number" min="1" max="${Math.min(p.quantity, 20)}" value="1"`)}
    ${p.colors.length ? `<label>اللون<select name="color">${p.colors.map(c => `<option>${esc(c)}</option>`).join("")}</select></label>` : ""}
    <label>ملاحظات<textarea name="notes" maxlength="500"></textarea></label>
    <p class="mt-3"><button class="btn w-full">اطلب الآن - الدفع عند الاستلام</button></p>
  </form>`);
  const form = app.querySelector("form");
  if (form) F.onSubmit(form, async ({ website, ...d }) => {
    if (website) return; // فخ للروبوتات
    for (const k in d) d[k] = d[k].trim();
    await F.addDoc(F.collection(db, "orders"), { ...d, color: d.color || "", quantity: Number(d.quantity),
      pageId: id, ownerUid: p.ownerUid, status: "new", createdAt: F.serverTimestamp() });
    form.outerHTML = '<p class="box text-teal-800 font-extrabold">وصلنا طلبك. سنتصل بك لتأكيده.</p>';
  });
}
