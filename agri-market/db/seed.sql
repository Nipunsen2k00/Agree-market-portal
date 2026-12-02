-- =====================================================================
-- Agri Market Portal - Sample Data
-- NOTE: Market prices below are SAMPLE / DEMO values generated for this
-- project. They are not official data.
-- Demo users all have the password:  password123
-- =====================================================================

INSERT INTO crops (name, category, unit) VALUES
    ('Carrot',        'Vegetable', 'kg'),
    ('Leeks',         'Vegetable', 'kg'),
    ('Beans',         'Vegetable', 'kg'),
    ('Cabbage',       'Vegetable', 'kg'),
    ('Tomato',        'Vegetable', 'kg'),
    ('Potato',        'Vegetable', 'kg'),
    ('Big Onion',     'Vegetable', 'kg'),
    ('Pumpkin',       'Vegetable', 'kg'),
    ('Brinjal',       'Vegetable', 'kg'),
    ('Green Chilli',  'Vegetable', 'kg'),
    ('Banana (Ambul)','Fruit',     'kg'),
    ('Samba Rice',    'Grain',     'kg'),
    ('Nadu Rice',     'Grain',     'kg');

-- Market prices: 30 days of history generated from base price x market factor x
-- a daily wave (sin) and a slow upward trend. Used by GetMarketPrice (latest +
-- weekly change) and GetPriceHistory (trend chart).
INSERT INTO market_prices (crop_id, market, min_price, max_price, avg_price, price_date)
SELECT c.id,
       m.market,
       ROUND((b.base * m.factor * f.k * 0.85)::numeric, 2),
       ROUND((b.base * m.factor * f.k * 1.15)::numeric, 2),
       ROUND((b.base * m.factor * f.k)::numeric, 2),
       CURRENT_DATE - d.days_ago
FROM (VALUES
        ('Carrot', 280), ('Leeks', 220), ('Beans', 360), ('Cabbage', 150),
        ('Tomato', 240), ('Potato', 290), ('Big Onion', 310), ('Pumpkin', 110),
        ('Brinjal', 200), ('Green Chilli', 520), ('Banana (Ambul)', 180),
        ('Samba Rice', 245), ('Nadu Rice', 215)
     ) AS b(name, base)
JOIN crops c ON c.name = b.name
CROSS JOIN (VALUES
        ('Dambulla',                 0.90),
        ('Colombo (Manning Market)', 1.10),
        ('Nuwara Eliya',             0.85),
        ('Keppetipola',              0.88),
        ('Meegoda',                  1.00)
     ) AS m(market, factor)
CROSS JOIN generate_series(0, 29) AS d(days_ago)
CROSS JOIN LATERAL (
        SELECT (1 - 0.003 * d.days_ago) * (1 + 0.06 * SIN(d.days_ago / 3.0 + c.id)) AS k
     ) AS f
ON CONFLICT (crop_id, market, price_date) DO NOTHING;

-- Demo users (password: password123)
INSERT INTO users (full_name, email, password_hash, role, phone, district) VALUES
    ('Sunil Perera',     'farmer@agri.lk',  '$2a$10$7J496x2kcBjykUEEkSWjcuJmxRIbt61ZmEocwgK3SwJccZR178/qe', 'farmer', '0771234567', 'Nuwara Eliya'),
    ('Kamala Wijesinghe','farmer2@agri.lk', '$2a$10$7J496x2kcBjykUEEkSWjcuJmxRIbt61ZmEocwgK3SwJccZR178/qe', 'farmer', '0712345678', 'Anuradhapura'),
    ('Fresh Mart Pvt Ltd','buyer@agri.lk',  '$2a$10$7J496x2kcBjykUEEkSWjcuJmxRIbt61ZmEocwgK3SwJccZR178/qe', 'buyer',  '0759876543', 'Colombo'),
    ('Market Admin',     'admin@agri.lk',   '$2a$10$7J496x2kcBjykUEEkSWjcuJmxRIbt61ZmEocwgK3SwJccZR178/qe', 'admin',  '0112345678', 'Colombo')
ON CONFLICT (email) DO NOTHING;

INSERT INTO listings (farmer_id, crop_id, title, description, quantity, unit, price_per_unit, district)
SELECT u.id, c.id, x.title, x.description, x.quantity, 'kg', x.price, x.district
FROM (VALUES
        ('farmer@agri.lk',  'Carrot',       'Fresh upcountry carrots',   'Harvested this week, grade A.',       500, 250, 'Nuwara Eliya'),
        ('farmer@agri.lk',  'Leeks',        'Organic leeks',             'No chemical fertilizer used.',        200, 210, 'Nuwara Eliya'),
        ('farmer@agri.lk',  'Potato',       'Nuwara Eliya potatoes',     'Large size, washed.',                 800, 300, 'Nuwara Eliya'),
        ('farmer2@agri.lk', 'Samba Rice',   'Samba rice - Maha season',  'Milled and packed in 25kg bags.',    1500, 240, 'Anuradhapura'),
        ('farmer2@agri.lk', 'Big Onion',    'Local big onions',          'Dried and ready for storage.',        600, 450, 'Anuradhapura'),
        ('farmer2@agri.lk', 'Green Chilli', 'Green chillies',            'Fresh pick, available for 2 weeks.', 120, 480, 'Anuradhapura')
     ) AS x(email, crop, title, description, quantity, price, district)
JOIN users u ON u.email = x.email
JOIN crops c ON c.name  = x.crop;

-- Sample order history (so dashboards, charts and reviews have data)
INSERT INTO orders (listing_id, buyer_id, quantity, unit_price, total_price, delivery_address, status, created_at, updated_at)
SELECT l.id, b.id, x.qty, l.price_per_unit, x.qty * l.price_per_unit, 'No. 12, Main Street, Colombo 07',
       x.status, NOW() - (x.days_ago || ' days')::interval, NOW() - (x.days_ago || ' days')::interval
FROM (VALUES
        ('Fresh upcountry carrots',  50, 'completed', 21),
        ('Nuwara Eliya potatoes',   100, 'completed', 14),
        ('Samba rice - Maha season', 200, 'completed', 10),
        ('Organic leeks',             30, 'completed',  6),
        ('Local big onions',          80, 'accepted',   3),
        ('Fresh upcountry carrots',   40, 'pending',    1)
     ) AS x(title, qty, status, days_ago)
JOIN listings l ON l.title = x.title
CROSS JOIN (SELECT id FROM users WHERE email = 'buyer@agri.lk') AS b;

INSERT INTO reviews (order_id, buyer_id, farmer_id, rating, comment, created_at)
SELECT o.id, o.buyer_id, l.farmer_id, x.rating, x.comment, o.updated_at + INTERVAL '1 day'
FROM (VALUES
        ('Fresh upcountry carrots',  5, 'Excellent quality, delivered on time.'),
        ('Nuwara Eliya potatoes',    4, 'Good potatoes, a few were small.'),
        ('Samba rice - Maha season', 5, 'Well packed and clean rice.')
     ) AS x(title, rating, comment)
JOIN listings l ON l.title = x.title
JOIN orders o   ON o.listing_id = l.id AND o.status = 'completed';
