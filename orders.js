import * as F from "./core.js";
import { exportLabel } from "./label.js";
import { setStatus } from "./stock.js";
const { app, db, esc } = F;
const FILTERS = { all: "الكل", new: "جديدة", confirmed: "مؤكدة", shipped: "مرسلة", delivered: "مستلمة", cancelled: "ملغاة" };
const S = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى" };
export async function orders(user, pageId) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const cond = [F.where("ownerUid", "==", user.uid)];
  if (pageId) cond.push(F.where("pageId", "==", pageId));
  const pages = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
  const byId = Object.fromEntries(pages.docs.map(d => [d.id, d.data()]));
  let rows = [], filter = "all";
  const draw = () => {
    const list = rows.filter(d => filter === "all" || d.data().status === filter);
    app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>الطلبات (${list.length})</h1>
  <details class="filter"><summary class="btn alt">⏷ تصفية: ${FILTERS[filter]}</summary><div class="box">${Object.entries(FILTERS).map(([k, v]) => `<button data-filter="${k}" class="${k === filter ? "on" : ""}">${v} (${rows.filter(d => k === "all" || d.data().status === k).length})</button>`).join("")}</div></details>
  ${rows.some(d => d.data().status === "cancelled") ? '<button class="btn del" data-remove="all">حذف كل الطلبات الملغاة</button>' : ""}
  ${rows.length && !list.length ? '<p class="box">لا توجد طلبات بهذه الحالة.</p>' : ""}
  ${rows.length ? "" : '<p class="box">لا توجد طلبات بعد. انشر صفحتك وشارك رابطها.</p>'}
  ${list.map(d => { const o = d.data(); return `<div class="box" data-s="${esc([F.orderCode(d.id), o.customerFirstName, o.customerLastName, o.phone, o.wilaya, o.commune, o.address, byId[o.pageId]?.productName, o.color, o.size, o.notes, o.total, S[o.status], F.fmtDate(o.createdAt)].join(" "))}">
    <b>${esc(o.customerFirstName)} ${esc(o.customerLastName)}</b> — <a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a>
    <p><small>رقم الطلب: ${F.orderCode(d.id)}</small></p>
    <p>${esc(byId[o.pageId]?.productName)} × ${esc(o.quantity)} ${esc(o.color)} ${esc(o.size)}</p>
    <p>التوصيل: ${esc(o.shippingFee ?? "-")} — المجموع: <b>${esc(o.total ?? "-")}</b></p>
    <p>${esc(o.wilaya)}، ${esc(o.commune)}، ${esc(o.address)}</p>
    <p>${esc(o.notes)}</p><small>${F.fmtDate(o.createdAt)}</small>
    <select data-id="${d.id}">${Object.entries(S).map(([k, v]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${v}</option>`).join("")}</select>
    ${o.status === "cancelled" ? `<div class="row"><button class="btn del" data-remove="${d.id}">حذف الطلب</button></div>` : ""}
    <div class="row"><button class="btn alt" data-label="png" data-order="${d.id}">ملصق PNG</button><button class="btn" data-label="print" data-order="${d.id}">🖨️ طباعة</button><button class="btn alt" data-label="pdf" data-order="${d.id}">ملصق PDF</button></div></div>`; }).join("")}`;
  };
  // تحديث فوري، الأحدث أولًا، والطلبات بلا تاريخ في الأسفل
  F.onLeave(F.onSnapshot(F.query(F.collection(db, "orders"), ...cond), snap => {
    rows = [...snap.docs].sort((a, b) => (F.ms(b.data().createdAt) ?? 0) - (F.ms(a.data().createdAt) ?? 0));
    draw();
  }, e => { app.innerHTML = `<p class="box">تعذر تحميل الطلبات: ${esc(F.errorText(e))}</p>`; }));
  app.onclick = async e => {
    const { label, order, remove, filter: chosen } = e.target.dataset;
    if (chosen) { filter = chosen; return draw(); }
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
