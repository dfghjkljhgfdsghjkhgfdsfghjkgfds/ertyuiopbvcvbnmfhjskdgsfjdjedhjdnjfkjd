/**
 * CONTENT PAGES — LightMart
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
  "Have a question about a product, an order or a delivery? Call, message or chat with us — we usually reply within a few minutes during business hours.";

export const DEFAULT_PAGES: Record<ContentPageKey, ContentPage> = {
  shipping: {
    title: "Shipping Policy",
    intro: "Where we deliver, how long it takes and what it costs.",
    body: `## Delivery areas
We deliver across Nepal through our own riders inside the Kathmandu Valley and trusted courier partners outside the valley.

## Delivery time
- **Kathmandu Valley:** 1–2 working days
- **Major cities** (Pokhara, Biratnagar, Butwal, Chitwan, Birgunj…): 3–5 working days
- **Other areas:** 5–7 working days

The exact estimate for your location is shown on each product page and at checkout. Orders placed on public holidays or non-working days are dispatched on the next working day.

## Delivery charges
- Delivery charges depend on your location and are shown at checkout before you pay.
- Orders above the free-delivery amount shown on our site are delivered free.
- Heavy items such as inverters and large batteries may have an extra handling charge, shown at checkout.

## Order tracking
You can follow your order anytime from **My Orders**. We will also call you before delivery.

## Cash on Delivery
Cash on Delivery is available in most areas. Please keep the exact amount ready when the rider arrives.

## Inspection on delivery
Please check the package in front of the rider. If the box is damaged or an item is missing, tell the rider and contact us the same day.

> Questions about a delivery? [Contact us](/contact) or call {phone}.`,
  },
  returns: {
    title: "Return & Refund Policy",
    intro: "Easy returns on eligible products — here is how it works.",
    body: `## Return window
You can request a return within **7 days** of delivery. Some products have their own return or warranty terms — these are shown on the product page.

## Items that can be returned
- Wrong item delivered
- Item damaged or defective on arrival
- Item that does not match the description

Items must be unused, with all accessories, manuals and original packaging.

## Items that cannot be returned
- Products that have been installed, used or physically damaged after delivery
- Batteries and inverters with broken seals, unless defective
- Products marked "non-returnable" on the product page

## How to request a return
1. Go to **My Orders** and open the order.
2. Choose **Request return** and tell us the reason (photos help).
3. Our team will review it within 1–2 working days and arrange a pickup.

## Refunds
- Refunds are made after the returned item passes inspection.
- Refunds go back to the original payment method, or to your bank / eSewa / Khalti wallet for Cash on Delivery orders.
- Refunds are usually processed within 5–7 working days.

## Warranty claims
Products with manufacturer warranty (batteries, inverters, lights) are repaired or replaced as per the brand's warranty terms. Keep your invoice — it is your warranty proof.

> Need help with a return? [Contact us](/contact).`,
  },
  privacy: {
    title: "Privacy Policy",
    intro: "How {store} collects, uses and protects your personal information.",
    body: `## Information we collect
- **Account details:** name, phone number, email address
- **Order details:** delivery address, items bought, payment method
- **Usage information:** pages visited, device and browser type, approximate location for delivery estimates

## How we use your information
- To process, deliver and support your orders
- To contact you about your orders, returns and support requests
- To improve our website, products and service
- To send offers, only if you agree to receive them

## Sharing your information
We never sell your personal information. We only share what is needed with:
- Delivery partners, to deliver your order
- Payment providers, to process payments securely
- Authorities, when required by Nepal law

## How we protect your data
Your data is sent over secure (HTTPS) connections and stored on protected servers. Only authorised staff can access customer information. We do not store your card details.

## Cookies
We use cookies to keep you signed in, remember your cart and understand how the site is used. You can clear cookies in your browser settings at any time.

## Your rights
You can view and update your details in your account, or ask us to delete your account and personal data by contacting us.

## Contact
For privacy questions, email {email} or call {phone}.`,
  },
  terms: {
    title: "Terms & Conditions",
    intro: "The rules for using {store} and buying from us.",
    body: `## Agreement
By using this website or placing an order, you agree to these terms. Please read them carefully.

## Products and prices
- We try to show every product, photo and price accurately. Colours and finishes may look slightly different on screen.
- Prices are in Nepali Rupees and may change without notice. The price at the time of your order is the price you pay.
- If an item is listed at a wrong price by mistake, we may cancel the order and refund any payment.

## Orders
- An order is confirmed only when we accept it and confirm it with you.
- We may cancel orders for stock problems, pricing errors or suspected fraud.
- You can cancel an order before it is dispatched from **My Orders**.

## Payment
We accept Cash on Delivery and other payment methods shown at checkout. Online payments are processed securely by the payment provider.

## Delivery and returns
Delivery is covered by our [Shipping Policy](/shipping-policy) and returns by our [Return Policy](/return-policy).

## Warranty
Manufacturer warranties apply as stated by each brand. Warranty does not cover misuse, wrong installation, power fluctuation damage or physical damage.

## Your account
You are responsible for keeping your account and password safe and for all activity on your account.

## Limitation of liability
{store} is not responsible for indirect losses arising from the use of products bought from us, beyond the value of the product.

## Governing law
These terms are governed by the laws of Nepal.

## Contact
Questions about these terms? Email {email} or call {phone}.`,
  },
};
