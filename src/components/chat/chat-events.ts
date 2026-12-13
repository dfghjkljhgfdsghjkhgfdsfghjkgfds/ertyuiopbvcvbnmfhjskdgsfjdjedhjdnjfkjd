/**
 * CHAT EVENTS — ADS Wholesaler
 * Open the "Chat with Seller" widget from anywhere (order page, product page…).
 */

export type ChatContext = {
  orderId?: string | null;
  productId?: string | null;
  /** Shown as the conversation title before the first message is sent */
  title?: string | null;
};

export const OPEN_CHAT_EVENT = "lm:open-chat";

export function openSellerChat(ctx: ChatContext): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ChatContext>(OPEN_CHAT_EVENT, { detail: ctx }));
}
