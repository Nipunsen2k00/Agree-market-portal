-- =====================================================================
-- Migration 002 - v2 features (admin role, reviews, notifications,
-- 30-day market price history, admin account).
-- SAFE TO RE-RUN: only adds things, never drops data.
-- Run with:  npm run db:migrate
-- =====================================================================

-- 1. Allow the 'admin' role
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('farmer', 'buyer', 'admin'));

-- 2. Reviews
CREATE TABLE IF NOT EXISTS reviews (
    id         SERIAL PRIMARY KEY,
    order_id   INT          NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    buyer_id   INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farmer_id  INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating     SMALLINT     NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    VARCHAR(500),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id         SERIAL PRIMARY KEY,
    user_id    INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(30)  NOT NULL,
    title      VARCHAR(120) NOT NULL,
    message    VARCHAR(500) NOT NULL,
    link       VARCHAR(200),
    is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_farmer     ON reviews(farmer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

ALTER TABLE reviews       ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- 4. 30 days of market price history (existing rows are kept)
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

-- 5. Admin account (password: password123)
INSERT INTO users (full_name, email, password_hash, role, phone, district) VALUES
    ('Market Admin', 'admin@agri.lk', '$2a$10$7J496x2kcBjykUEEkSWjcuJmxRIbt61ZmEocwgK3SwJccZR178/qe', 'admin', '0112345678', 'Colombo')
ON CONFLICT (email) DO NOTHING;
