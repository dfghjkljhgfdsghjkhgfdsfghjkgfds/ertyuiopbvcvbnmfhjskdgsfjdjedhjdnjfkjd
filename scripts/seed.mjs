import { createClient } from "@libsql/client";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");

// Load .env manually
try {
  const envContent = readFileSync(join(projectRoot, ".env"), "utf-8");
  for (const line of envContent.split("\n")) {
    const [key, ...vals] = line.split("=");
    if (key && vals.length) process.env[key.trim()] = vals.join("=").trim();
  }
} catch {}

const url = process.env.DATABASE_URL ?? "file:./dev.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;
const client = createClient({ url, ...(authToken ? { authToken } : {}) });

function nowIso() { return new Date().toISOString(); }
function genId(prefix) { return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; }

async function run(sql, args = []) { return client.execute({ sql, args }); }

const categories = [
  { slug: "ceiling-lights", label: "Ceiling Lights", icon: "lamp-ceiling", navOrder: 1, highlight: false, subs: [
    ["flush-mount","Flush Mount Lights"],["semi-flush","Semi-Flush Lights"],["recessed-lights","Recessed Lights"],
    ["ceiling-panels","Ceiling Panel Lights"],["oyster-lights","Oyster Lights"]]},
  { slug: "pendant-lights", label: "Pendant Lights", icon: "lamp-desk", navOrder: 2, highlight: false, subs: [
    ["single-pendant","Single Pendant"],["cluster-pendant","Cluster Pendant"],["linear-pendant","Linear Pendant"],
    ["mini-pendant","Mini Pendant"],["industrial-pendant","Industrial Style"]]},
  { slug: "wall-lights", label: "Wall Lights", icon: "lamp-wall-up", navOrder: 3, highlight: false, subs: [
    ["wall-sconces","Wall Sconces"],["picture-lights","Picture Lights"],["wall-lanterns","Wall Lanterns"],
    ["bedside-wall","Bedside Wall Lights"],["bathroom-wall","Bathroom Lights"]]},
  { slug: "table-lamps", label: "Table Lamps", icon: "lamp-desk", navOrder: 4, highlight: false, subs: [
    ["bedside-lamps","Bedside Lamps"],["desk-lamps","Desk Lamps"],["study-lamps","Study Lamps"],
    ["touch-lamps","Touch Lamps"],["usb-desk-lamps","USB Desk Lamps"]]},
  { slug: "floor-lamps", label: "Floor Lamps", icon: "lamp-floor", navOrder: 5, highlight: false, subs: [
    ["arc-floor-lamps","Arc Floor Lamps"],["torchiere-lamps","Torchiere Lamps"],["tripod-floor-lamps","Tripod Floor Lamps"],
    ["reading-floor-lamps","Reading Floor Lamps"],["tree-floor-lamps","Tree Floor Lamps"]]},
  { slug: "chandeliers", label: "Chandeliers", icon: "sparkles", navOrder: 6, highlight: false, subs: [
    ["crystal-chandeliers","Crystal Chandeliers"],["modern-chandeliers","Modern Chandeliers"],["rustic-chandeliers","Rustic Chandeliers"],
    ["mini-chandeliers","Mini Chandeliers"],["drum-chandeliers","Drum Chandeliers"]]},
  { slug: "led-lights", label: "LED Lights", icon: "lightbulb", navOrder: 7, highlight: false, subs: [
    ["led-bulbs","LED Bulbs"],["led-tubes","LED Tube Lights"],["led-strips","LED Strip Lights"],
    ["led-downlights","LED Downlights"],["led-panel-lights","LED Panel Lights"],["led-battens","LED Battens"]]},
  { slug: "smart-lights", label: "Smart Lights", icon: "wifi", navOrder: 8, highlight: false, subs: [
    ["smart-bulbs","Smart Bulbs"],["smart-strips","Smart Strip Lights"],["smart-switches","Smart Switches"],
    ["smart-dimmers","Smart Dimmers"],["smart-controllers","Smart Controllers"]]},
  { slug: "outdoor-lights", label: "Outdoor Lights", icon: "flashlight", navOrder: 9, highlight: false, subs: [
    ["outdoor-wall-lights","Outdoor Wall Lights"],["outdoor-post-lights","Post & Bollard Lights"],
    ["flood-lights","Flood Lights"],["security-lights","Security Lights"],["motion-sensor-lights","Motion Sensor Lights"]]},
  { slug: "decorative-lights", label: "Decorative Lights", icon: "party-popper", navOrder: 10, highlight: false, subs: [
    ["fairy-lights","Fairy Lights"],["string-lights","String Lights"],["neon-signs","Neon Signs"],
    ["festoon-lights","Festoon Lights"],["candle-holders","Candle Holders"]]},
  { slug: "downlights", label: "Downlights", icon: "lamp-ceiling", navOrder: 11, highlight: false, subs: [
    ["fixed-downlights","Fixed Downlights"],["adjustable-downlights","Adjustable Downlights"],
    ["fire-rated-downlights","Fire Rated Downlights"],["ip65-downlights","IP65 Downlights"]]},
  { slug: "panel-lights", label: "Panel Lights", icon: "lamp-ceiling", navOrder: 12, highlight: false, subs: [
    ["square-panels","Square Panel Lights"],["round-panels","Round Panel Lights"],
    ["slim-panels","Slim Panel Lights"],["surface-panels","Surface Mount Panels"]]},
  { slug: "track-lights", label: "Track Lights", icon: "lightbulb", navOrder: 13, highlight: false, subs: [
    ["single-circuit-track","Single Circuit Track"],["track-spotlights","Track Spotlights"],
    ["track-pendants","Track Pendants"],["flexible-track","Flexible Track"]]},
  { slug: "street-lights", label: "Street Lights", icon: "sun", navOrder: 14, highlight: false, subs: [
    ["solar-street-lights","Solar Street Lights"],["led-street-lights","LED Street Lights"],
    ["high-mast-lights","High Mast Lights"],["area-lights","Area Lights"]]},
  { slug: "garden-lights", label: "Garden Lights", icon: "sun", navOrder: 15, highlight: false, subs: [
    ["garden-spike-lights","Spike / Path Lights"],["solar-garden-lights","Solar Garden Lights"],
    ["garden-bollards","Garden Bollards"],["underwater-lights","Underwater Lights"],["lawn-lights","Lawn Lights"]]},
  { slug: "bulbs", label: "Bulbs", icon: "lightbulb", navOrder: 16, highlight: false, subs: [
    ["e27-bulbs","E27 Bulbs"],["e14-bulbs","E14 Bulbs"],["b22-bulbs","B22 Bulbs"],
    ["gu10-bulbs","GU10 Bulbs"],["halogen-bulbs","Halogen Bulbs"],["cfl-bulbs","CFL Bulbs"],["globe-bulbs","Globe / Decorative"]]},
  { slug: "fans", label: "Fans", icon: "fan", navOrder: 17, highlight: false, subs: [
    ["ceiling-fans","Ceiling Fans"],["ceiling-fans-light","Ceiling Fans + Light"],["table-fans","Table Fans"],
    ["wall-fans","Wall Fans"],["exhaust-fans","Exhaust Fans"],["pedestal-fans","Pedestal Fans"],["tower-fans","Tower Fans"]]},
  { slug: "electrical-accessories", label: "Electrical Accessories", icon: "plug", navOrder: 18, highlight: false, subs: [
    ["switches","Switches"],["sockets-outlets","Sockets & Outlets"],["extension-boards","Extension Boards"],
    ["wire-connectors","Wire Connectors"],["cable-management","Cable Management"],
    ["conduit-fittings","Conduit & Fittings"],["mcb-db","MCBs & DB Boxes"],["electrical-tape","Electrical Tape"]]},
  { slug: "clearance", label: "Clearance Sale", icon: "tag", navOrder: 99, highlight: true, subs: [] },
];

