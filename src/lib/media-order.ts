/**
 * PRODUCT GALLERY ORDER — photos and videos in one list.
 * Stored as keys: "image:<url>" and "video:<youtube id>" (products.media_order).
 * Anything not in the saved order keeps its natural place after the ordered items.
 */

export const imageKey = (url: string) => `image:${url}`;
export const videoKey = (id: string) => `video:${id}`;

/** Sort items by the saved order; unknown items follow, in their original order. */
export function applyMediaOrder<T>(items: T[], keyOf: (item: T) => string, order: string[]): T[] {
  if (order.length === 0) return items;
  const rank = new Map(order.map((k, i) => [k, i]));
  return items
    .map((item, i) => ({ item, i, r: rank.get(keyOf(item)) }))
    .sort((a, b) => (a.r ?? order.length + a.i) - (b.r ?? order.length + b.i))
    .map((x) => x.item);
}
