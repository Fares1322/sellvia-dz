// Pixel فيسبوك وتيك توك (في الصفحة العامة فقط)
export function startPixels(p) {
  if (/^\d{10,20}$/.test(p.fbPixel || "")) {
    if (!window.fbq) {
      const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      f.push = f; f.loaded = true; f.version = "2.0"; f.queue = []; window._fbq = f;
      load("https://connect.facebook.net/en_US/fbevents.js");
    }
    fbq("init", p.fbPixel); fbq("track", "PageView"); fbq("track", "ViewContent", { content_name: p.productName, value: p.price, currency: "DZD" });
  }
  if (/^[A-Z0-9]{15,30}$/i.test(p.ttPixel || "")) {
    if (!window.ttq) {
      window.TiktokAnalyticsObject = "ttq";
      const t = window.ttq = [];
      for (const m of ["page", "track", "identify"]) t[m] = (...a) => t.push([m, ...a]);
      t._i = { [p.ttPixel]: [] }; t._t = { [p.ttPixel]: Date.now() }; t._o = { [p.ttPixel]: {} };
      load(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${p.ttPixel}&lib=ttq`);
    }
    ttq.page(); ttq.track("ViewContent", { content_name: p.productName, value: p.price, currency: "DZD" });
  }
}
export function trackOrder(p, value) {
  const data = { content_name: p.productName, value, currency: "DZD" };
  if (p.fbPixel) window.fbq?.("track", "Purchase", data);
  if (p.ttPixel) window.ttq?.track("PlaceAnOrder", data);
}
function load(src) { const s = document.createElement("script"); s.async = true; s.src = src; document.head.append(s); }
