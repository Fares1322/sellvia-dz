import * as F from "./core.js";
import { exportLabel } from "./label.js";
import { setStatus } from "./stock.js";
const { app, db, esc } = F;
const S = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى" };
export async function orders(user, pageId) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const cond = [F.where("ownerUid", "==", user.uid)];
  if (pageId) cond.push(F.where("pageId", "==", pageId));
  const pages = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
  const byId = Object.fromEntries(pages.docs.map(d => [d.id, d.data()]));
  let rows = [];
  const draw = () => {
    app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>الطلبات (${rows.length})</h1>
  ${rows.some(d => d.data().status === "cancelled") ? '<button class="btn del" data-remove="all">حذف كل الطلبات الملغاة</button>' : ""}
  ${rows.length ? "" : '<p class="box">لا توجد طلبات بعد. انشر صفحتك وشارك رابطها.</p>'}
  ${rows.map(d => { const o = d.data(); return `<div class="box">
    <b>${esc(o.customerFirstName)} ${esc(o.customerLastName)}</b> — <a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a>
    <p><small>رقم الطلب: ${F.orderCode(d.id)}</small></p>
    <p>${esc(byId[o.pageId]?.productName)} × ${esc(o.quantity)} ${esc(o.color)} ${esc(o.size)}</p>
    <p>التوصيل: ${esc(o.shippingFee ?? "-")} — المجموع: <b>${esc(o.total ?? "-")}</b></p>
    <p>${esc(o.wilaya)}، ${esc(o.commune)}، ${esc(o.address)}</p>
    <p>${esc(o.notes)}</p><small>${F.fmtDate(o.createdAt)}</small>
    <select data-id="${d.id}">${Object.entries(S).map(([k, v]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${v}</option>`).join("")}</select>
    ${o.status === "cancelled" ? `<div class="row"><button class="btn del" data-remove="${d.id}">حذف الطلب</button></div>` : ""}
    <div class="row"><button class="btn alt" data-label="png" data-order="${d.id}">ملصق PNG</button><button class="btn alt" data-label="pdf" data-order="${d.id}">ملصق PDF</button></div></div>`; }).join("")}`;
  };
  // تحديث فوري، الأحدث أولًا، والطلبات بلا تاريخ في الأسفل
  F.onLeave(F.onSnapshot(F.query(F.collection(db, "orders"), ...cond), snap => {
    rows = [...snap.docs].sort((a, b) => (F.ms(b.data().createdAt) ?? 0) - (F.ms(a.data().createdAt) ?? 0));
    draw();
  }, e => { app.innerHTML = `<p class="box">تعذر تحميل الطلبات: ${esc(F.errorText(e))}</p>`; }));
  app.onclick = async e => {
    const { label, order, remove } = e.target.dataset;
    if (remove) {
      const ids = rows.filter(d => d.data().status === "cancelled" && (remove === "all" || d.id === remove)).map(d => d.id);
      if (!confirm(`حذف ${ids.length} طلب ملغى نهائيًا؟ لا يمكن التراجع.`)) return;
      e.target.disabled = true;
      try { for (const id of ids) await F.deleteDoc(F.doc(db, "orders", id)); F.toast("تم الحذف"); }
      catch (err) { F.toast(F.errorText(err), false); }
      return;
    }
    if (!label) return;
    const o = rows.find(d => d.id === order).data();
    try { await exportLabel(o, byId[o.pageId] || {}, order, label, user.displayName || "Sellvia DZ"); }
    catch (err) { console.error(err); F.toast("تعذر إنشاء الملصق", false); }
  };
  app.onchange = async e => {
    const id = e.target.dataset.id;
    e.target.disabled = true;
    try {
      await setStatus(id, e.target.value);
      F.toast("تم تحديث الحالة");
      F.callWorker("/status", { orderId: id, idToken: await user.getIdToken() }).catch(x => F.toast(x.message, false));
    } catch (err) { F.toast(err.code === "permission-denied" ? "انشر firestore.rules الخاص بالإصدار 11" : F.errorText(err), false); draw(); }
  };
}