const brands = [
  ["philips","Philips","/brands/Philips.jpg","Lighting Innovation","/shop?brand=philips",1],
  ["havells","Havells","/brands/havells.svg","Wires & Electrical","/shop?brand=havells",1],
  ["bajaj","Bajaj","/brands/bajaj.avif","LED & Fans","/shop?brand=bajaj",1],
  ["crompton","Crompton","/brands/crompton.webp","Fans & Pumps","/shop?brand=crompton",1],
  ["syska","Syska","/brands/syska.svg","Smart LED Lighting","/shop?brand=syska",1],
  ["halonix","Halonix","/brands/halonix.png","LED Bulbs & Battens","/shop?brand=halonix",1],
  ["orient","Orient Electric","/brands/orient_electric.png","Fans & Appliances","/shop?brand=orient",1],
  ["legrand","Legrand","/brands/Legrand-logo.jpg","Switches & Sockets","/shop?brand=legrand",1],
  ["schneider","Schneider Electric","/brands/schneider_electric.jfif","Energy Management","/shop?brand=schneider",1],
  ["smarten","Smarten","/brands/smarten.svg","Solar & Inverters","/shop?brand=smarten",1],
  ["brilliant","Brilliant","/brands/Brilliant.svg","Smart Home Lighting","/shop?brand=brilliant",1],
  ["janaki","Janaki Cable","/brands/janakicable.png","Wires & Cables","/shop?brand=janaki",1],
  ["kangaro","Kangaro","/brands/Kangaro.png","Office & Electrical","/shop?brand=kangaro",1],
];

