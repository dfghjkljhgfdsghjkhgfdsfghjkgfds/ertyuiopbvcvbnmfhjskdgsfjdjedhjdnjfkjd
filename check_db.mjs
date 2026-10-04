import { createClient } from '@libsql/client';
const client = createClient({ url: 'file:./dev.db' });

const cats = await client.execute('SELECT * FROM categories LIMIT 5');
console.log('CATEGORY COLUMNS:', Object.keys(cats.rows[0] || {}));
console.log('CATEGORIES:', JSON.stringify(cats.rows, null, 2));

const tables = await client.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
console.log('ALL TABLES:', tables.rows.map(r => r.name));

const heroBanners = await client.execute('SELECT * FROM hero_banners LIMIT 3');
console.log('HERO BANNERS COLUMNS:', Object.keys(heroBanners.rows[0] || {}));
console.log('HERO BANNERS:', JSON.stringify(heroBanners.rows, null, 2));

const brands = await client.execute('SELECT * FROM brands LIMIT 5');
console.log('BRANDS COLUMNS:', Object.keys(brands.rows[0] || {}));
console.log('BRANDS:', JSON.stringify(brands.rows, null, 2));
