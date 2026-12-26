import * as F from "./core.js";
import { productView, orderForm, bindView, WILAYAS } from "./public-page.js";
const { app, db, esc, toast } = F;
const digits = s => String(s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
// تصغير الصورة وحفظها داخل Firestore (بدون Storage)
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  for (let max = 1000; ; max *= 0.8) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    c.width = bmp.width * k; c.height = bmp.height * k;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", 0.72);
    if (url.length < 170000) return url;
  }
}
export async function builder(user, id) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const p = id ? (await F.getDoc(F.doc(db, "pages", id))).data() : { currency: "دج", quantity: 10, shippingFee: 600 };
  let images = [...(p.images || [])], sizes = [...(p.sizes || [])];
  let colors = (p.colors || []).map((n, i) => ({ n, h: p.colorHex?.[i] || "#888888" }));
  const field = (name, label, extra = "") => `<label>${label}<input name="${name}" value="${esc(p[name])}" ${extra}></label>`;
  app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>${id ? "تعديل الصفحة" : "صفحة هبوط جديدة"}</h1>
  <form novalidate>
  <div class="box">
    ${field("productName", "اسم المنتج *", 'maxlength="100"')}
    ${field("headline", "العنوان الرئيسي *", 'maxlength="150"')}
    <label>الوصف<textarea name="description" rows="4" maxlength="3000">${esc(p.description)}</textarea></label>
    ${field("slug", "اسم الرابط (اختياري، حروف لاتينية)", `dir="ltr" ${id ? "readonly" : ""}`)}
    ${field("price", "السعر *", 'inputmode="numeric"')}
    ${field("currency", "العملة", 'maxlength="10"')}
    ${field("quantity", "المخزون", 'inputmode="numeric"')}
    ${field("contactPhone", "هاتف / واتساب *", 'type="tel" dir="ltr"')}
  </div>
  <div class="box"><label>صور المنتج (حتى 5)<input type="file" id="files" accept="image/*" multiple></label><div id="imgs" class="row"></div></div>
  <div class="box"><b>الألوان</b><div class="row"><input type="color" id="hex" value="#111111"><input id="cname" placeholder="اسم اللون" maxlength="20" class="grow"><button type="button" class="btn alt" id="addc">إضافة</button></div><div id="colors" class="row"></div></div>
  <div class="box"><b>المقاسات</b><div class="row">${["S", "M", "L", "XL", "XXL", "38", "39", "40", "41", "42", "43", "44"].map(s => `<button type="button" class="chip" data-size="${s}">${s}</button>`).join("")}</div>
    <div class="row"><input id="sname" placeholder="مقاس آخر" maxlength="15" class="grow"><button type="button" class="btn alt" id="adds">إضافة</button></div><div id="sizes" class="row"></div></div>
  <div class="box">${field("shippingFee", "سعر التوصيل الافتراضي", 'inputmode="numeric"')}
    <details><summary class="btn alt mt-2">تسعير التوصيل لكل ولاية</summary>
    <p>الخانة الفارغة تأخذ السعر الافتراضي، و0 تعني مجاني.</p>
    ${WILAYAS.map(w => `<div class="row"><span class="grow">${w}</span><input class="fee" inputmode="numeric" data-w="${w}" value="${esc(p.shipping?.[w])}"></div>`).join("")}
    </details></div>
  <p><button class="btn">حفظ الصفحة</button> <button type="button" class="btn alt" id="pv">معاينة</button></p>
  </form><div id="preview"></div>`;
  const form = app.querySelector("form"), $ = s => app.querySelector(s);
  const draw = () => {
    $("#imgs").innerHTML = images.map((u, i) => `<button type="button" class="thumb" data-img="${i}" title="حذف"><img src="${esc(u)}" alt=""><i>×</i></button>`).join("");
    $("#colors").innerHTML = colors.map((c, i) => `<button type="button" class="chip" data-color="${i}"><span class="dot" style="background:${esc(c.h)}"></span>${esc(c.n)} ×</button>`).join("");
    $("#sizes").innerHTML = sizes.map((s, i) => `<button type="button" class="chip on" data-del="${i}">${esc(s)} ×</button>`).join("");
  };
  const addSize = s => { if (s && !sizes.includes(s) && sizes.length < 15) sizes.push(s); draw(); };
  form.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.img) { images.splice(d.img, 1); draw(); }
    if (d.color) { colors.splice(d.color, 1); draw(); }
    if (d.del) { sizes.splice(d.del, 1); draw(); }
    if (d.size) addSize(d.size);
    if (b.id === "adds") { addSize($("#sname").value.trim()); $("#sname").value = ""; }
    if (b.id === "addc") {
      const n = $("#cname").value.trim();
      if (!n || colors.some(c => c.n === n)) return toast("اكتب اسمًا جديدًا للون", false);
      if (colors.length < 12) colors.push({ n, h: $("#hex").value });
      $("#cname").value = ""; draw();
    }
  };
  $("#files").onchange = async e => {
    for (const f of [...e.target.files].slice(0, 5 - images.length)) {
      try { images.push(await shrink(f)); } catch { toast("تعذر قراءة الصورة، استعمل JPG أو PNG", false); }
      draw();
    }
    e.target.value = "";
  };
  const num = v => Number(digits(v).trim() || 0);
  const read = () => {
    const d = Object.fromEntries(new FormData(form)), shipping = {};
    app.querySelectorAll(".fee").forEach(i => { if (i.value.trim()) shipping[i.dataset.w] = num(i.value); });
    return {
      slug: d.slug.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 40),
      productName: d.productName.trim(), headline: d.headline.trim(), description: d.description.trim(),
      images, colors: colors.map(c => c.n), colorHex: colors.map(c => c.h), sizes, shipping,
      quantity: Math.floor(num(d.quantity)), price: num(d.price), currency: d.currency.trim() || "دج",
      shippingFee: num(d.shippingFee), contactPhone: digits(d.contactPhone).replace(/[^0-9+]/g, "")
    };
  };
  $("#pv").onclick = () => {
    const data = read();
    $("#preview").innerHTML = `<h1>المعاينة</h1>${productView(data)}${orderForm(data)}`;
    bindView($("#preview"), data);
    $("#preview").scrollIntoView({ behavior: "smooth" });
  };
  F.onSubmit(form, async () => {
    const data = { ...read(), updatedAt: F.serverTimestamp() };
    const bad = !data.productName ? "اكتب اسم المنتج" : !data.headline ? "اكتب العنوان الرئيسي"
      : !(data.price > 0) ? "اكتب سعرًا صحيحًا" : !(data.quantity >= 0) ? "المخزون غير صحيح"
      : !(data.shippingFee >= 0) || Object.values(data.shipping).some(v => !(v >= 0)) ? "سعر توصيل غير صحيح"
      : !/^\+?[0-9]{9,15}$/.test(data.contactPhone) ? "رقم الهاتف غير صحيح" : "";
    if (bad) return toast(bad, false);
    try {
      if (id) { data.slug = p.slug; await F.updateDoc(F.doc(db, "pages", id), data); }
      else {
        if (data.slug.length < 3) data.slug = "p-" + Math.random().toString(36).slice(2, 8);
        if ((await F.getDoc(F.doc(db, "slugs", data.slug))).exists()) return toast("اسم الرابط مستخدم، اختر غيره", false);
        const ref = F.doc(F.collection(db, "pages")), batch = F.writeBatch(db);
        batch.set(ref, { ...data, ownerUid: user.uid, published: false, createdAt: F.serverTimestamp() });
        batch.set(F.doc(db, "slugs", data.slug), { pageId: ref.id, ownerUid: user.uid });
        await batch.commit();
      }
    } catch (e) {
      if (e.code === "permission-denied") throw new Error("رفض Firebase الحفظ: انشر ملف firestore.rules الجديد في Console");
      throw e;
    }
    toast("تم الحفظ، اضغط نشر"); location.hash = "#/dashboard";
  });
  draw();
}
