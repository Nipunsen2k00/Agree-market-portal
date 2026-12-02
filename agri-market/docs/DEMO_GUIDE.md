# Live Demo Guide

Follows the 7 stages in the project guidelines. Practise it end to end at least twice.

## Before the demo (checklist)

- [ ] Supabase project is **active** (open the dashboard)
- [ ] `npm run db:migrate` has been run once on the database (adds the v2 tables; safe to re-run)
- [ ] `npm run dev` starts all three services with no errors
- [ ] http://localhost:4000/api/health shows `"database": "connected"`
- [ ] SOAP terminal shows `Registered "MarketPriceService" with service registry`
- [ ] Postman collection imported, VS Code open on the project
- [ ] Optional: run `npm run db:setup` for fresh data (this deletes orders/users you created)
- [ ] Keep the SOAP service terminal visible, because it prints every SOAP XML message
- [ ] Open two browser windows (normal + private) so you can be the farmer and the buyer at the same time

## Task division (4 members)

| Member | Owns | Must be able to explain |
|---|---|---|
| **1. Frontend** | `frontend/` | React pages, `api/client.js` (axios, interceptors, token header), API Inspector, `NotificationBell.jsx` (EventSource / SSE), charts, client validation |
| **2. REST API** | `rest-api/src/routes`, `controllers`, `middleware`, `docs/openapi.js` | HTTP methods, status codes, JWT, express-validator, order transaction (`FOR UPDATE`), content negotiation (JSON/XML), rate limiting (429), pagination + HATEOAS, OpenAPI / Swagger |
| **3. SOAP service** | `soap-service/` | WSDL sections, SOAP envelope, 6 operations, SOAP Faults, document/literal, **WS-Security** UsernameToken check |
| **4. Integration and DB** | `rest-api/src/services`, `db/`, `docs/` | SOAP client (XML → JSON), **service registry / discovery**, **service composition** (`/insights`), SSE notifications, Open-Meteo, schema + migration, Postman tests |

Everyone should also understand the overall flow (the architecture diagram in README).

## Stage 1: Introduction (Member 1, about 1 minute)
Problem: farmers sell to middlemen at low prices and don't know current market prices.
Solution: a marketplace for direct sales, with market price checks, price trends, weather advice and buyer reviews.
Users: **farmers** (list produce, manage orders), **buyers** (browse, order, review) and **admins** (publish official market prices).

## Stage 2: System overview (Member 4)
Show the architecture diagram. There are 3 services we wrote (React, Express REST API, SOAP service), plus Supabase Postgres and Open-Meteo.
Open the **🧪 WS Lab** page, section 1: the live service registry shows every service, its status, heartbeat and latency.

## Stage 3: Technology choice (Member 2 + 3)
- **REST + JSON** for the website: lightweight, works naturally with JavaScript, clear resource model (`/listings`, `/orders`). XML is also available through content negotiation.
- **SOAP + WSDL** for market prices: models a government or institutional data provider. A strict contract (WSDL + XSD types), typed operations, standard faults and **WS-Security** suit system-to-system integration.
- **Service registry**: the SOAP service is not hard-coded; it announces itself and the REST API discovers it (like Eureka / Consul / UDDI).
- **Server-Sent Events** for live notifications: one-way push from server to browser over plain HTTP.
- **External REST API** (Open-Meteo): consuming a third-party service.

## Stage 4: Working demo (Member 1)
1. **Marketplace**: search, filter, sort, page through results (GET with query params). Farmer ratings are shown.
2. Open a listing → **Details & market insights**. One page shows: SOAP fair-price verdict, 14-day price chart (SOAP), farm weather (Open-Meteo), reviews (DB). Scroll down to **Service composition**: 4 services called in parallel by one REST call.
3. Login as **farmer** (quick-login button). Dashboard: revenue, sales chart, top crops, rating.
4. My Listings: create a Carrot listing at **Rs. 150**. The SOAP verdict comes back **LOW**. Edit the price to 260 → **FAIR** (PUT).
5. In the private window login as **buyer**. Order 20 kg. In the farmer window a **🔔 toast appears instantly** (SSE), and the dashboard refreshes.
6. Farmer: Orders → **Accept** → **Mark completed** (PATCH). The buyer gets live notifications.
7. Buyer: Orders → **⭐ Rate farmer** → 5 stars. The farmer is notified; the rating appears on the listing.
8. Market Prices: SOAP price table, trend chart (7/14/30 days, per market), fair price checker.
9. Login as **admin** → Admin: publish a Tomato price for Dambulla. Show the SOAP XML: the request has a `wsse:Security` **UsernameToken** header.
10. Weather: 7-day forecast and advice (best day to harvest/spray).

## Stage 5: Code explanation
| Show this file | Explain |
|---|---|
| `rest-api/src/routes/listingRoutes.js` | URL + method + validation + auth middleware chain |
| `rest-api/src/controllers/listingController.js` → `create` | Insert to DB, call SOAP, return 201 + Location header |
| `rest-api/src/controllers/listingController.js` → `insights` | Service composition with `Promise.allSettled` |
| `rest-api/src/services/marketPriceSoapClient.js` | `resolveWsdl()` (discovery), `createClientAsync(wsdl)`, `WSSecurity`, XML → JSON, SOAP Fault → HTTP status |
| `rest-api/src/services/serviceRegistry.js` + `soap-service/src/registryClient.js` | register, heartbeat, discover, deregister, DOWN after 45 s |
| `soap-service/src/wsdl/MarketPriceService.wsdl` | types → message → portType → binding → service |
| `soap-service/src/marketPriceService.js` | Service → Port → Operation structure, Fault object, `requireWsSecurity(headers)` |
| `rest-api/src/middleware/contentNegotiation.js` + `utils/xml.js` | `req.accepts()`, JSON → XML |
| `rest-api/src/services/notificationService.js` + `controllers/notificationController.js` | SSE: `text/event-stream`, `event:` / `data:` lines, open connections per user |
| `rest-api/src/controllers/orderController.js` | Transaction, `SELECT … FOR UPDATE`, status transitions, notifications, reviews |
| `frontend/src/api/client.js` | axios instance, Bearer token interceptor, error handling |
| `frontend/src/components/NotificationBell.jsx` | `new EventSource(...)`, `addEventListener('notification')` |

