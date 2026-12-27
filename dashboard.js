import * as F from "./core.js";
const { app, db, esc } = F;
export async function dashboard(user) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const snap = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
  app.innerHTML = `<h1>صفحاتي</h1>
  <a class="fab" href="#/new" aria-label="إنشاء صفحة هبوط جديدة" title="صفحة جديدة">+</a>
  ${snap.empty ? '<p class="box">لا توجد صفحات بعد. أنشئ أول صفحة لمنتجك.</p>' : ""}
  ${snap.docs.map(d => { const p = d.data(); return `<div class="box" data-s="${esc(p.productName + " " + p.slug + " " + p.headline)}">
    <b>${esc(p.productName)}</b> (${p.published ? "منشورة" : "مسودة"}) — المخزون: ${esc(p.quantity)}
    <div class="icons">
    <button data-pub="${d.id}" data-on="${p.published}" title="${p.published ? "إلغاء النشر" : "نشر"}" aria-label="${p.published ? "إلغاء النشر" : "نشر"}">${p.published ? "🔓" : "🔐"}</button>
    <a href="#/edit/${d.id}" title="تعديل" aria-label="تعديل">✏️</a>
    <a href="#/orders/${d.id}" title="الطلبات" aria-label="الطلبات">📦</a>
    <button data-copy="${esc(F.link(p.slug))}" title="نسخ الرابط" aria-label="نسخ الرابط">📋</button>
    <button data-del="${d.id}" data-slug="${esc(p.slug)}" title="حذف الصفحة" aria-label="حذف الصفحة">🗑️</button></div></div>`; }).join("")}`;
  app.onclick = async e => {
    const { pub, on, copy, del, slug } = e.target.dataset;
    try {
      if (del) {
        if (!confirm("حذف هذه الصفحة نهائيًا؟ سيتوقف رابطها، وتبقى طلباتها السابقة.")) return;
        e.target.disabled = true;
        const batch = F.writeBatch(db);
        batch.delete(F.doc(db, "pages", del));
        batch.delete(F.doc(db, "slugs", slug));
        await batch.commit();
        F.toast("تم حذف الصفحة");
        dashboard(user);
      }
      if (copy) { await navigator.clipboard.writeText(copy); F.toast("تم نسخ الرابط"); }
      if (pub) {
        e.target.disabled = true;
        await F.updateDoc(F.doc(db, "pages", pub), { published: on !== "true", updatedAt: F.serverTimestamp() });
        dashboard(user);
      }
    } catch (err) { e.target.disabled = false; F.toast(err.code === "permission-denied" ? "رفض Firebase النشر: انشر ملف firestore.rules الأخير" : F.errorText(err), false); }
  };
}
