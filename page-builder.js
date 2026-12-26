import * as F from "./core.js";
import { productView } from "./public-page.js";
const { app, db, esc } = F;
const list = s => s.split(/[\n,،]+/).map(x => x.trim()).filter(Boolean);
export async function builder(user, id) {
  const old = id ? (await F.getDoc(F.doc(db, "pages", id))).data() : null;
  const p = old || { currency: "دج", quantity: 10, price: 0, shippingFee: 0, images: [], colors: [] };
  const field = (name, label, extra = "", value = p[name]) => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
  app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>${id ? "تعديل الصفحة" : "صفحة هبوط جديدة"}</h1>
  <form class="box">
    ${field("slug", "اسم الرابط (حروف لاتينية صغيرة وأرقام و -)", `required pattern="[a-z0-9\\-]{3,40}" dir="ltr" ${id ? "readonly" : ""}`)}
    ${field("productName", "اسم المنتج", 'required maxlength="100"')}
    ${field("headline", "العنوان الرئيسي", 'required maxlength="150"')}
    <label>الوصف<textarea name="description" rows="4" maxlength="3000">${esc(p.description)}</textarea></label>
    <label>روابط الصور https (رابط في كل سطر)<textarea name="images" rows="3" dir="ltr">${esc(p.images.join("\n"))}</textarea></label>
    ${field("colors", "الألوان (افصل بينها بفاصلة)", "", p.colors.join("، "))}
    ${field("quantity", "المخزون", 'type="number" min="0" step="1" required')}
    ${field("price", "السعر", 'type="number" min="0" required')}
    ${field("currency", "العملة", 'required maxlength="10"')}
    ${field("shippingFee", "سعر التوصيل (0 = مجاني)", 'type="number" min="0" required')}
    ${field("contactPhone", "هاتف / واتساب", 'required pattern="\\+?[0-9]{9,15}" dir="ltr"')}
    <p class="mt-3"><button class="btn">حفظ</button> <button type="button" class="btn alt" id="pv">معاينة</button></p>
  </form><div id="preview"></div>`;
  const form = app.querySelector("form");
  const read = d => ({
    slug: d.slug, productName: d.productName.trim(), headline: d.headline.trim(), description: d.description.trim(),
    images: list(d.images).filter(u => u.startsWith("https://")).slice(0, 8),
    colors: list(d.colors).slice(0, 12),
    quantity: parseInt(d.quantity) || 0, price: Number(d.price), currency: d.currency,
    shippingFee: Number(d.shippingFee), contactPhone: d.contactPhone
  });
  app.querySelector("#pv").onclick = () =>
    app.querySelector("#preview").innerHTML = productView(read(Object.fromEntries(new FormData(form))));
  F.onSubmit(form, async d => {
    const data = { ...read(d), updatedAt: F.serverTimestamp() };
    if (id) await F.updateDoc(F.doc(db, "pages", id), data);
    else {
      const ref = F.doc(F.collection(db, "pages")), batch = F.writeBatch(db);
      batch.set(ref, { ...data, ownerUid: user.uid, published: false, createdAt: F.serverTimestamp() });
      batch.set(F.doc(db, "slugs", data.slug), { pageId: ref.id, ownerUid: user.uid });
      try { await batch.commit(); }
      catch (e) { if (e.code === "permission-denied") throw new Error("تعذر الحفظ: قد يكون اسم الرابط مستخدمًا"); throw e; }
    }
    F.toast("تم الحفظ"); location.hash = "#/dashboard";
  });
}
