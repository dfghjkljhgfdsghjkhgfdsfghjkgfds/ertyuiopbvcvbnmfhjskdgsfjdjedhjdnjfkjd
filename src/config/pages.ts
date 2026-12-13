/**
 * CONTENT PAGES — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Policy pages (Shipping, Returns, Privacy, Terms) and the footer "Support"
 * links. Admins edit all of this in Admin → Settings → Pages; the text below is
 * only the starting content used until something is saved.
 *
 * Page bodies use simple formatting:
 *   ## Heading        ### Sub-heading      - bullet       1. numbered
 *   **bold**          [link text](/contact)               > highlighted note
 * Placeholders {store} {email} {phone} {address} {hours} are filled from
 * Admin → Settings → General.
 */

export const CONTENT_PAGES = [
  { key: "shipping", path: "/shipping-policy", label: "Shipping Policy" },
  { key: "returns", path: "/return-policy", label: "Return Policy" },
  { key: "privacy", path: "/privacy", label: "Privacy Policy" },
  { key: "terms", path: "/terms", label: "Terms & Conditions" },
] as const;

export type ContentPageKey = (typeof CONTENT_PAGES)[number]["key"];

export type ContentPage = {
  title: string;
  /** One-line summary shown under the title and used as the meta description */
  intro: string;
  body: string;
};

export type FooterLink = { enabled: boolean; label: string; href: string };

/** Slots for footer "Support" links */
export const FOOTER_LINK_SLOTS = [1, 2, 3, 4, 5, 6] as const;

export const DEFAULT_SUPPORT_LINKS: FooterLink[] = [
  { enabled: true, label: "Contact Us", href: "/contact" },
  { enabled: true, label: "Shipping Policy", href: "/shipping-policy" },
  { enabled: true, label: "Return Policy", href: "/return-policy" },
  { enabled: true, label: "Privacy Policy", href: "/privacy" },
  { enabled: true, label: "Terms & Conditions", href: "/terms" },
  { enabled: false, label: "FAQ", href: "/contact" },
];

export const DEFAULT_CONTACT_INTRO =
  "Questions about wholesale pricing, an order or a delivery? Call or email our account team — we reply within one business day, usually much faster.";

export const DEFAULT_PAGES: Record<ContentPageKey, ContentPage> = {
  shipping: {
    title: "Shipping & Delivery Policy",
    intro: "Where we deliver, delivery windows and what it costs.",
    body: `## Delivery areas
We deliver to businesses across Texas with our own refrigerated trucks in major metro areas (Austin, San Antonio, Houston, Dallas–Fort Worth) and trusted carriers everywhere else in the state.

## Delivery time
- **Metro areas:** next business day for orders placed before 2 PM CT
- **Rest of Texas:** 1–3 business days

The estimate for your address is shown at checkout. Orders placed on Sundays or public holidays go out on the next business day.

## Delivery charges
- The delivery charge is shown at checkout before you place the order.
- Orders above the free-delivery amount shown on our site ship free.
- Chilled and frozen items travel in temperature-controlled vehicles at no extra cost.

## Receiving your order
Please have someone available to receive the delivery during your business hours. Check the items and temperatures on arrival and note any shortage or damage on the delivery slip.

## Pay on Delivery
Pay the driver by cash or business check when your order arrives. Card and online payments are coming soon.

## Order tracking
Follow every order from **My Orders**. We will contact you if anything changes.

> Questions about a delivery? [Contact us](/contact) or call {phone}.`,
  },
  returns: {
    title: "Returns & Credits Policy",
    intro: "Short, damaged or wrong items — here is how we make it right.",
    body: `## Report problems quickly
- **Fresh, chilled and frozen items:** report within **24 hours** of delivery.
- **Shelf-stable and household items:** report within **7 days** of delivery.

## What we credit or replace
- Items missing from your delivery (shortages)
- Items damaged in transit or delivered out of temperature
- Wrong items or items that do not match the description
- Products past their best-by date on arrival

## What cannot be returned
- Perishable items that were accepted without a note and reported after 24 hours
- Opened or partly used cases, unless the product is defective
- Products stored incorrectly after delivery

## How to request a credit
1. Go to **My Orders** and open the order.
2. Choose **Request return** and tell us what is wrong — photos help.
3. Our team reviews it within one business day and arranges a pickup, replacement or credit.

## Credits and refunds
- Approved claims are issued as store credit on your account (fastest), or as a refund by check or bank transfer.
- Refunds are usually processed within 5–7 business days.

> Need help with a return? [Contact us](/contact).`,
  },
  privacy: {
    title: "Privacy Policy",
    intro: "How {store} collects, uses and protects your business and personal information.",
    body: `## Information we collect
- **Account details:** business name, business type, contact name, phone number, email address and optional sales-tax / resale ID
- **Order details:** delivery address, items ordered, payment method
- **Usage information:** pages visited, device and browser type

## How we use your information
- To open and manage your wholesale account and show you wholesale prices
- To process, deliver and support your orders
- To contact you about orders, credits and support requests
- To send offers, only if you agree to receive them

## Sharing your information
We never sell your information. We only share what is needed with:
- Delivery partners, to deliver your order
- Payment providers, to process payments securely
- Authorities, when required by law

## How we protect your data
Your data is sent over secure (HTTPS) connections and stored on protected servers. Only authorized staff can access customer information. We do not store card details.

## Cookies
We use cookies to keep you signed in, remember your cart and understand how the site is used. You can clear cookies in your browser at any time.

## Your rights
You can view and update your details in your account, or ask us to delete your account and data by contacting us.

## Contact
For privacy questions, email {email} or call {phone}.`,
  },
  terms: {
    title: "Terms & Conditions",
    intro: "The terms for wholesale accounts and orders with {store}.",
    body: `## Agreement
By opening an account or placing an order, you agree to these terms.

## Wholesale accounts
- {store} sells to businesses. Wholesale prices are shown only to signed-in account holders and may not be shared publicly.
- You confirm the business information you give us is accurate. We may ask for a sales-tax permit or resale certificate.
- We may suspend accounts that misuse the site or our pricing.

## Products and prices
- Prices are in US dollars and may change without notice. The price at the time of your order is the price you pay.
- Sales tax is added where it applies, unless we have a valid resale or exemption certificate on file.
- Product photos are for illustration; brands and pack sizes can vary slightly with supply.
- If an item is listed at a wrong price by mistake, we may cancel it from the order.

## Orders
- An order is confirmed only when we accept it.
- We may substitute an equivalent product when an item is out of stock, or remove it from the order.
- You can cancel an order before it is dispatched from **My Orders**.

## Payment
We currently accept pay on delivery (cash or business check). Returned checks may incur a fee.

## Delivery and returns
Delivery is covered by our [Shipping Policy](/shipping-policy) and credits by our [Returns Policy](/return-policy).

## Your account
You are responsible for keeping your login safe and for all orders placed from your account.

## Limitation of liability
{store} is not responsible for indirect or consequential losses beyond the value of the products ordered.

## Governing law
These terms are governed by the laws of the State of Texas.

## Contact
Questions about these terms? Email {email} or call {phone}.`,
  },
};
