// الموجّه (Hash Router)
import * as F from "./core.js";
import { authPage } from "./auth.js";
import { dashboard } from "./dashboard.js";
import { builder } from "./page-builder.js";
import { publicPage } from "./public-page.js";
import { orders } from "./orders.js";
import { settings } from "./settings.js";
import { stats } from "./stats.js";
import { applyTheme, renderNav } from "./ui.js";
applyTheme();
const { app, auth } = F;
async function route() {
  app.onclick = app.onchange = null;
  F.leave();
  const [, page = "", arg] = location.hash.split("/");
  try {
    if (page === "p") renderNav(null, page);
    if (page === "p") return await publicPage(arg);
    await auth.authStateReady();
    const user = auth.currentUser?.emailVerified ? auth.currentUser : null;
    renderNav(user, page === "edit" ? "dashboard" : page);
    if (page === "login" || page === "register") return authPage(page === "register");
    const guarded = { dashboard: () => dashboard(user), new: () => builder(user), edit: () => builder(user, arg), orders: () => orders(user, arg), settings: () => settings(user), stats: () => stats(user) }[page];
    if (guarded) return user ? await guarded() : (location.hash = "#/login");
    app.innerHTML = `<section class="py-12"><h1 class="!text-4xl">بِع منتجك بالدفع عند الاستلام</h1>
      <p class="mb-6">أنشئ صفحة لمنتجك، شارك رابطها، واستقبل الطلبات في مكان واحد.</p>
      <a class="btn" href="#/${user ? "dashboard" : "register"}">${user ? "لوحة التحكم" : "إنشاء حساب"}</a>
      ${user ? "" : '<a class="btn alt" href="#/login">تسجيل الدخول</a>'}</section>`;
  } catch (e) { console.error(e); F.toast(F.errorText(e), false); }
}
addEventListener("hashchange", route);
// انتهاء الجلسة أو الخروج من جهاز آخر
F.onAuthStateChanged(auth, u => { if (!u && !/^#\/(p|login|register)|^#?\/?$/.test(location.hash)) route(); });
route();
