import * as F from "./core.js";
const { app, db, esc } = F;
const S = { new: "جديد", confirmed: "مؤكد", shipped: "مرسل", delivered: "مسلّم", cancelled: "ملغى", noanswer: "لم يرد", returned: "مرتجع" };
// رسم التقرير المعروض على صورة
function toPng(report) {
  const cards = [...report.querySelectorAll(".stats .box")];
  const tables = [...report.querySelectorAll("table")];
  const c = document.createElement("canvas"); c.width = 1080;
  c.height = 210 + Math.ceil(cards.length / 2) * 170 + tables.reduce((h, t) => h + 110 + t.rows.length * 62, 0) + 40;
  const x = c.getContext("2d");
  const text = (t, at, y, size, w, color = "#1e293b", align = "right") => {
    x.direction = "rtl"; x.textAlign = align; x.fillStyle = color;
    x.font = `700 ${size}px Tajawal, Arial, sans-serif`; x.fillText(t, at, y, w);
  };
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  text("إحصائيات Sellvia DZ", 1040, 80, 52, 1000, "#0f5e55");
  text(report.querySelector("p").textContent, 1040, 145, 32, 1000);
  cards.forEach((card, i) => {
    const left = i % 2 ? 40 : 550, y = 190 + Math.floor(i / 2) * 170;
    x.fillStyle = "#eef2f1"; x.fillRect(left, y, 490, 150);
    text(card.firstChild.textContent.trim(), left + 460, y + 55, 34, 440);
    text(card.querySelector("b").textContent, left + 460, y + 120, 56, 440, "#0f5e55");
  });
  let y = 200 + Math.ceil(cards.length / 2) * 170;
  for (const table of tables) {
    text(table.closest(".box").querySelector("h2").textContent, 1040, y + 60, 40, 1000, "#0f5e55");
    y += 110;
    for (const row of table.rows) {
      [...row.cells].forEach((cell, i) => text(cell.textContent, [1040, 620, 430, 230][i], y + 20, 32, [400, 160, 170, 190][i]));
      x.fillStyle = "#dde5e2"; x.fillRect(40, y + 36, 1000, 2);
      y += 62;
    }
  }
  return c;
}
export async function stats(user) {
  app.innerHTML = "<p>جارٍ التحميل…</p>";
  const mine = c => F.getDocs(F.query(F.collection(db, c), F.where("ownerUid", "==", user.uid)));
  const [os, ps] = await Promise.all([mine("orders"), mine("pages")]);
  const names = Object.fromEntries(ps.docs.map(d => [d.id, d.data().productName]));
  const all = os.docs.map(d => d.data());
  const draw = days => {
    const list = all.filter(o => !days || (F.ms(o.createdAt) && Date.now() - F.ms(o.createdAt) < days * 864e5));
    const by = s => list.filter(o => o.status === s), sum = a => a.reduce((t, o) => t + (Number(o.total) || 0), 0);
    const pct = n => list.length ? Math.round(n * 100 / list.length) + "%" : "0%";
    const card = (t, v) => `<div class="box">${t}<b>${v}</b></div>`;
    const table = (title, key) => {
      const g = {};
      for (const o of list) (g[key(o)] ||= []).push(o);
      return `<div class="box"><h2><strong>${title}</strong></h2><table><tr><th></th><th>الطلبات</th><th>المسلّمة</th><th>مبيعاتها (دج)</th></tr>
        ${Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([k, a]) => { const d = a.filter(o => o.status === "delivered"); return `<tr data-s="${esc(k)}"><td>${esc(k)}</td><td>${a.length}</td><td>${d.length}</td><td>${sum(d)}</td></tr>`; }).join("")}</table></div>`;
    };
    app.querySelector("#report").innerHTML = `<p>${days ? `آخر ${days} يومًا` : "كل الفترة"} — طُبع في ${new Date().toLocaleDateString("ar-DZ")}</p>
    <div class="stats">${card("كل الطلبات", list.length)}${card("مبيعات مسلّمة (دج)", sum(by("delivered")))}
    ${card("قيد التحصيل (دج)", sum([...by("confirmed"), ...by("shipped")]))}${card("نسبة التسليم", pct(by("delivered").length))}
    ${Object.entries(S).map(([k, n]) => card(n, by(k).length)).join("")}${card("نسبة الإلغاء", pct(by("cancelled").length))}${card("نسبة المرتجعات", pct(by("returned").length))}</div>
    ${table("حسب المنتج", o => names[o.pageId] || "صفحة محذوفة")}${table("حسب الولاية", o => o.wilaya)}`;
  };
  app.innerHTML = `<h1>الإحصائيات</h1><div class="row noprint"><select id="range" class="grow"><option value="0">كل الفترة</option><option value="7">آخر 7 أيام</option><option value="30">آخر 30 يومًا</option></select><button class="btn" id="print">طباعة / PDF</button><button class="btn alt" id="png">صورة PNG</button></div><div id="report"></div>`;
  app.querySelector("#range").onchange = e => draw(Number(e.target.value));
  app.querySelector("#print").onclick = () => window.print();
  app.querySelector("#png").onclick = async () => {
    await document.fonts.load("700 40px Tajawal", "طلب").catch(() => {});
    const a = document.createElement("a");
    a.download = `stats-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = toPng(app.querySelector("#report")).toDataURL("image/png");
    a.click();
  };
  draw(0);
}
