import * as F from "./core.js";
import { WILAYAS } from "./public-page.js";
const { app, db, esc, toast } = F;
const num = v => Number(String(v).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim());
const CARDS = [["ship", "🚚", "أسعار التوصيل", "سعر افتراضي وسعر لكل ولاية"], ["fb", "📘", "فيسبوك بيكسل", ""], ["tt", "🎵", "تيك توك بيكسل", ""], ["g", "🔎", "جوجل بيكسل", ""], ["tg", "✈️", "ربط تيليغرام", "إشعارات الطلبات وأوامر البوت"]];
export async function settings(user) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const me = (await F.getDoc(F.doc(db, "users", user.uid))).data() || {};
  const state = { fb: me.fbPixel, tt: me.ttPixel, g: me.gPixel };
  const input = (name, label, value, extra = "") => `<label>${label}<input name="${name}" dir="ltr" value="${esc(value)}" ${extra}></label>`;
  app.innerHTML = `<h1>الإعدادات</h1>${CARDS.map(([k, icon, title, hint]) => `<button class="box card" data-s="${title} ${hint}" data-open="${k}"><span>${icon}</span><span class="grow"><b>${title}</b><small>${k in state ? (state[k] ? "مفعّل" : "غير مفعّل") : hint}</small></span><span>‹</span></button>`).join("")}
  <dialog><div class="row"><h1 class="grow"></h1><button class="btn alt" id="close" aria-label="إغلاق">✕</button></div><form novalidate></form></dialog>`;
  const dlg = app.querySelector("dialog"), form = dlg.querySelector("form");
  dlg.querySelector("#close").onclick = () => dlg.close();
  // Atomic save: update the merchant and all their pages in one batch.
  const save = async data => {
    const pages = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
    // Firestore permits at most 500 writes in one batch.
    if (pages.size > 499) throw new Error("عدد الصفحات تجاوز الحد المسموح للحفظ الذري. لم تُحفظ أي تغييرات.");
    const batch = F.writeBatch(db);
    batch.set(F.doc(db, "users", user.uid), data, { merge: true });
    for (const p of pages.docs) batch.update(F.doc(db, "pages", p.id), { ...data, updatedAt: F.serverTimestamp() });
    await batch.commit();
    Object.assign(me, data);
    dlg.close(); toast("تم الحفظ"); settings(user);
  };
  const button = '<button class="btn w-full mt-3">حفظ</button>';
  const views = {
    ship: () => `<p>الخانة الفارغة تأخذ السعر الافتراضي، و0 تعني مجاني.</p>${input("def", "السعر الافتراضي", me.shippingFee ?? 600, 'inputmode="numeric"')}
      <label>بحث عن ولاية<input type="search" id="find"></label>
      ${WILAYAS.map(w => `<div class="row wr"><span class="grow">${w}</span><input class="fee" inputmode="numeric" data-w="${w}" value="${esc(me.shipping?.[w])}"></div>`).join("")}${button}`,
    fb: () => input("id", "Facebook Pixel ID (أرقام)", me.fbPixel) + button,
    tt: () => input("id", "TikTok Pixel ID", me.ttPixel) + button,
    g: () => input("id", "معرّف جوجل (G-… أو AW-…)", me.gPixel) + input("label", "Conversion label (لإعلانات Google Ads فقط)", me.gLabel) + button,
    tg: () => `<p>اضغط الزر، ثم «فتح تيليغرام»، ثم Start داخل البوت.</p><button type="button" class="btn w-full" id="tglink">إنشاء رابط الربط</button><p id="tgout" class="mt-3"></p>`
  };
  const rules = { fb: [/^\d{10,20}$/, "fbPixel"], tt: [/^[A-Z0-9]{15,30}$/, "ttPixel"], g: [/^(G-[A-Z0-9]{6,15}|AW-\d{8,15})$/, "gPixel"] };
  let current;
  app.querySelectorAll("[data-open]").forEach(card => card.onclick = () => {
    current = card.dataset.open;
    dlg.querySelector("h1").textContent = CARDS.find(c => c[0] === current)[2];
    form.innerHTML = views[current]();
    const find = form.querySelector("#find");
    if (find) find.oninput = () => form.querySelectorAll(".wr").forEach(r => r.hidden = !r.textContent.includes(find.value.trim()));
    const tg = form.querySelector("#tglink");
    if (tg) tg.onclick = async () => {
      tg.disabled = true;
      try {
        const r = await F.callWorker("/link", { idToken: await user.getIdToken() });
        form.querySelector("#tgout").innerHTML = `<a class="btn w-full" target="_blank" rel="noopener" href="${esc(r.url)}">فتح تيليغرام (صالح 10 دقائق)</a>`;
      } catch (e) { toast(e.message, false); }
      tg.disabled = false;
    };
    dlg.showModal();
  });
  F.onSubmit(form, async d => {
    try {
      if (current === "ship") {
        const shipping = {}, shippingFee = num(d.def);
        form.querySelectorAll(".fee").forEach(i => { if (i.value.trim()) shipping[i.dataset.w] = num(i.value); });
        if ([shippingFee, ...Object.values(shipping)].some(v => !(v >= 0))) return alert("يوجد سعر غير صحيح");
        return await save({ shipping, shippingFee });
      }
      const [pattern, key] = rules[current], id = d.id.trim().toUpperCase();
      if (id && !pattern.test(id)) return alert("المعرّف غير صحيح");
      await save(current === "g" ? { gPixel: id, gLabel: d.label.trim() } : { [key]: id });
    } catch (e) {
      // النافذة تغطي التنبيه السفلي، لذا نستعمل alert
      alert(e.code === "permission-denied" ? "رفض Firebase الحفظ: انشر ملف firestore.rules الجديد" : F.errorText(e));
    }
  });
}
