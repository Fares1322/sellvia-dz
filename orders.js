import * as F from "./core.js";
const { app, db, esc } = F;
const S = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى" };
export async function orders(user, pageId) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const cond = [F.where("ownerUid", "==", user.uid)];
  if (pageId) cond.push(F.where("pageId", "==", pageId));
  const [snap, pages] = await Promise.all([
    F.getDocs(F.query(F.collection(db, "orders"), ...cond)),
    F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)))]);
  const names = Object.fromEntries(pages.docs.map(d => [d.id, d.data().productName]));
  const rows = snap.docs.sort((a, b) => b.data().createdAt - a.data().createdAt);
  app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>الطلبات (${rows.length})</h1>
  ${rows.length ? "" : '<p class="box">لا توجد طلبات بعد. انشر صفحتك وشارك رابطها.</p>'}
  ${rows.map(d => { const o = d.data(); return `<div class="box">
    <b>${esc(o.customerFirstName)} ${esc(o.customerLastName)}</b> — <a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a>
    <p>${esc(names[o.pageId])} × ${esc(o.quantity)} ${esc(o.color)} ${esc(o.size)}</p>
    <p>التوصيل: ${esc(o.shippingFee)} — المجموع: <b>${esc(o.total)}</b></p>
    <p>${esc(o.wilaya)}، ${esc(o.commune)}، ${esc(o.address)}</p>
    <p>${esc(o.notes)}</p><small>${o.createdAt.toDate().toLocaleString("ar-DZ")}</small>
    <select data-id="${d.id}">${Object.entries(S).map(([k, v]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${v}</option>`).join("")}</select></div>`; }).join("")}`;
  app.onchange = async e => {
    try { await F.updateDoc(F.doc(db, "orders", e.target.dataset.id), { status: e.target.value }); F.toast("تم تحديث الحالة"); }
    catch (err) { F.toast(F.errorText(err), false); }
  };
}
