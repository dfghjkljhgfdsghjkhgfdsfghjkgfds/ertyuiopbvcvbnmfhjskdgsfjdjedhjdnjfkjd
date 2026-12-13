/**
 * ADS ASSISTANT — server side (SERVER ONLY)
 * ─────────────────────────────────────────────────────────────────────────────
 * Answers customer questions about ADS Wholesaler.
 *  • If ANTHROPIC_API_KEY is set, the question goes to Claude with the store
 *    knowledge below as its only source of truth.
 *  • Otherwise (or if the call fails) a built-in keyword assistant answers from
 *    the same knowledge, so the chat always works.
 * Anything outside the knowledge gets a polite "I don't have that" + how to
 * reach the team — the bot never invents prices, stock or policies.
 */

import { storeConfig } from "@/config/store";

export type BotMessage = { role: "user" | "assistant"; content: string };

const c = storeConfig;
const hours = c.contact.hours ?? "Mon – Sat: 6 AM – 6 PM CT";
const free = c.shipping.freeShippingThreshold;
const contactLine =
  [c.contact.phone && `phone ${c.contact.phone}`, c.contact.email && `email ${c.contact.email}`]
    .filter(Boolean)
    .join(" or ") || "the Contact page on our website";

const KNOWLEDGE = `
ABOUT: ${c.name} is a B2B wholesale grocery supplier in Texas, USA. Tagline: "${c.tagline}". We supply restaurants, stores, caterers and other businesses with produce, dairy & eggs, meat & seafood, bakery, pantry staples, beverages, snacks, breakfast, frozen foods, household and international foods, sold by the case or bulk pack.
ACCOUNTS & PRICES: Wholesale prices are shown to registered business customers only. Register for free at the Register page (Sign in button, top right), then prices appear on every product.
ORDERING: Browse by department, brand or search (name, brand or SKU). "Quick Order" lets you add many items fast by SKU and quantity. Add to basket, then check out.
DELIVERY: We deliver across Texas. Delivery fees and available dates depend on your delivery location; set your location at the top of the site. Free delivery on orders over $${free}. We are closed Sundays. Pickup is available. Order cut-off and delivery dates are shown at checkout.
HOURS: ${hours}.
PAYMENT: ${c.payments.cod.label} — ${c.payments.cod.description}${c.payments.bankTransfer.enabled ? ` Bank transfer is also available.` : ""} Online card payment is not available yet.
RETURNS: ${c.returns.policyText.replace(/\n/g, " ")}
REFUNDS: ${c.returns.refundTerms.replace(/\n/g, " ")}
EXCHANGES: ${c.returns.exchangeTerms.replace(/\n/g, " ")}
TAX: Most groceries are sales-tax exempt in Texas; any applicable tax is shown at checkout.
TRACKING: Signed-in customers can see order status under "My orders" / Track order.
CONTACT: ${contactLine}. Hours: ${hours}. Signed-in customers can also message the seller from the chat.
`.trim();

const SYSTEM_PROMPT = `You are the friendly assistant for ${c.name}, a Texas B2B wholesale grocery supplier. Greet warmly, answer briefly (1-4 short sentences, plain text, no markdown), and use ONLY the facts below. Never invent prices, stock, delivery dates or policies. If you don't know something or it isn't in the facts, say so politely, and point the customer to ${contactLine} (or the seller chat if signed in). Politely decline unrelated topics and steer back to ${c.name}.

FACTS:
${KNOWLEDGE}`;

// ─── Built-in keyword assistant ───────────────────────────────────────────────

const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));

