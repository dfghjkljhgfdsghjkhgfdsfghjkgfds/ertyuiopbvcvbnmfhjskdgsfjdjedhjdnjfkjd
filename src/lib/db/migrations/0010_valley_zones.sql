-- Split delivery into "Kathmandu Valley" and "Outside Kathmandu Valley".
-- Both start with the same charge / days the single "Nepal Delivery" zone had,
-- so nothing changes for customers until the admin edits them.

INSERT INTO delivery_zones (id, name, code, description, priority, is_active, is_fallback,
                            min_days, max_days, standard_charge, free_shipping_above, sort_order)
SELECT 'kathmandu-valley', 'Kathmandu Valley', 'KTM_VALLEY',
       'Kathmandu, Lalitpur and Bhaktapur', 10, true, false,
       min_days, max_days, standard_charge, free_shipping_above, 0
FROM delivery_zones WHERE id = 'nepal-default'
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_zone_locations (id, zone_id, district_id)
VALUES ('zl_ktm_valley_kathmandu', 'kathmandu-valley', 'kathmandu'),
       ('zl_ktm_valley_lalitpur', 'kathmandu-valley', 'lalitpur'),
       ('zl_ktm_valley_bhaktapur', 'kathmandu-valley', 'bhaktapur')
ON CONFLICT (id) DO NOTHING;

-- The old zone becomes the fallback for everywhere outside the valley
UPDATE delivery_zones
SET name = 'Outside Kathmandu Valley', description = 'Everywhere else in Nepal', sort_order = 1,
    updated_at = now()
WHERE id = 'nepal-default';
DELETE FROM delivery_zone_locations WHERE zone_id = 'nepal-default';

-- Products with custom per-zone settings keep them in the new valley zone too
INSERT INTO product_zone_rules (id, product_id, zone_id, is_available, min_days, max_days, charge)
SELECT 'pzr_' || product_id || '_ktm_valley', product_id, 'kathmandu-valley',
       is_available, min_days, max_days, charge
FROM product_zone_rules r
WHERE zone_id = 'nepal-default'
  AND NOT EXISTS (
    SELECT 1 FROM product_zone_rules x
    WHERE x.product_id = r.product_id AND x.zone_id = 'kathmandu-valley'
  );
