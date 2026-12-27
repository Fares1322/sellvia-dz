import * as F from "./core.js";
const { db } = F;
const ACTIVE = ["confirmed", "shipped", "delivered"];
// المخزون يُخصم عند التأكيد، ويعود عند الإلغاء أو الرجوع إلى «جديد» إن كان قد خُصم
export function stockPlan(o, next) {
  const held = o.stockDeducted === true;
  // طلب قديم مؤكد قبل V11: عولج مخزونه يدويًا فلا نلمسه
  if (o.stockDeducted === undefined && ACTIVE.includes(o.status) && next !== "cancelled" && next !== "new") return { delta: 0 };
  if (ACTIVE.includes(next) && !held) return { delta: -o.quantity, held: true };
  if (!ACTIVE.includes(next) && held) return { delta: o.quantity, held: false };
  return { delta: 0 };
}
export async function setStatus(orderId, next) {
  await F.runTransaction(db, async tx => {
    const ref = F.doc(db, "orders", orderId);
    const o = (await tx.get(ref)).data();
    if (o.status === next) return;
    const pageRef = F.doc(db, "pages", o.pageId), page = (await tx.get(pageRef)).data();
    const { delta, held } = stockPlan(o, next);
    const change = { status: next };
    if (delta && page) {
      const quantity = page.quantity + delta;
      if (quantity < 0) throw new Error(`المخزون غير كافٍ (المتوفر ${page.quantity})`);
      change.stockDeducted = held;
      tx.update(pageRef, { quantity, updatedAt: F.serverTimestamp() });
      tx.set(F.doc(F.collection(db, "stockMoves")), { ownerUid: o.ownerUid, pageId: o.pageId, orderId, delta, quantityAfter: quantity, createdAt: F.serverTimestamp() });
    }
    tx.update(ref, change);
  });
}
