import * as F from "./core.js";
const { app, db, esc } = F;
export async function dashboard(user) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const snap = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
  app.innerHTML = `<h1>صفحاتي</h1>
  <a class="btn" href="#/new">إنشاء صفحة هبوط جديدة</a> <a class="btn alt" href="#/orders">طلباتي</a> <a class="btn alt" href="#/settings">الإعدادات</a> <button class="btn alt" id="out">خروج</button>
  ${snap.empty ? '<p class="box">لا توجد صفحات بعد. أنشئ أول صفحة لمنتجك.</p>' : ""}
  ${snap.docs.map(d => { const p = d.data(); return `<div class="box" data-s="${esc(p.productName + " " + p.slug + " " + p.headline)}">
    <b>${esc(p.productName)}</b> (${p.published ? "منشورة" : "مسودة"}) — المخزون: ${esc(p.quantity)}
    <p dir="ltr" class="text-sm break-all">${esc(F.link(p.slug))}</p>
    <button class="btn" data-pub="${d.id}" data-on="${p.published}">${p.published ? "إلغاء النشر" : "نشر"}</button>
    <a class="btn alt" href="#/edit/${d.id}">تعديل</a>
    <a class="btn alt" href="#/orders/${d.id}">الطلبات</a>
    <button class="btn alt" data-copy="${esc(F.link(p.slug))}">نسخ الرابط</button></div>`; }).join("")}`;
  app.querySelector("#out").onclick = async () => { await F.signOut(F.auth); location.hash = "#/"; };
  app.onclick = async e => {
    const { pub, on, copy } = e.target.dataset;
    try {
      if (copy) { await navigator.clipboard.writeText(copy); F.toast("تم نسخ الرابط"); }
      if (pub) {
        e.target.disabled = true;
        await F.updateDoc(F.doc(db, "pages", pub), { published: on !== "true", updatedAt: F.serverTimestamp() });
        dashboard(user);
      }
    } catch (err) { e.target.disabled = false; F.toast(err.code === "permission-denied" ? "رفض Firebase النشر: انشر ملف firestore.rules الأخير" : F.errorText(err), false); }
  };
}