## Stage 6: Request/response demo
1. **🔍 API Inspector** in the website: show `POST /listings`, the JSON request, the 201 response, the `Location` header and `priceCheck`.
2. **🧪 WS Lab** page:
   - **Raw SOAP client**: send `GetMarketPrice` → XML response. Send `UpdateMarketPrice (NO security)` → **SOAP Fault AUTH_REQUIRED**. Send it with WS-Security → `UPDATED`.
   - **Content negotiation**: the same `/listings` URL as JSON and as XML.
   - **Service contracts**: show the WSDL and open **Swagger UI**, then *Try it out* on `GET /listings`.
   - **Registry**: stop the SOAP service (Ctrl+C in its terminal) → it deregisters and turns DOWN; market calls return **502**. Start it again → UP.
3. Market Prices page, **Show SOAP XML messages**: SOAP envelope request and response (notice *found via service registry*).
4. Point at the SOAP service terminal, where the same XML is printed.
5. Postman:
   - `GET {{soapUrl}}?wsdl`: the WSDL
   - Direct SOAP `GetMarketPrice` and `UpdateMarketPrice with WS-Security`
   - `Unknown crop`: SOAP Fault XML, and through REST it becomes **404 JSON**
   - `List as XML (content negotiation)`
   - `Register (validation error)`: **422** with a field list
   - `Register without key -> 401` (registry)
   - DELETE without a token: **401**
6. Browser DevTools → Network: the same requests, and the `notifications/stream` request of type **eventsource** with its messages.

## Stage 7: Likely questions
- **REST vs SOAP?** REST is an architectural style that uses HTTP methods on resources, usually with JSON, and is stateless. SOAP is a protocol that uses an XML envelope with a strict contract (WSDL), built-in fault handling and WS-* standards such as WS-Security.
- **What is WSDL?** An XML description of a SOAP service: *types* (XSD data), *messages*, *portType* (operations), *binding* (SOAP 1.1, document/literal, HTTP), *service* (address).
- **What is the REST equivalent of WSDL?** OpenAPI. Ours is at `/api/openapi.json`, shown with Swagger UI at `/api/docs`.
- **document/literal?** The body contains an XML document defined by the XSD schema, without encoding type information.
- **How does WS-Security work here?** The client puts a `wsse:Security` → `UsernameToken` (Username + Password, PasswordText) in the SOAP Header. The service reads the header and returns a SOAP Fault (`AUTH_REQUIRED` / `AUTH_FAILED`) if it is missing or wrong. In production you would use PasswordDigest or X.509 signatures over HTTPS.
- **What is service discovery?** Services register their address in a registry; clients look the address up at runtime instead of hard-coding it. Heartbeats let the registry detect dead services. Ours: SOAP registers + heartbeats every 15 s, REST discovers the WSDL, falls back to `.env` if the registry has no entry.
- **What is service composition?** Combining several services into one higher-level service. `/listings/:id/insights` calls 2 SOAP operations, Open-Meteo and the DB **in parallel** and returns one JSON. `Promise.allSettled` means one failing service does not break the whole response.
- **What is content negotiation?** The client says which format it wants in the `Accept` header; the server picks the best match (`req.accepts`) and sets `Content-Type`. We also send `Vary: Accept`.
- **SSE vs WebSocket vs polling?** Polling asks again and again (wasteful). WebSocket is two-way over its own protocol. SSE is one-way server → browser over normal HTTP with automatic reconnect, which is all notifications need. `EventSource` cannot send headers, so the JWT goes in `?token=`.
- **What is HATEOAS?** Responses include links (`_links`) to related actions/resources, e.g. `next`/`prev` pages, so the client does not build URLs itself.
- **PUT vs PATCH?** PUT updates the resource (our listing update). PATCH is a partial change, so we use it for order status and notifications.
- **Idempotent methods?** GET, PUT and DELETE are idempotent. POST is not, because each call creates a new order.
- **Why 422 and not 400?** The JSON is well formed, but the field values fail validation.
- **Why 429?** Too many login attempts from one IP (rate limit, against password guessing). The response has `Retry-After`.
- **Why 502?** Our API is a gateway to the SOAP and weather services. When they fail, the problem is upstream.
- **How is the API secured?** JWT in the `Authorization: Bearer` header, role checks (farmer/buyer/admin), ownership checks, bcrypt-hashed passwords, parameterised SQL (prevents SQL injection), rate limiting, WS-Security to the SOAP service, a shared key for the registry.
- **What happens if two buyers order the last stock at the same time?** The transaction plus `SELECT … FOR UPDATE` locks the row, so the second order waits and then sees the updated quantity.
- **What if the SOAP service is down?** The listing is still saved, and `priceCheck` says UNAVAILABLE. Market price endpoints return 502. The insights page still shows weather and reviews (composition trace shows FAILED). The registry marks it DOWN.
