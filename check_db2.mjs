import { createClient } from '@libsql/client';
const client = createClient({ url: 'file:./dev.db' });

// Check store settings
const settings = await client.execute('SELECT key, value FROM store_settings LIMIT 10');
console.log('STORE SETTINGS (sample):', JSON.stringify(settings.rows, null, 2));

// Check featured sections 
const sections = await client.execute('SELECT * FROM featured_sections LIMIT 3');
console.log('FEATURED SECTIONS COLS:', Object.keys(sections.rows[0] || {}));
console.log('FEATURED SECTIONS:', JSON.stringify(sections.rows, null, 2));

// Check admin product created with category_id
const newProd = await client.execute("SELECT id, name, category_id, brand_id, is_published FROM products WHERE id = 'smart-street-light'");
console.log('NEW PRODUCT:', JSON.stringify(newProd.rows, null, 2));

// Check if street-lights category exists
const streetCat = await client.execute("SELECT * FROM categories WHERE id = 'cat_street-lights' OR slug = 'street-lights'");
console.log('STREET-LIGHTS CATEGORY:', JSON.stringify(streetCat.rows, null, 2));

// Check product images for new product
const imgs = await client.execute("SELECT * FROM product_images WHERE product_id = 'smart-street-light'");
console.log('SMART STREET LIGHT IMAGES:', JSON.stringify(imgs.rows, null, 2));
