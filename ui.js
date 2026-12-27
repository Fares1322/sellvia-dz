import * as F from "./core.js";
const COLORS = { "أخضر": "#0f5e55", "أزرق": "#1d63d8", "كحلي": "#1e2f66", "بنفسجي": "#6d35c4", "وردي": "#c2306b", "أحمر داكن": "#9f2435", "برتقالي": "#c2530a", "رمادي": "#475569" };
const ITEMS = [["dashboard", "🏠", "صفحاتي"], ["orders", "📦", "الطلبات"], ["new", "➕", "صفحة جديدة"], ["stats", "📊", "الإحصائيات"], ["settings", "⚙️", "الإعدادات"]];
const load = k => { try { return localStorage.getItem(k); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
export function applyTheme() {
  const root = document.documentElement;
  root.dataset.mode = load("mode") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const c = load("color");
  // في الوضع الليلي يُفتَّح الكحلي ليبقى مقروءًا
  if (Object.values(COLORS).includes(c)) root.style.setProperty("--p", root.dataset.mode === "dark" ? `color-mix(in srgb, ${c} 65%, #7fa8ff)` : c);
}
// البحث داخل الصفحة الحالية
const norm = s => String(s).toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/#/g, "").trim();
function runSearch() {
  const q = norm(document.getElementById("q").value), items = [...document.querySelectorAll("#app [data-s]")];
  for (const el of items) el.hidden = !!q && !norm(el.dataset.s).includes(q);
  document.getElementById("none").hidden = !q || items.some(el => !el.hidden);
}
function setupSearch() {
  const input = document.getElementById("q"), bar = document.getElementById("searchbar");
  bar.hidden = true; input.value = ""; document.getElementById("none").hidden = true;
  document.getElementById("search").onclick = () => { bar.hidden = !bar.hidden; if (bar.hidden) input.value = ""; else input.focus(); runSearch(); };
  input.oninput = runSearch;
}
new MutationObserver(runSearch).observe(document.getElementById("app"), { childList: true, subtree: true });
export function renderNav(user, page) {
  setupSearch();
  const brand = document.querySelector("header .brand");
  if (page === "p") brand.removeAttribute("href"); else brand.setAttribute("href", "#/");
  const show = !!user && page !== "p";
  document.body.classList.toggle("nav", show);
  const side = document.getElementById("side"), bottom = document.getElementById("bottom");
  side.classList.remove("open");
  if (!show) { side.innerHTML = bottom.innerHTML = ""; return; }
  const links = ITEMS.map(([k, i, n]) => `<a href="#/${k}" class="${k === page ? "on" : ""}"><b>${i}</b> ${n}</a>`).join("");
  bottom.innerHTML = links;
  side.innerHTML = `<div class="brand">Sellvia DZ</div>${links}<hr class="my-3">
    <button class="item" id="mode">🌓 ليلي / نهاري</button><p>لون الواجهة</p>
    <div class="row">${Object.entries(COLORS).map(([n, c]) => `<button class="pick" data-c="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join("")}</div>
    <button class="item" id="logout">🚪 خروج</button>`;
  side.onclick = async e => {
    const b = e.target.closest("button");
    if (e.target.closest("a")) side.classList.remove("open");
    if (!b) return;
    if (b.id === "mode") { save("mode", document.documentElement.dataset.mode === "dark" ? "light" : "dark"); applyTheme(); }
    if (b.dataset.c) { save("color", b.dataset.c); applyTheme(); }
    if (b.id === "logout") { await F.signOut(F.auth); location.hash = "#/"; }
  };
  document.getElementById("menu").onclick = () => side.classList.add("open");
  document.getElementById("shade").onclick = () => side.classList.remove("open");
}
