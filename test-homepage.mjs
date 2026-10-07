// Quick test: directly check if DB queries work
import postgres from 'postgres';

const sql = postgres({
  host: 'aws-0-ap-northeast-1.pooler.supabase.com',
  port: 5432,
  database: 'postgres',
  username: 'postgres.hdmakhraoxjnqwphgpsi',
  password: 'LightMart2026',
  prepare: false,
  ssl: 'require',
  connect_timeout: 15,
});

try {
  console.log('Testing all queries the homepage needs...\n');

  const [cats] = await sql`SELECT count(*) as c FROM categories WHERE deleted_at IS NULL AND is_active = true`;
  console.log(`categories (active):     ${cats.c}`);

  const [brands] = await sql`SELECT count(*) as c FROM brands WHERE deleted_at IS NULL AND is_active = true AND featured = true`;
  console.log(`brands (featured):       ${brands.c}`);

  const [products] = await sql`SELECT count(*) as c FROM products WHERE deleted_at IS NULL AND is_published = true`;
  console.log(`products (published):    ${products.c}`);

  const [banners] = await sql`SELECT count(*) as c FROM hero_banners WHERE deleted_at IS NULL AND is_active = true`;
  console.log(`hero_banners (active):   ${banners.c}`);

  const [promo] = await sql`SELECT count(*) as c FROM promo_banners WHERE deleted_at IS NULL AND is_active = true`;
  console.log(`promo_banners (active):  ${promo.c}`);

  const [sections] = await sql`SELECT count(*) as c FROM featured_sections WHERE deleted_at IS NULL AND is_active = true`;
  console.log(`featured_sections:       ${sections.c}`);

  // Show sample product
  const sampleProducts = await sql`SELECT id, name, price, category_id, is_published FROM products LIMIT 3`;
  console.log('\nSample products:');
  sampleProducts.forEach(p => console.log(`  - ${p.name} (cat: ${p.category_id}, published: ${p.is_published})`));

  // Show sample banner
  const sampleBanners = await sql`SELECT id, heading, image_url FROM hero_banners ORDER BY sort_order LIMIT 2`;
  console.log('\nSample banners:');
  sampleBanners.forEach(b => console.log(`  - ${b.heading} → ${b.image_url}`));

  await sql.end();
  console.log('\n✓ All DB queries OK');
} catch(e) {
  console.error('✗ DB Error:', e.message);
  await sql.end().catch(()=>{});
  process.exit(1);
}
