import * as F from "./core.js";
import { WILAYAS } from "./public-page.js";
const { app, db, esc, toast } = F;
const num = v => Number(String(v).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim());
export async function settings(user) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const me = (await F.getDoc(F.doc(db, "users", user.uid))).data() || {};
  app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>الإعدادات</h1>
  <form class="box" novalidate><p>تُطبَّق على كل صفحاتك. الخانة الفارغة تأخذ السعر الافتراضي، و0 تعني مجاني.</p>
  <label>السعر الافتراضي<input name="def" inputmode="numeric" value="${esc(me.shippingFee ?? 600)}"></label>
  ${WILAYAS.map(w => `<div class="row"><span class="grow">${w}</span><input class="fee" inputmode="numeric" data-w="${w}" value="${esc(me.shipping?.[w])}"></div>`).join("")}
  <label>Facebook Pixel ID<input name="fb" dir="ltr" inputmode="numeric" value="${esc(me.fbPixel)}"></label>
  <label>TikTok Pixel ID<input name="tt" dir="ltr" value="${esc(me.ttPixel)}"></label>
  <label>Telegram Chat ID (أرسل /start للبوت لتحصل عليه)<input name="tg" dir="ltr" value="${esc(me.telegramChatId)}"></label>
  <p><button type="button" class="btn alt" id="tglink">ربط تيليغرام</button> <span id="tgout"></span></p>
  <button class="btn w-full mt-3">حفظ الإعدادات</button></form>`;
  app.querySelector("#tglink").onclick = async () => {
    try {
      const r = await F.callWorker("/link", { idToken: await user.getIdToken() });
      app.querySelector("#tgout").innerHTML = `<a class="btn" target="_blank" rel="noopener" href="${esc(r.url)}">فتح تيليغرام (صالح 10 دقائق)</a>`;
    } catch (e) { toast(e.message, false); }
  };
  F.onSubmit(app.querySelector("form"), async d => {
    const shipping = {}, shippingFee = num(d.def);
    app.querySelectorAll(".fee").forEach(i => { if (i.value.trim()) shipping[i.dataset.w] = num(i.value); });
    if ([shippingFee, ...Object.values(shipping)].some(v => !(v >= 0))) return toast("يوجد سعر غير صحيح", false);
    const telegramChatId = d.tg.trim();
    if (telegramChatId && !/^-?\d{5,20}$/.test(telegramChatId)) return toast("Chat ID أرقام فقط", false);
    const fbPixel = d.fb.trim(), ttPixel = d.tt.trim().toUpperCase();
    if (fbPixel && !/^\d{10,20}$/.test(fbPixel)) return toast("Facebook Pixel ID أرقام فقط", false);
    if (ttPixel && !/^[A-Z0-9]{15,30}$/.test(ttPixel)) return toast("TikTok Pixel ID غير صحيح", false);
    await F.setDoc(F.doc(db, "users", user.uid), { shipping, shippingFee, fbPixel, ttPixel, telegramChatId }, { merge: true });
    const pages = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
    for (const pg of pages.docs) await F.updateDoc(F.doc(db, "pages", pg.id), { shipping, shippingFee, fbPixel, ttPixel, updatedAt: F.serverTimestamp() });
    toast("تم حفظ الإعدادات");
  });
}
