import * as F from "./core.js";
const { app, db, esc } = F;
const S = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى" };
export async function stats(user) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const mine = c => F.getDocs(F.query(F.collection(db, c), F.where("ownerUid", "==", user.uid)));
  const [os, ps] = await Promise.all([mine("orders"), mine("pages")]);
  const names = Object.fromEntries(ps.docs.map(d => [d.id, d.data().productName]));
  const all = os.docs.map(d => d.data());
  const draw = days => {
    const list = all.filter(o => !days || Date.now() - o.createdAt.toDate() < days * 864e5);
    const by = s => list.filter(o => o.status === s), sum = a => a.reduce((t, o) => t + (Number(o.total) || 0), 0);
    const pct = n => list.length ? Math.round(n * 100 / list.length) + "%" : "0%";
    const card = (t, v) => `<div class="box">${t}<b>${v}</b></div>`;
    const table = (title, key) => {
      const g = {};
      for (const o of list) (g[key(o)] ||= []).push(o);
      return `<div class="box"><h2><strong>${title}</strong></h2><table><tr><th></th><th>الطلبات</th><th>المسلّمة</th><th>مبيعاتها (دج)</th></tr>
        ${Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([k, a]) => { const d = a.filter(o => o.status === "delivered"); return `<tr><td>${esc(k)}</td><td>${a.length}</td><td>${d.length}</td><td>${sum(d)}</td></tr>`; }).join("")}</table></div>`;
    };
    app.querySelector("#report").innerHTML = `<p>${days ? `آخر ${days} يومًا` : "كل الفترة"} — طُبع في ${new Date().toLocaleDateString("ar-DZ")}</p>
    <div class="stats">${card("كل الطلبات", list.length)}${card("مبيعات مسلّمة (دج)", sum(by("delivered")))}
    ${card("قيد التحصيل (دج)", sum([...by("confirmed"), ...by("shipped")]))}${card("نسبة التسليم", pct(by("delivered").length))}
    ${Object.entries(S).map(([k, n]) => card(n, by(k).length)).join("")}${card("نسبة الإلغاء", pct(by("cancelled").length))}</div>
    ${table("حسب المنتج", o => names[o.pageId] || "صفحة محذوفة")}${table("حسب الولاية", o => o.wilaya)}`;
  };
  app.innerHTML = `<h1>الإحصائيات</h1><div class="row noprint"><select id="range" class="grow"><option value="0">كل الفترة</option><option value="7">آخر 7 أيام</option><option value="30">آخر 30 يومًا</option></select><button class="btn" id="print">طباعة / PDF</button></div><div id="report"></div>`;
  app.querySelector("#range").onchange = e => draw(Number(e.target.value));
  app.querySelector("#print").onclick = () => window.print();
  draw(0);
}