function ruleBasedAnswer(question: string): string {
  const t = question.toLowerCase().trim();

  if (/^(hi|hii+|hello|hey|heyy*|yo|hola|namaste|good\s*(morning|afternoon|evening)|greetings|sup)\b/.test(t) || t === "hy") {
    return `Hello! 👋 Welcome to ${c.name}. I can help with prices, delivery, payment, returns, ordering and your account. What would you like to know?`;
  }
  if (has(t, "thank", "thanks", "thx", "great", "awesome")) {
    return "You're very welcome! Is there anything else I can help you with?";
  }
  if (/^(bye|goodbye|see you|that'?s all|no thanks?)\b/.test(t)) {
    return `Thanks for chatting with ${c.name}. Have a great day! 🙂`;
  }
  if (has(t, "who are you", "your name", "what are you", "are you a bot", "are you ai", "are you human")) {
    return `I'm the ${c.name} virtual assistant. I can answer questions about our products, delivery, payment and returns.`;
  }
  if (has(t, "what is ads", "about ads", "about you", "what do you sell", "what do you do", "who is ads")) {
    return `${c.name} is a wholesale grocery supplier for Texas businesses — produce, dairy & eggs, meat & seafood, bakery, pantry staples, beverages, snacks, frozen and more, sold by the case or in bulk.`;
  }
  if (has(t, "price", "pricing", "cost", "how much", "rate", "see prices", "wholesale price", "discount")) {
    return "Wholesale prices are shown to registered business customers. Register for free with the Sign in button at the top right, and prices will appear on every product.";
  }
  if (has(t, "register", "sign up", "signup", "create account", "open account", "new account", "join")) {
    return "Registering is free: tap Sign in at the top right, choose Register, and fill in your business details. Once you're signed in, you'll see wholesale prices.";
  }
  if (has(t, "login", "log in", "sign in", "password", "forgot")) {
    return "Use the Sign in button at the top right. If you forgot your password, choose “Forgot password?” on the sign-in page and we'll help you reset it.";
  }
  if (has(t, "free delivery", "free shipping", "minimum", "min order", "moq")) {
    return `Delivery is free on orders over $${free}. Smaller orders pay a delivery fee that depends on your delivery location and is shown at checkout.`;
  }
  if (has(t, "deliver", "shipping", "ship ", "delivery", "when will", "arrive", "texas", "area", "zip", "city")) {
    return `We deliver across Texas. Set your location at the top of the site to see delivery options and dates. Delivery is free on orders over $${free}, and we're closed on Sundays. Pickup is also available.`;
  }
  if (has(t, "pickup", "pick up", "collect")) {
    return "Yes, pickup is available — choose it at checkout. We're open " + hours + ".";
  }
  if (has(t, "pay", "payment", "cash", "cheque", "check", "card", "credit", "bank", "invoice")) {
    return `You can pay on delivery by cash or business check. ${c.payments.bankTransfer.enabled ? "Bank transfer is also available. " : ""}Online card payment isn't available yet.`;
  }
  if (has(t, "return", "refund", "damage", "spoil", "wrong item", "missing", "short", "exchange", "replace", "credit")) {
    return "Perishables: report damaged, short or spoiled items within 24 hours of delivery with a photo. Unopened shelf-stable cases can be returned within 7 days. Approved returns are credited in full or picked up on your next delivery.";
  }
  if (has(t, "hour", "open", "close", "time", "sunday", "saturday", "when are you")) {
    return `Our hours are ${hours}. We're closed on Sundays.`;
  }
  if (has(t, "quick order", "bulk", "sku", "many items", "case")) {
    return "Use Quick Order in the top menu to add many items fast by SKU and quantity. Products are sold by the case or bulk pack, and you can search by name, brand or SKU.";
  }
  if (has(t, "order", "track", "status", "where is my")) {
    return "Signed-in customers can see order status under “My orders”. To change or cancel an order, please message the seller from the chat or contact us as soon as possible.";
  }
  if (has(t, "category", "categories", "department", "product", "stock", "available", "have you got", "do you have", "fruit", "vegetable", "dairy", "egg", "meat", "fish", "seafood", "rice", "oil", "bakery", "bread", "beverage", "drink", "snack", "frozen", "coffee", "tea", "water")) {
    return "We carry fruits & vegetables, dairy & eggs, meat & seafood, bakery, pantry staples (rice, grains, oils), beverages, snacks, breakfast, frozen, household and international foods. Use the search bar or Departments menu — and sign in to see prices and availability.";
  }
  if (has(t, "brand")) {
    return "You can browse all the brands we carry from the Brands page in the top menu or the “Brands we carry” section on the homepage.";
  }
  if (has(t, "tax", "vat", "gst")) {
    return "Most groceries are sales-tax exempt in Texas. Any applicable tax is shown at checkout.";
  }
  if (has(t, "contact", "phone", "call", "email", "mail", "address", "whatsapp", "speak", "human", "agent", "person", "support", "help")) {
    return `You can reach our team via ${contactLine}. We're available ${hours}. If you're signed in, you can also message the seller from this chat.`;
  }

  return `I'm sorry, I don't have information about that yet. For this one, please reach our team via ${contactLine} (${hours}) and they'll be glad to help. Is there anything else I can help you with?`;
}

// ─── Optional Claude call ─────────────────────────────────────────────────────

async function claudeAnswer(history: BotMessage[], apiKey: string): Promise<string | null> {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env["ADS_BOT_MODEL"] ?? "claude-haiku-5-5",
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages: history.slice(-10),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.find((b) => b.type === "text")?.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function answerCustomer(history: BotMessage[]): Promise<string> {
  const last = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (apiKey) {
    const ai = await claudeAnswer(history, apiKey);
    if (ai) return ai;
  }
  return ruleBasedAnswer(last);
}
