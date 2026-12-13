# ADS Wholesaler — UI/UX Audit

Checked on 11 Dec 2026, desktop (1440px) and mobile (375px), signed out.

---

## Why the site looks "AI-made" (the big picture)

These patterns show up on almost every page. Fixing them gives the biggest change:

| # | Pattern | Why it hurts |
|---|---------|--------------|
| A | **Too many loud colours at once:** hot-pink bar, orange logo, blue menu, yellow button, pink timer, rainbow promo tiles | Reads like a discount flyer, not a business supplier. Professional sites use one main colour plus one accent. |
| B | **Two floating buttons ("Themes" and "Messages")** on every page | They cover content (labels, prices, copyright). Customers should never see a "Themes" switcher. |
| C | **The same content repeated:** categories shown 3 ways, the same 10 products in 4 sections | The page feels long and auto-generated. |
| D | **Placeholder look:** letter-circle "logos", clip-art banners, fake ratings (4.9 ★ 77) on demo products | Signals a template rather than a real company. |
| E | **No real company details:** no phone, email or address anywhere | B2B buyers need to trust who they're ordering from. |
| F | **Mixed fonts:** a serif headline on the sign-in page, heavy rounded fonts elsewhere | Inconsistent and unpolished. |
| G | **Leftovers from an old project:** "lightmart" email in admin, Diwali lamps on the 404 page | Looks copied and unfinished. |

---

## Screen by screen

### 1. Homepage, top
![](01-home-top.jpg)
- **Three stacked bars** (pink, white, blue) take about 90px before any content.
- Pink top bar + blue menu + orange logo + yellow button: four competing colours.
- **The hero is a clip-art ad** ("25% OFF", cartoon fruit). It doesn't say who ADS is or who it serves.
- **Fix:** one slim header in white with a single brand colour. Use a hero that states "Wholesale groceries for Texas restaurants & stores", gives delivery days and minimum order, and has one button: "Open a business account".

### 2. Categories shown twice
![](02-categories-twice.jpg)
- "All your essentials" tiles are followed immediately by "Shop by category" circles with the **same categories and same photos**.
- **Fix:** keep one. Remove the circle row on the homepage (it's still useful on the Categories page).

### 3. Deals of the day
![](03-deals-of-the-day.jpg)
- **Hot-pink countdown bar** ("Prices end tonight") is a consumer flash-sale pattern. It feels pushy for B2B, and prices are hidden anyway.
- "BEST SELLER" / "DEAL" badges are on almost every card, so they mean nothing.
- **Fix:** rename it "This week's specials", use a calm style with no countdown, and use badges sparingly.

### 4. Promo tiles
![](04-promo-tiles.jpg)
- Five bright colours side by side (blue, yellow, pink, navy).
- **"Daily Household" shows a glass of orange juice**: the image doesn't match.
- "Minimum 40% off every day" isn't believable.
- **Fix:** use 2–3 promo tiles in the brand palette, with photos that match the text and realistic claims.

### 5. Product cards (all product rows)
![](05-product-grid.jpg)
- The photo takes ~70% of the card, and the info is tiny.
- The same "Sign in to see price" button repeats 30+ times.
- No pack price per unit and no SKU.
- **Fix:** use a smaller image, show pack size and SKU clearly, and use one "Sign in to see prices" banner above the grid instead of on every card.

### 6. Brand strip
![](06-brands-strip.jpg)
- Plain text in grey boxes, cut off at both edges ("…Sol", "Lone Star Pantr…").
- **Fix:** use real logos in a neat row, or remove the strip.

### 7. Footer
![](07-footer.jpg)
- **No phone, email or address.**
- "Themes" and "Messages" cover the copyright line.
- **Fix:** add the full contact block, business hours, payment methods and a short "About ADS" line.

### 8. Shop page
![](08-shop-page.jpg)
- Big blue "All Products" banner with a cartoon basket adds no information.
- Filter sidebar is long, with lots of sort options listed as a menu.
- **Fix:** use a simple page title with a count, a sort dropdown at the top right, and compact filters.

### 9. Categories page
![](09-categories-page.jpg)
- Content squeezed into the middle third, with huge empty sides.
- **Back arrow and microphone icon are mobile-app patterns** on desktop.
- **Fix:** use a full-width grid with product counts per category.

### 10. Brands page
![](10-brands-page.jpg)
- **Letter circles (B, C, C, F, G…) instead of logos**: the most "template" looking page.
- **Fix:** use real brand logos; if there are none, show a product photo per brand.

### 11. Register page
![](11-register.jpg)
- Large empty white area above the blue panel. The two columns don't line up.
- Serif headline font doesn't match the rest of the site; the cartoon lettuce is random.
- **Fix:** align both columns at the top, use the site font, and drop the clip-art.

### 12. Contact page
![](12-contact.jpg)
- Text says "**Call or email** our account team" but **no phone or email is shown**.
- Small cards on the left with the right half empty.
- **Fix:** show phone, email, address and a map in a two-column layout.

### 13. Empty basket
![](13-empty-basket.jpg)
- Very plain. The button is in ALL CAPS, which doesn't match other buttons.
- **Fix:** add "Popular with businesses like yours" products underneath and use the same button style as elsewhere.

### 14. Sign-in page
![](14-sign-in.jpg)
- Same alignment and font issues as Register.
- **Fix:** same as #11.

### 15. 404 page
![](15-404-page.jpg)
- **Diwali lamps and a lightbulb**, with "brighten your home". This was copied from a lighting/festival store and has nothing to do with groceries.
- **Fix:** a simple branded 404 page with search and popular categories.

### 16. Admin login
![](16-admin-login.jpg)
- Email placeholder says **admin@lightmart.com** (the old project name).
- Blurry green background + blue button + orange logo: three unrelated colours.
- **Fix:** use a plain neutral background and the brand colour button, and fix the placeholder.

### 17. Mobile homepage
![](17-mobile-home.jpg)
- **Basket icon appears twice** (header and bottom bar).
- The "Themes" button covers the "Bakery" label, and the chat button covers "Snacks & Candy".
- Three header rows (pink bar, logo, search, category chips) push content down.
- **Fix:** remove the header basket on mobile, remove the floating Themes button, and tuck chat into the menu.

### 18. Mobile shop
![](18-mobile-shop.jpg)
- "Sign in to see price" wraps onto two lines on every card.
- The blue banner takes a quarter of the screen.
- The floating buttons cover product cards.
- **Fix:** use a shorter label ("Sign in for price"), remove the banner, and remove the floating buttons.

### 19. Mobile product page
![](19-mobile-product.jpg)
- The grey photo box is very tall, so the price and details sit below the fold.
- The floating Themes button covers the price box.
- **Fake rating (4.9 ★, 77 reviews)** on demo data.
- **Fix:** use a shorter image area, and hide ratings until there are real reviews.

---

## Suggested order of work

1. **Clean up the colour system:** one brand colour (e.g. deep navy or dark green) plus one accent, applied to the header, menu and buttons. *(Fixes A on every page.)*
2. **Remove the floating "Themes" button for customers**, and make chat less intrusive. *(B)*
3. **Simplify the header:** remove the pink bar and merge into one clean header.
4. **Shorten the homepage:** a clear hero, categories once, specials, best sellers, a "How ordering works" section, and trust signals. *(C)*
5. **Redesign product cards** for wholesale (pack size, SKU, compact). *(D)*
6. **Fill in real company details:** footer, contact page and store config. *(E — needs your info)*
7. **Fix the leftovers:** 404 page, admin placeholder, fonts on sign-in/register. *(F, G)*
8. **Brands page:** real logos. *(needs your logo files)*
