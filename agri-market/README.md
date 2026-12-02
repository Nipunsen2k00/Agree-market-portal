# 🌾 Agri Market Portal

**IS 7108 – Web Service Technology · Group Project**

An online marketplace where Sri Lankan farmers list their harvest and buyers order directly.
Prices are checked against wholesale market prices from a **SOAP web service**, farmers get
weather-based advice from an **external REST API**, and the services find each other through a
**service registry**.

## Web service technologies used

| Technology | Where | What it shows |
|---|---|---|
| **RESTful web service** | `rest-api/` (Express) | Resources, HTTP methods (GET, POST, PUT, PATCH, DELETE), status codes, JWT auth, pagination, HATEOAS `_links` |
| **JSON + XML (content negotiation)** | `rest-api/src/middleware/contentNegotiation.js` | The same resource as JSON or XML, chosen by the `Accept` header (or `?format=xml`) |
| **OpenAPI 3 + Swagger UI** | `rest-api/src/docs/openapi.js` → `/api/docs` | Machine-readable contract for the REST API (the REST version of a WSDL) |
| **SOAP web service** | `soap-service/` (node-soap) | SOAP 1.1 envelopes, XML, document/literal, SOAP Faults, 6 operations |
| **WSDL** | `soap-service/src/wsdl/MarketPriceService.wsdl` | types, messages, portType, binding, service |
| **WS-Security** | `UpdateMarketPrice` operation | UsernameToken in the SOAP `<Header>`; missing or wrong credentials give a SOAP Fault |
| **SOAP client / integration** | `rest-api/src/services/marketPriceSoapClient.js` | REST API reads the WSDL, calls SOAP operations, converts XML → JSON, maps faults to HTTP codes |
| **Service discovery (registry)** | `rest-api/src/services/serviceRegistry.js`, `soap-service/src/registryClient.js` | SOAP service registers itself + heartbeats; REST API discovers the WSDL address at runtime |
| **Service composition** | `GET /api/listings/:id/insights` | One REST call → 2 SOAP calls + Open-Meteo + DB in parallel, merged into one response |
| **Server-Sent Events (push)** | `rest-api/src/services/notificationService.js` | Live notifications pushed to the browser over a `text/event-stream` |
| **External REST API** | `rest-api/src/services/weatherService.js` | Consuming a third-party JSON API (Open-Meteo, 7-day forecast) |
| **REST client** | `frontend/src/api/client.js` (axios) | Browser sends requests, handles JSON responses and errors |

## Architecture

```
                         ┌──────────────── Service Registry (/api/registry) ◄──── register + heartbeat ───┐
                         │                        ▲ discover WSDL                                          │
 ┌──────────────┐ REST/JSON/XML  ┌────────────────┴─┐   SOAP / XML + WS-Security   ┌─────────────────────┐ │
 │ React        │ ─────────────► │ Express REST API │ ───────────────────────────► │ SOAP Market Price   │─┘
 │ frontend     │ ◄───────────── │ :4000/api        │ ◄─────────────────────────── │ Service :8001 (WSDL)│
 │ :5173        │ ◄── SSE push ─ │                  │                              └──────────┬──────────┘
 │              │ ── raw SOAP (WS Lab page, via Vite proxy /soap) ───────────────────────────►│
 └──────────────┘                └──────┬─────┬─────┘                                         │
                                        │     └── HTTPS / JSON ──► Open-Meteo weather API     │
                                        │ SQL (pg)                                    SQL (pg)│
                                        ▼                                                     ▼
                                 ┌───────────────────────────────────────────────────────────────┐
                                 │                 PostgreSQL (hosted on Supabase)               │
                                 └───────────────────────────────────────────────────────────────┘
```

Supabase is used **only as a hosted PostgreSQL database**. We do not use Supabase's auto-generated
API, Auth or Edge Functions; all web services are written by the group.

## Features

