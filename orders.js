import * as F from "./core.js";
import { exportLabel } from "./label.js";
import { setStatus } from "./stock.js";
const { app, db, esc } = F;
const FILTERS = { all: "الكل", new: "جديدة", confirmed: "مؤكدة", shipped: "مرسلة", delivered: "مستلمة", cancelled: "ملغاة", noanswer: "لم يرد", returned: "مرتجعة" };
const S = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى", noanswer: "لم يرد", returned: "مرتجع" };
export async function orders(user, pageId) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const cond = [F.where("ownerUid", "==", user.uid)];
  if (pageId) cond.push(F.where("pageId", "==", pageId));
  const pages = await F.getDocs(F.query(F.collection(db, "pages"), F.where("ownerUid", "==", user.uid)));
  const byId = Object.fromEntries(pages.docs.map(d => [d.id, d.data()]));
  let rows = [], filter = "all";
  const black = new Set((await F.getDoc(F.doc(db, "users", user.uid))).data()?.blacklist || []);
  const wa = o => `https://wa.me/${String(o.phone).replace(/\D/g, "").replace(/^0/, "213")}?text=${encodeURIComponent(`مرحبًا ${o.customerFirstName}، نتصل بك لتأكيد طلبك (${byId[o.pageId]?.productName || ""})`)}`;
  const csv = () => {
    // منع تنفيذ المعادلات في Excel، والحفاظ على صفر الهاتف
    const cell = v => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const data = [["رقم الطلب", "التاريخ", "الاسم", "اللقب", "الهاتف", "الولاية", "البلدية", "العنوان", "المنتج", "الكمية", "اللون", "المقاس", "التوصيل", "المجموع", "الحالة"],
      ...rows.filter(d => filter === "all" || d.data().status === filter).map(d => { const o = d.data(); return [F.orderCode(d.id), F.fmtDate(o.createdAt), o.customerFirstName, o.customerLastName, "\t" + o.phone, o.wilaya, o.commune, o.address, byId[o.pageId]?.productName, o.quantity, o.color, o.size, o.shippingFee, o.total, S[o.status]]; })];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + data.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "orders.csv"; a.click();
  };
  const draw = () => {
    const list = rows.filter(d => filter === "all" || d.data().status === filter);
    app.innerHTML = `<a href="#/dashboard">رجوع</a><h1>الطلبات (${list.length})</h1>
  <details class="filter"><summary class="btn alt">⏷ تصفية: ${FILTERS[filter]}</summary><div class="box">${Object.entries(FILTERS).map(([k, v]) => `<button data-filter="${k}" class="${k === filter ? "on" : ""}">${v} (${rows.filter(d => k === "all" || d.data().status === k).length})</button>`).join("")}</div></details>
  ${rows.some(d => d.data().status === "cancelled") ? '<button class="btn del" data-remove="all">حذف كل الطلبات الملغاة</button>' : ""}
  ${list.length ? '<button class="btn alt" data-csv="1">تصدير Excel (CSV)</button>' : ""}
  ${rows.length && !list.length ? '<p class="box">لا توجد طلبات بهذه الحالة.</p>' : ""}
  ${rows.length ? "" : '<p class="box">لا توجد طلبات بعد. انشر صفحتك وشارك رابطها.</p>'}
  ${list.map(d => { const o = d.data(); return `<div class="box" data-s="${esc([F.orderCode(d.id), o.customerFirstName, o.customerLastName, o.phone, o.wilaya, o.commune, o.address, byId[o.pageId]?.productName, o.color, o.size, o.notes, o.total, S[o.status], F.fmtDate(o.createdAt)].join(" "))}">
    <b>${esc(o.customerFirstName)} ${esc(o.customerLastName)}</b> — <a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a>
    <p><small>رقم الطلب: ${F.orderCode(d.id)}</small></p>
    ${black.has(o.phone) ? '<p class="warn">⚠️ هذا الرقم في القائمة السوداء</p>' : ""}
    <div class="row"><a class="btn alt" href="tel:${esc(o.phone)}">📞 اتصال</a><a class="btn alt" target="_blank" rel="noopener" href="${esc(wa(o))}">💬 واتساب</a><button class="btn alt" data-black="${esc(o.phone)}">${black.has(o.phone) ? "إزالة من السوداء" : "🚫 قائمة سوداء"}</button></div>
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
    const { label, order, remove, filter: chosen, black: phone, csv: exportCsv } = e.target.dataset;
    if (exportCsv) return csv();
    if (phone) {
      const had = black.has(phone);
      had ? black.delete(phone) : black.add(phone);
      try { await F.setDoc(F.doc(db, "users", user.uid), { blacklist: [...black] }, { merge: true }); }
      catch (err) { had ? black.add(phone) : black.delete(phone); F.toast(F.errorText(err), false); }
      return draw();
    }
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