const products = [
  { id:"smarten-battery", name:"Smarten Battery", short:"High-performance rechargeable battery for smart devices.", long:"Premium quality rechargeable battery with long-lasting power. Compatible with various smart home devices and lighting systems. Fast charging capability with built-in safety features. Reliable performance for continuous operation.", brandId:"smarten", sku:"LM-BATT-SMARTEN", catSlug:"electrical-accessories", subSlug:null, tags:["battery","rechargeable","smarten"], price:850, compare:1200, stock:150, rating:5, rcount:42, sold:280, badge:"Hot", tone:"hot", pub:1, feat:1, img:"https://static-01.daraz.com.np/p/0b61aa3b806511a7dcac64356b82aaca.jpg" },
  { id:"wall-lamp", name:"Modern Wall Lamp", short:"Elegant wall-mounted lamp for indoor lighting.", long:"Contemporary design wall lamp perfect for hallways, bedrooms, and living spaces. Energy-efficient LED compatible with adjustable brightness. Easy installation with mounting hardware included.", brandId:"havells", sku:"LM-WALL-LAMP-01", catSlug:"wall-lights", subSlug:null, tags:["wall-lamp","indoor","modern"], price:1850, compare:2400, stock:95, rating:5, rcount:67, sold:340, badge:"Sale", tone:"sale", pub:1, feat:1, img:"https://static.vecteezy.com/system/resources/previews/048/743/381/non_2x/wall-lamp-isolated-on-a-transparent-background-png.png" },
  { id:"gate-light", name:"Outdoor Gate Light", short:"Weatherproof gate light for outdoor security and decoration.", long:"Heavy-duty outdoor gate light with IP65 waterproof rating. Perfect for main gates, driveways, and garden pathways. Durable aluminum construction with rust-resistant coating.", brandId:"philips", sku:"LM-GATE-LIGHT-01", catSlug:"outdoor-lights", subSlug:null, tags:["gate-light","outdoor","waterproof"], price:2450, compare:3100, stock:72, rating:4, rcount:53, sold:215, badge:"New", tone:"new", pub:1, feat:1, img:"https://img.drz.lazcdn.com/static/np/p/98fe39a7afc5c711bbd37f9289d9ef84.jpg_960x960q80.jpg_.webp" },
  { id:"wall-light-modern", name:"Modern Wall Light", short:"Stylish wall-mounted light fixture for contemporary interiors.", long:"Premium quality wall light with elegant design suitable for living rooms and bedrooms. Energy-efficient LED technology with warm ambient lighting.", brandId:"havells", sku:"LM-WALL-LIGHT-02", catSlug:"wall-lights", subSlug:null, tags:["wall-light","modern","decorative"], price:1650, compare:2200, stock:88, rating:4, rcount:45, sold:198, badge:"Sale", tone:"sale", pub:1, feat:1, img:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSSgd36-NsJpd8uFAG9Qa87i854dyIG5QlmNpOw0gh1_g&s=10" },
  { id:"flood-light-brilliant", name:"Brilliant Flood Light", short:"High-power LED flood light for outdoor illumination.", long:"Professional-grade Brilliant brand flood light with wide-angle beam. IP66 waterproof rating perfect for gardens, parking areas, and building facades.", brandId:"brilliant", sku:"LM-FLOOD-BRILLIANT", catSlug:"outdoor-lights", subSlug:null, tags:["flood-light","outdoor","brilliant"], price:3850, compare:4500, stock:45, rating:5, rcount:78, sold:412, badge:"Hot", tone:"hot", pub:1, feat:1, img:"https://static-01.daraz.com.np/p/0b175ed5197f6ed6d7fb818edcbd6fdf.jpg" },
  { id:"crystal-jhumar-chandelier", name:"Crystal Jhumar Chandelier", short:"Elegant crystal chandelier with golden metal frame for luxury interiors.", long:"Stunning crystal jhumar chandelier featuring premium K9 crystals and golden metal accents. Perfect centerpiece for drawing rooms, dining areas, and entrance halls.", brandId:"orient", sku:"LM-JHUMAR-CRYSTAL-GOLD", catSlug:"ceiling-lights", subSlug:null, tags:["jhumar","chandelier","crystal","luxury"], price:8950, compare:11500, stock:22, rating:5, rcount:34, sold:156, badge:"New", tone:"new", pub:1, feat:1, img:"https://png.pngtree.com/png-vector/20250929/ourmid/pngtree-elegant-small-ceiling-jhumar-light-crystal-hanging-chandelier-with-golden-metal-png-image_17622307.webp" },
  { id:"hanging-pendant-light", name:"Decorative Hanging Light", short:"Modern hanging pendant light for kitchen and dining areas.", long:"Contemporary hanging light with sleek design and adjustable cable length. Perfect for kitchen islands, dining tables, and breakfast bars.", brandId:"philips", sku:"LM-HANG-PENDANT-01", catSlug:"pendant-lights", subSlug:"single-pendant", tags:["hanging-light","pendant","modern"], price:2750, compare:3400, stock:64, rating:4, rcount:56, sold:287, badge:"Sale", tone:"sale", pub:1, feat:1, img:"https://freepngimg.com/save/50909-hanging-light-free-transparent-image-hq/1000x1000" },
  { id:"smarten-battery-150ah", name:"Smarten Saver Battery 150Ah", short:"High-capacity 150Ah inverter battery for long backup hours.", long:"Smarten Saver series 150Ah tubular inverter battery with advanced technology. Designed for extended power backup with low maintenance requirements.", brandId:"smarten", sku:"LM-BATT-SMARTEN-150AH", catSlug:"electrical-accessories", subSlug:null, tags:["battery","inverter-battery","150ah"], price:12500, compare:15000, stock:38, rating:5, rcount:62, sold:245, badge:"Hot", tone:"hot", pub:1, feat:1, img:"https://5.imimg.com/data5/SELLER/Default/2021/12/GD/CA/CE/26534021/smarten-saver-170-ah.jpeg" },
  { id:"smarten-inverter-bravo-2500va", name:"Smarten Bravo Inverter 2.5KVA", short:"Smarten Bravo 2.5KVA pure sine wave inverter with advanced features.", long:"Smarten Bravo series 2.5KVA pure sine wave inverter with intelligent battery management. Features LCD display showing battery status, load, and backup time.", brandId:"smarten", sku:"LM-INV-SMARTEN-BRAVO-2.5KVA", catSlug:"electrical-accessories", subSlug:null, tags:["inverter","smarten","bravo","2.5kva"], price:18750, compare:22000, stock:28, rating:5, rcount:47, sold:189, badge:"New", tone:"new", pub:1, feat:1, img:"https://www.smartenpowersystems.com/wp-content/uploads/2021/12/BRAVO-2.5KVA.jpg" },
];

async function main() {
  console.log("LightMart Database Seed");
  console.log("DB:", url);
  const now = nowIso();
  const catSlugToId = {};

  // Categories
  for (const cat of categories) {
    const id = "cat_" + cat.slug;
    catSlugToId[cat.slug] = id;
    await run(
      "INSERT OR IGNORE INTO categories (id,slug,label,icon,highlight,nav_order,is_active,created_at,updated_at) VALUES (?,?,?,?,?,?,1,?,?)",
      [id, cat.slug, cat.label, cat.icon, cat.highlight ? 1 : 0, cat.navOrder, now, now]
    );
    for (let i = 0; i < cat.subs.length; i++) {
      const [subSlug, subLabel] = cat.subs[i];
      const subId = "sub_" + cat.slug + "_" + subSlug;
      await run(
        "INSERT OR IGNORE INTO subcategories (id,parent_id,slug,label,nav_order,is_active,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)",
        [subId, id, subSlug, subLabel, i + 1, now, now]
      );
    }
  }
  console.log("Seeded", categories.length, "categories");

  // Brands
  for (const [id, name, logo, tagline, shopUrl, featured] of brands) {
    await run(
      "INSERT OR IGNORE INTO brands (id,name,logo_url,tagline,shop_url,featured,is_active,created_at,updated_at) VALUES (?,?,?,?,?,?,1,?,?)",
      [id, name, logo, tagline, shopUrl, featured, now, now]
    );
  }
  console.log("Seeded", brands.length, "brands");

  // Products
  let pCount = 0;
  for (const p of products) {
    const catId = catSlugToId[p.catSlug];
    if (!catId) { console.warn("Unknown category:", p.catSlug); continue; }
    let subId = null;
    if (p.subSlug) subId = "sub_" + p.catSlug + "_" + p.subSlug;
    const disc = p.compare && p.compare > p.price ? Math.round((p.compare - p.price) / p.compare * 100) : null;
    await run(
      "INSERT OR IGNORE INTO products (id,name,short_description,long_description,brand_id,sku,category_id,subcategory_id,price,compare_at_price,discount_percent,stock_qty,track_inventory,rating,ratings_count,sold_count,badge_label,badge_tone,is_published,is_featured,weight_kg,free_shipping,tags,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,0,?,?,?)",
      [p.id,p.name,p.short,p.long,p.brandId,p.sku,catId,subId,p.price,p.compare??null,disc,p.stock,p.rating,p.rcount,p.sold,p.badge??null,p.tone??null,p.pub,p.feat,null,JSON.stringify(p.tags),now,now]
    );
    if (p.img) {
      const imgId = genId("img");
      await run(
        "INSERT OR IGNORE INTO product_images (id,product_id,url,alt,is_primary,sort_order,created_at) VALUES (?,?,?,?,1,0,?)",
        [imgId, p.id, p.img, p.name, now]
      );
    }
    pCount++;
  }
  console.log("Seeded", pCount, "products");
  console.log("DONE!");
}

main().catch(e => { console.error(e); process.exit(1); });