| For | Features |
|---|---|
| **Everyone** | Marketplace with search, filters, sorting and pagination · listing page with fair-price verdict, 14-day price chart, farm weather and farmer reviews · market prices + 7/14/30-day trend chart · 7-day weather with farming advice · **Web Services Lab** |
| **Farmers** | Create / edit / delete listings (price checked by SOAP) · accept / reject / complete orders · dashboard (revenue, sales chart, top crops, rating) · live order notifications |
| **Buyers** | Order produce (DB transaction with row lock) · cancel pending orders · **rate farmers** after completed orders · spending dashboard · live status notifications |
| **Admins** | Publish wholesale prices (→ SOAP `UpdateMarketPrice` with **WS-Security**) · user list · platform dashboard · all orders |

**Web Services Lab** (`/lab`) is built for the live demo: live service registry status, a raw SOAP client
(edit an envelope and POST it straight to the SOAP service), JSON vs XML side by side, and the WSDL / OpenAPI contracts.

## Project structure

```
agri-market/
├── db/                 schema.sql, seed.sql, migrations/002_v2_features.sql
├── rest-api/           Express REST API
│   └── src/
│       ├── routes/       URL + HTTP method + validation rules
│       ├── controllers/  request handling logic
│       ├── services/     SOAP client, weather client, service registry, notifications (SSE)
│       ├── middleware/   JWT auth, validation, rate limit, content negotiation, errors
│       ├── docs/         OpenAPI 3 specification
│       └── config/       env vars, database pool
├── soap-service/       SOAP service
│   └── src/
│       ├── wsdl/MarketPriceService.wsdl
│       ├── marketPriceService.js   operation implementations (+ WS-Security check)
│       ├── registryClient.js       registers this service in the registry
│       └── server.js
├── frontend/           React (Vite) website
│   └── src/ pages/, components/, api/client.js
└── docs/               Postman collection, SOAP sample XML, demo guide
```

## Setup

**Requirement: Node.js 20 or newer** (22 LTS recommended). Check with `node -v`.

