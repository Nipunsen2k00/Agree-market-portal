-- =====================================================================
-- Agri Market Portal - Database Schema (PostgreSQL / Supabase)
-- WARNING: re-running this file DROPS all tables and data.
-- =====================================================================

DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS listings CASCADE;
DROP TABLE IF EXISTS market_prices CASCADE;
DROP TABLE IF EXISTS crops CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Farmers, buyers and platform admins (admins cannot self-register)
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(10)  NOT NULL CHECK (role IN ('farmer', 'buyer', 'admin')),
    phone         VARCHAR(15),
    district      VARCHAR(50),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Master list of crops (shared by REST API and SOAP service)
CREATE TABLE crops (
    id       SERIAL PRIMARY KEY,
    name     VARCHAR(60) NOT NULL UNIQUE,
    category VARCHAR(30) NOT NULL,
    unit     VARCHAR(10) NOT NULL DEFAULT 'kg'
);

-- Wholesale market prices (data source of the SOAP Market Price Service)
CREATE TABLE market_prices (
    id         SERIAL PRIMARY KEY,
    crop_id    INT          NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
    market     VARCHAR(60)  NOT NULL,
    min_price  NUMERIC(10,2) NOT NULL CHECK (min_price >= 0),
    max_price  NUMERIC(10,2) NOT NULL CHECK (max_price >= min_price),
    avg_price  NUMERIC(10,2) NOT NULL,
    price_date DATE         NOT NULL DEFAULT CURRENT_DATE,
    UNIQUE (crop_id, market, price_date)
);

-- Produce listed for sale by farmers
CREATE TABLE listings (
    id             SERIAL PRIMARY KEY,
    farmer_id      INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    crop_id        INT           NOT NULL REFERENCES crops(id),
    title          VARCHAR(100)  NOT NULL,
    description    VARCHAR(500),
    quantity       NUMERIC(10,2) NOT NULL CHECK (quantity >= 0),
    unit           VARCHAR(10)   NOT NULL DEFAULT 'kg',
    price_per_unit NUMERIC(10,2) NOT NULL CHECK (price_per_unit > 0),
    district       VARCHAR(50)   NOT NULL,
    status         VARCHAR(12)   NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold_out')),
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Orders placed by buyers
CREATE TABLE orders (
    id               SERIAL PRIMARY KEY,
    listing_id       INT           NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    buyer_id         INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quantity         NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
    unit_price       NUMERIC(10,2) NOT NULL,
    total_price      NUMERIC(12,2) NOT NULL,
    delivery_address VARCHAR(255)  NOT NULL,
    status           VARCHAR(12)   NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled')),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Buyer reviews of a farmer, one per completed order
CREATE TABLE reviews (
    id         SERIAL PRIMARY KEY,
    order_id   INT          NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    buyer_id   INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farmer_id  INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating     SMALLINT     NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    VARCHAR(500),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- In-app notifications (also pushed live with Server-Sent Events)
CREATE TABLE notifications (
    id         SERIAL PRIMARY KEY,
    user_id    INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(30)  NOT NULL,
    title      VARCHAR(120) NOT NULL,
    message    VARCHAR(500) NOT NULL,
    link       VARCHAR(200),
    is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_farmer    ON reviews(farmer_id);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_listings_crop     ON listings(crop_id);
CREATE INDEX idx_listings_farmer   ON listings(farmer_id);
CREATE INDEX idx_orders_buyer      ON orders(buyer_id);
CREATE INDEX idx_orders_listing    ON orders(listing_id);
CREATE INDEX idx_prices_crop_date  ON market_prices(crop_id, price_date DESC);

-- Supabase exposes the "public" schema through its auto-generated REST API.
-- We don't use that API, so enable RLS with no policies to block it.
-- Our Node services connect as the table owner, which RLS does not restrict.
ALTER TABLE users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE crops         ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders        ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews       ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
