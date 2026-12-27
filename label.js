import { WILAYAS } from "./public-page.js";
// Code39: لكل رمز 9 عناصر (1 = عريض)
const C = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*";
const P = "000110100 100100001 001100001 101100000 000110001 100110000 001110000 000100101 100100100 001100100 100001001 001001001 101001000 000011001 100011000 001011000 000001101 100001100 001001100 000011100 100000011 001000011 101000010 000010011 100010010 001010010 000000111 100000110 001000110 000010110 110000001 011000001 111000000 010010001 110010000 011010000 010010100".split(" ");
export function drawLabel(o, page, id, sender) {
  const c = document.createElement("canvas"); c.width = 1181; c.height = 1772; // 10×15 سم
  const x = c.getContext("2d"), R = 1131;
  const text = (t, y, size, { at = R, align = "right", color = "#000", w = 1080, bold = true } = {}) => {
    x.fillStyle = color; x.textAlign = align; x.direction = /[\u0600-\u06FF]/.test(t) ? "rtl" : "ltr";
    x.font = `${bold ? 700 : 400} ${size}px Tajawal, Arial, sans-serif`; x.fillText(String(t), at, y, w);
  };
  const line = y => { x.fillStyle = "#000"; x.fillRect(30, y, 1121, 4); };
  x.fillStyle = "#fff"; x.fillRect(0, 0, 1181, 1772);
  x.lineWidth = 6; x.strokeRect(30, 30, 1121, 1712);
  text("Sellvia DZ", 125, 72, { at: 60, align: "left" });
  text("الدفع عند الاستلام", 120, 52);
  line(165);
  text(`المرسل: ${sender}`, 230, 40, { w: 700 });
  text(page.contactPhone || "", 230, 40, { at: 60, align: "left" });
  line(270);
  text("المرسل إليه", 335, 38, { bold: false });
  text(`${o.customerFirstName} ${o.customerLastName}`, 420, 70);
  text(o.phone, 515, 84);
  text(o.commune, 600, 52);
  text(o.address, 670, 44, { bold: false });
  line(710);
  const n = WILAYAS.indexOf(o.wilaya) + 1;
  x.fillStyle = "#000"; x.fillRect(30, 714, 1121, 190);
  text(o.wilaya, 845, 96, { color: "#fff", w: 800 });
  if (n && n <= 58) text(String(n).padStart(2, "0"), 862, 150, { at: 60, align: "left", color: "#fff" });
  text(`المنتج: ${page.productName || "-"}`, 980, 46);
  text(`الكمية: ${o.quantity}    اللون: ${o.color || "-"}    المقاس: ${o.size || "-"}`, 1055, 46);
  text(`ملاحظات: ${o.notes || "-"}`, 1125, 36, { bold: false });
  line(1165);
  text("المبلغ المطلوب تحصيله", 1230, 40, { at: 590, align: "center" });
  text(`${o.total ?? "-"} ${page.currency || "دج"}`, 1350, 110, { at: 590, align: "center" });
  text(`منها التوصيل: ${o.shippingFee ?? "-"} ${page.currency || "دج"}`, 1410, 36, { at: 590, align: "center", bold: false });
  line(1445);
  const code = id.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 10);
  const bars = [...`*${code}*`].flatMap(ch => [...P[C.indexOf(ch)]].map((b, i) => [b === "1" ? 3 : 1, i % 2 === 0]).concat([[1, false]]));
  const unit = Math.floor(1040 / bars.reduce((s, b) => s + b[0], 0));
  let px = (1181 - unit * bars.reduce((s, b) => s + b[0], 0)) / 2;
  x.fillStyle = "#000";
  for (const [w, black] of bars) { if (black) x.fillRect(px, 1485, w * unit, 180); px += w * unit; }
  text(code, 1718, 40, { at: 590, align: "center" });
  return c;
}
// ملف PDF من صفحة واحدة 10×15 سم يحتوي صورة JPEG
function toPdf(canvas) {
  const img = atob(canvas.toDataURL("image/jpeg", 0.95).split(",")[1]);
  const draw = "q 283.46 0 0 425.2 0 0 cm /I Do Q";
  const objs = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 283.46 425.2]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>",
    `<</Type/XObject/Subtype/Image/Width ${canvas.width}/Height ${canvas.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${img.length}>>stream\n${img}\nendstream`,
    `<</Length ${draw.length}>>stream\n${draw}\nendstream`];
  let pdf = "%PDF-1.4\n";
  const off = objs.map((o, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return String(at).padStart(10, "0") + " 00000 n \n"; });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${off.join("")}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;
  return new Blob([Uint8Array.from(pdf, ch => ch.charCodeAt(0))], { type: "application/pdf" });
}
export async function exportLabel(o, page, id, type, sender) {
  await document.fonts.load("700 40px Tajawal", "طلب").catch(() => {});
  const canvas = drawLabel(o, page, id, sender), a = document.createElement("a");
  a.download = `label-${id.slice(0, 8)}.${type}`;
  a.href = type === "pdf" ? URL.createObjectURL(toPdf(canvas)) : canvas.toDataURL("image/png");
  a.click();
}