1. **Create the database** – make a free project on [supabase.com](https://supabase.com).
   Copy the connection string from **Connect → Session pooler**.

2. **Environment files**
   ```bash
   cp rest-api/.env.example rest-api/.env
   cp soap-service/.env.example soap-service/.env
   ```
   Put the connection string in `DATABASE_URL` in **both** files, and set a random `JWT_SECRET` in `rest-api/.env`.
   The WS-Security and registry settings have working defaults.

3. **Install and create tables**
   ```bash
   npm run install:all
   npm run db:setup        # NEW database: creates tables + sample data (drops existing tables!)
   # or
   npm run db:migrate      # EXISTING v1 database: adds the v2 tables/data, keeps your data
   ```

4. **Run everything**
   ```bash
   npm run dev
   ```
   - Website: http://localhost:5173
   - REST API: http://localhost:4000/api/health · **API docs: http://localhost:4000/api/docs**
   - SOAP service: http://localhost:8001 · WSDL: http://localhost:8001/soap/marketprice?wsdl

Demo accounts (password `password123`): `farmer@agri.lk`, `farmer2@agri.lk`, `buyer@agri.lk`, `admin@agri.lk`.
The login page has one-click demo buttons.

> Supabase pauses free projects after about a week without activity. Open the dashboard before the demo.

## REST API endpoints

Full, interactive list: **http://localhost:4000/api/docs** (Swagger UI). Every endpoint can return XML with `Accept: application/xml`.

| Method | URL | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | – | Create farmer/buyer account → **201** (rate limited → **429**) |
| POST | `/api/auth/login` | – | Get JWT token (rate limited → **429**) |
| GET | `/api/auth/me` | any | Current user |
| GET | `/api/listings?search=&cropId=&district=&sort=&page=&limit=` | – | Browse produce (paged, `_links`) |
| GET | `/api/listings/:id` | – | One listing |
| GET | `/api/listings/:id/insights` | – | **Service composition**: SOAP ×2 + weather + reviews |
| GET | `/api/listings/mine` | farmer | My listings |
| POST | `/api/listings` | farmer | Create listing (+ SOAP price check) → **201** |
| PUT | `/api/listings/:id` | owner | Update listing |
| DELETE | `/api/listings/:id` | owner | Delete listing → **204** |
| POST | `/api/orders` | buyer | Place order (DB transaction) → **201** |
| GET | `/api/orders?status=` | any | My orders / orders for my produce / all (admin) |
| GET | `/api/orders/:id` | party | One order |
| PATCH | `/api/orders/:id/status` | party | accept / reject / complete / cancel |
| POST | `/api/orders/:id/review` | buyer | Rate the farmer (completed orders, once) → **201** |
| GET | `/api/farmers/:id` · `/api/farmers/:id/reviews` | – | Public profile · reviews + average + distribution |
| GET | `/api/market/crops` · `/api/market/markets` | – | **SOAP** GetCropList · GetMarketList |
| GET | `/api/market/prices/:crop` | – | **SOAP** GetMarketPrice |
| GET | `/api/market/history/:crop?days=&market=` | – | **SOAP** GetPriceHistory |
| POST | `/api/market/check-price` | – | **SOAP** CheckFairPrice |
| GET | `/api/weather/:district` | – | Open-Meteo 7-day weather + farming advice |
| GET | `/api/notifications` | any | My notifications + unread count |
| PATCH | `/api/notifications/:id/read` · `/read-all` | any | Mark as read |
| GET | `/api/notifications/stream?token=` | any | **Server-Sent Events** live stream |
| GET | `/api/stats/me` | any | Dashboard statistics for my role |
| GET | `/api/admin/users` | admin | All users |
| POST | `/api/admin/market-prices` | admin | **SOAP** UpdateMarketPrice with **WS-Security** → 201 / 200 |
| GET | `/api/registry/services[/:name]` | – | **Service discovery** |
| POST / DELETE | `/api/registry/services[/:name]` | registry key | Register / heartbeat / deregister |
| GET | `/api/registry/health` | – | Live health + latency of every service |
| GET | `/api/openapi.json` · `/api/docs` | – | OpenAPI contract · Swagger UI |

Add `?debug=true` to any `/api/market/*` or `/api/admin/market-prices` call to receive the raw SOAP request/response XML.

Status codes used: 200, 201, 204, 400, 401, 403, 404, 409, 422 (validation), 429 (rate limit), 502 (SOAP/weather service down), 503.

## SOAP operations (WSDL)

| Operation | Input | Output | Faults |
|---|---|---|---|
| `GetCropList` | – | list of `Crop` | – |
| `GetMarketList` | – | list of market names | – |
| `GetMarketPrice` | `cropName`, `market?` | latest price per market + weekly change | `CROP_NOT_FOUND`, `MARKET_NOT_FOUND` |
| `CheckFairPrice` | `cropName`, `offeredPrice` | `verdict` LOW / FAIR / HIGH + message | `CROP_NOT_FOUND`, `INVALID_INPUT` |
| `GetPriceHistory` | `cropName`, `market?`, `days?` (1–90) | daily `PricePoint` list + % change | `CROP_NOT_FOUND`, `MARKET_NOT_FOUND`, `INVALID_INPUT` |
| `UpdateMarketPrice` 🔐 | `cropName`, `market`, `minPrice`, `maxPrice`, `priceDate?` | `CREATED` / `UPDATED` + `publishedBy` | `AUTH_REQUIRED`, `AUTH_FAILED`, `INVALID_INPUT` |

🔐 = needs a WS-Security UsernameToken (`agri-admin` / `admin-secret` by default, see `.env.example`).

## Testing

Import `docs/AgriMarket.postman_collection.json` into Postman. It contains REST calls, direct SOAP
XML calls (including WS-Security), registry, admin, SSE and error examples (422, 401, SOAP Fault → 404).
Sample SOAP envelopes are in `docs/soap-requests/`.

The website also has an **🔍 API Inspector** button (bottom right) that shows every REST request
and response (with headers), including the SOAP XML for market-price calls.

## Acknowledgements

- Weather data: [Open-Meteo](https://open-meteo.com) free weather API (CC BY 4.0)
- Libraries: Express, node-soap (`soap`), pg, jsonwebtoken, bcryptjs, express-validator, axios, React, React Router, Vite
- API docs UI: Swagger UI (`swagger-ui-dist`, loaded from unpkg)
- Database hosting: Supabase (PostgreSQL)
- Market prices in `db/seed.sql` are **sample data generated for this project**, not official prices.
