import postgres from 'postgres';

const sql = postgres('postgresql://postgres:gNgHhm5a1d7yuzrI@db.uyeaiqcceituhzapprii.supabase.co:5432/postgres');

try {
  // Count all products
  const count = await sql`SELECT COUNT(*) as count FROM products`;
  console.log('Total products:', count[0].count);

  // Check categories table has slug column
  const catCols = await sql`SELECT column_name FROM information_schema.columns WHERE table_name = 'categories' AND table_schema = 'public' ORDER BY ordinal_position`;
  console.log('Categories columns:', catCols.map(r => r.column_name).join(', '));

  // Check return_policies table exists
  const rpCheck = await sql`SELECT COUNT(*) as count FROM return_policies`.catch(e => [{count: 'ERROR: ' + e.message}]);
  console.log('Return policies:', rpCheck[0].count);

  // Check product_images table
  const piCheck = await sql`SELECT COUNT(*) as count FROM product_images`.catch(e => [{count: 'ERROR: ' + e.message}]);
  console.log('Product images:', piCheck[0].count);

  // Check product_attributes table
  const paCheck = await sql`SELECT COUNT(*) as count FROM product_attributes`.catch(e => [{count: 'ERROR: ' + e.message}]);
  console.log('Product attributes:', paCheck[0].count);

  // Check product_variants table
  const pvCheck = await sql`SELECT COUNT(*) as count FROM product_variants`.catch(e => [{count: 'ERROR: ' + e.message}]);
  console.log('Product variants:', pvCheck[0].count);

  // Try assemble products manually - query categories with slug
  const catRows = await sql`SELECT id, slug, return_policy_id FROM categories`.catch(e => { console.log('Category query error:', e.message); return []; });
  console.log('Categories:', catRows.map(c => c.slug));

} catch(e) {
  console.error('DB Error:', e.message);
} finally {
  await sql.end();
}
