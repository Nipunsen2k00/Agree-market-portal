/**
 * OpenAPI 3.0 description of the REST API.
 * OpenAPI is to REST what WSDL is to SOAP: a machine-readable contract that lists
 * every path, HTTP method, parameter, request body, response and status code.
 * Served at GET /api/openapi.json and shown with Swagger UI at GET /api/docs.
 */
const { port } = require('../config/env');

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema }, 'application/xml': { schema } });
const ok = (description, schema) => ({ description, content: json(schema || ref('Success')) });
const err = (description) => ({ description, content: { 'application/json': { schema: ref('Error') } } });
const pathId = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'integer', minimum: 1 } });
const q = (name, schema, description) => ({ name, in: 'query', required: false, schema, description });
const body = (schema, example) => ({ required: true, content: { 'application/json': { schema, example } } });
const secured = [{ bearerAuth: [] }];

const COMMON = {
  401: err('Missing or invalid JWT token'),
  422: err('Validation failed (field errors in details)'),
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Agri Market Portal REST API',
    version: '2.0.0',
    description:
      'RESTful web service for the IS 7108 Agri Market Portal.\n\n'
      + '* **Data formats:** JSON by default. Send `Accept: application/xml` (or `?format=xml`) to get **XML** instead (content negotiation).\n'
      + '* **Auth:** `POST /auth/login` returns a JWT. Click **Authorize** and paste it.\n'
      + '* **SOAP integration:** `/market/*` and `/admin/market-prices` call the SOAP MarketPriceService (add `?debug=true` to see the SOAP XML).\n'
      + '* **Service discovery:** `/registry/*`.\n'
      + '* **Demo accounts** (password `password123`): farmer@agri.lk, buyer@agri.lk, admin@agri.lk',
  },
  servers: [{ url: '/api', description: 'This server' }, { url: `http://localhost:${port}/api`, description: 'Local' }],
  tags: [
    { name: 'Auth' }, { name: 'Listings' }, { name: 'Orders' }, { name: 'Reviews' },
    { name: 'Market (SOAP-backed)' }, { name: 'Weather (external REST)' }, { name: 'Notifications' },
    { name: 'Stats' }, { name: 'Admin' }, { name: 'Service Registry' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Success: { type: 'object', properties: { success: { type: 'boolean', example: true }, data: {} } },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          details: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, fullName: { type: 'string' }, email: { type: 'string' },
          role: { type: 'string', enum: ['farmer', 'buyer', 'admin'] }, phone: { type: 'string' }, district: { type: 'string' },
        },
      },
      Listing: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, title: { type: 'string' }, description: { type: 'string' },
          crop: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' }, category: { type: 'string' } } },
          quantity: { type: 'number' }, unit: { type: 'string' }, pricePerUnit: { type: 'number' },
          district: { type: 'string' }, status: { type: 'string', enum: ['available', 'sold_out'] },
          farmer: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' }, rating: { type: 'number' }, reviewCount: { type: 'integer' } } },
          _links: { type: 'object', description: 'HATEOAS links' },
        },
      },
      ListingInput: {
        type: 'object',
        required: ['cropId', 'title', 'quantity', 'unit', 'pricePerUnit', 'district'],
        properties: {
          cropId: { type: 'integer' }, title: { type: 'string', minLength: 3, maxLength: 100 },
          description: { type: 'string', maxLength: 500 }, quantity: { type: 'number', minimum: 0.01 },
          unit: { type: 'string', enum: ['kg', 'g', 'unit', 'bunch'] }, pricePerUnit: { type: 'number', minimum: 0.01 },
          district: { type: 'string' },
        },
      },
      Order: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, status: { type: 'string', enum: ['pending', 'accepted', 'rejected', 'completed', 'cancelled'] },
          quantity: { type: 'number' }, unitPrice: { type: 'number' }, totalPrice: { type: 'number' },
          deliveryAddress: { type: 'string' }, listing: { type: 'object' }, buyer: { type: 'object' }, farmer: { type: 'object' },
          review: { type: 'object', nullable: true },
        },
      },
      PriceCheck: {
        type: 'object',
        properties: {
          cropName: { type: 'string' }, offeredPrice: { type: 'number' }, minPrice: { type: 'number' },
          maxPrice: { type: 'number' }, avgPrice: { type: 'number' }, verdict: { type: 'string', enum: ['LOW', 'FAIR', 'HIGH'] },
          message: { type: 'string' },
        },
      },
      Service: {
        type: 'object',
        properties: {
          name: { type: 'string' }, type: { type: 'string' }, endpoint: { type: 'string' }, wsdl: { type: 'string' },
          status: { type: 'string', enum: ['UP', 'DOWN'] }, operations: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
  paths: {
    '/health': { get: { tags: ['Service Registry'], summary: 'API + database health', responses: { 200: ok('Healthy'), 503: err('Database down') } } },

    // ---------------- Auth
    '/auth/register': {
      post: {
        tags: ['Auth'], summary: 'Create a farmer or buyer account',
        requestBody: body(
          { type: 'object', required: ['fullName', 'email', 'password', 'role'], properties: { fullName: { type: 'string' }, email: { type: 'string' }, password: { type: 'string' }, role: { type: 'string', enum: ['farmer', 'buyer'] }, phone: { type: 'string' }, district: { type: 'string' } } },
          { fullName: 'Nimal Silva', email: 'nimal@example.lk', password: 'secret123', role: 'farmer', phone: '0771112233', district: 'Kandy' }
        ),
        responses: { 201: ok('Created, returns JWT'), 409: err('Email already registered'), 422: COMMON[422], 429: err('Too many requests (rate limit)') },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Log in and receive a JWT',
        requestBody: body({ type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } }, { email: 'farmer@agri.lk', password: 'password123' }),
        responses: { 200: ok('Logged in'), 401: err('Wrong email or password'), 422: COMMON[422], 429: err('Too many requests (rate limit)') },
      },
    },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Current user', security: secured, responses: { 200: ok('Current user', ref('User')), 401: COMMON[401] } } },

    // ---------------- Listings
    '/listings': {
      get: {
        tags: ['Listings'], summary: 'Browse available produce (filter, sort, paginate)',
        parameters: [
          q('search', { type: 'string' }), q('cropId', { type: 'integer' }), q('district', { type: 'string' }),
          q('minPrice', { type: 'number' }), q('maxPrice', { type: 'number' }),
          q('sort', { type: 'string', enum: ['newest', 'price_asc', 'price_desc', 'quantity_desc', 'rating_desc'] }),
          q('page', { type: 'integer', minimum: 1 }), q('limit', { type: 'integer', minimum: 1, maximum: 50 }),
          q('format', { type: 'string', enum: ['json', 'xml'] }, 'Alternative to the Accept header'),
        ],
        responses: { 200: ok('Paged list with pagination + _links'), 422: COMMON[422] },
      },
      post: {
        tags: ['Listings'], summary: 'Create a listing (farmer). Price is checked by the SOAP service', security: secured,
        requestBody: body(ref('ListingInput'), { cropId: 1, title: 'Fresh carrots', quantity: 100, unit: 'kg', pricePerUnit: 150, district: 'Nuwara Eliya' }),
        responses: { 201: ok('Created (Location header) + priceCheck'), 401: COMMON[401], 403: err('Not a farmer'), 422: COMMON[422] },
      },
    },
    '/listings/mine': { get: { tags: ['Listings'], summary: 'My listings (farmer)', security: secured, responses: { 200: ok('List'), 401: COMMON[401] } } },
    '/listings/{id}': {
      get: { tags: ['Listings'], summary: 'One listing', parameters: [pathId()], responses: { 200: ok('Listing', ref('Listing')), 404: err('Not found') } },
      put: { tags: ['Listings'], summary: 'Update my listing', security: secured, parameters: [pathId()], requestBody: body(ref('ListingInput'), { pricePerUnit: 260 }), responses: { 200: ok('Updated'), 403: err('Not your listing'), 404: err('Not found') } },
      delete: { tags: ['Listings'], summary: 'Delete my listing', security: secured, parameters: [pathId()], responses: { 204: { description: 'Deleted' }, 403: err('Not your listing'), 409: err('Has active orders') } },
    },
    '/listings/{id}/insights': {
      get: {
        tags: ['Listings'], summary: 'SERVICE COMPOSITION: listing + SOAP fair price + SOAP price history + weather + reviews in one call',
        parameters: [pathId()], responses: { 200: ok('Composed result with a composition trace'), 404: err('Not found') },
      },
    },

    // ---------------- Orders + reviews
    '/orders': {
      get: { tags: ['Orders'], summary: 'My orders (buyer) / orders for my produce (farmer) / all (admin)', security: secured, parameters: [q('status', { type: 'string', enum: ['pending', 'accepted', 'rejected', 'completed', 'cancelled'] })], responses: { 200: ok('Orders'), 401: COMMON[401] } },
      post: {
        tags: ['Orders'], summary: 'Place an order (buyer) - database transaction with row lock', security: secured,
        requestBody: body({ type: 'object', properties: { listingId: { type: 'integer' }, quantity: { type: 'number' }, deliveryAddress: { type: 'string' } } }, { listingId: 1, quantity: 20, deliveryAddress: 'No. 5, Galle Road, Colombo 03' }),
        responses: { 201: ok('Created', ref('Order')), 404: err('Listing not found'), 409: err('Not enough stock'), 422: COMMON[422] },
      },
    },
    '/orders/{id}': { get: { tags: ['Orders'], summary: 'One order', security: secured, parameters: [pathId()], responses: { 200: ok('Order', ref('Order')), 403: err('Not yours'), 404: err('Not found') } } },
    '/orders/{id}/status': {
      patch: {
        tags: ['Orders'], summary: 'Change order status (partial update)', security: secured, parameters: [pathId()],
        requestBody: body({ type: 'object', properties: { status: { type: 'string', enum: ['accepted', 'rejected', 'completed', 'cancelled'] } } }, { status: 'accepted' }),
        responses: { 200: ok('Updated'), 403: err('Not yours'), 409: err('Invalid status change') },
      },
    },
    '/orders/{id}/review': {
      post: {
        tags: ['Reviews'], summary: 'Rate the farmer after a completed order (buyer)', security: secured, parameters: [pathId()],
        requestBody: body({ type: 'object', properties: { rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string' } } }, { rating: 5, comment: 'Very fresh!' }),
        responses: { 201: ok('Review created'), 409: err('Not completed / already reviewed'), 422: COMMON[422] },
      },
    },
    '/farmers/{id}': { get: { tags: ['Reviews'], summary: 'Public farmer profile', parameters: [pathId()], responses: { 200: ok('Profile'), 404: err('Not found') } } },
    '/farmers/{id}/reviews': { get: { tags: ['Reviews'], summary: 'Reviews of a farmer + average + distribution', parameters: [pathId()], responses: { 200: ok('Reviews') } } },

    // ---------------- Market (SOAP)
    '/market/crops': { get: { tags: ['Market (SOAP-backed)'], summary: 'SOAP GetCropList', parameters: [q('debug', { type: 'boolean' }, 'Include raw SOAP XML')], responses: { 200: ok('Crops'), 502: err('SOAP service down') } } },
    '/market/markets': { get: { tags: ['Market (SOAP-backed)'], summary: 'SOAP GetMarketList', parameters: [q('debug', { type: 'boolean' })], responses: { 200: ok('Markets'), 502: err('SOAP service down') } } },
    '/market/prices/{cropName}': {
      get: { tags: ['Market (SOAP-backed)'], summary: 'SOAP GetMarketPrice', parameters: [{ name: 'cropName', in: 'path', required: true, schema: { type: 'string', example: 'Carrot' } }, q('market', { type: 'string' }), q('debug', { type: 'boolean' })], responses: { 200: ok('Prices'), 404: err('SOAP Fault CROP_NOT_FOUND'), 502: err('SOAP service down') } },
    },
    '/market/history/{cropName}': {
      get: { tags: ['Market (SOAP-backed)'], summary: 'SOAP GetPriceHistory (trend)', parameters: [{ name: 'cropName', in: 'path', required: true, schema: { type: 'string', example: 'Carrot' } }, q('market', { type: 'string' }), q('days', { type: 'integer', minimum: 1, maximum: 90 }), q('debug', { type: 'boolean' })], responses: { 200: ok('History'), 404: err('SOAP Fault CROP_NOT_FOUND') } },
    },
    '/market/check-price': {
      post: { tags: ['Market (SOAP-backed)'], summary: 'SOAP CheckFairPrice', requestBody: body({ type: 'object', properties: { cropName: { type: 'string' }, offeredPrice: { type: 'number' } } }, { cropName: 'Carrot', offeredPrice: 150 }), responses: { 200: ok('Verdict', ref('PriceCheck')), 404: err('SOAP Fault CROP_NOT_FOUND') } },
    },

    // ---------------- Weather
    '/weather/districts': { get: { tags: ['Weather (external REST)'], summary: 'The 25 districts', responses: { 200: ok('Districts') } } },
    '/weather/{district}': { get: { tags: ['Weather (external REST)'], summary: '7-day forecast + farming advice (Open-Meteo)', parameters: [{ name: 'district', in: 'path', required: true, schema: { type: 'string', example: 'Kandy' } }], responses: { 200: ok('Weather'), 404: err('Unknown district'), 502: err('Open-Meteo down') } } },

    // ---------------- Notifications
    '/notifications': { get: { tags: ['Notifications'], summary: 'My notifications + unread count', security: secured, parameters: [q('unread', { type: 'boolean' })], responses: { 200: ok('Notifications') } } },
    '/notifications/{id}/read': { patch: { tags: ['Notifications'], summary: 'Mark one as read', security: secured, parameters: [pathId()], responses: { 200: ok('Updated'), 404: err('Not found') } } },
    '/notifications/read-all': { patch: { tags: ['Notifications'], summary: 'Mark all as read', security: secured, responses: { 200: ok('Updated') } } },
    '/notifications/stream': {
      get: {
        tags: ['Notifications'], summary: 'Server-Sent Events stream (text/event-stream). Token in ?token= because EventSource cannot send headers',
        parameters: [q('token', { type: 'string' }, 'JWT')],
        responses: { 200: { description: 'Event stream', content: { 'text/event-stream': { schema: { type: 'string' } } } }, 401: COMMON[401] },
      },
    },

    // ---------------- Stats / Admin
    '/stats/me': { get: { tags: ['Stats'], summary: 'Dashboard statistics for my role', security: secured, responses: { 200: ok('Stats') } } },
    '/admin/users': { get: { tags: ['Admin'], summary: 'All users (admin)', security: secured, parameters: [q('role', { type: 'string', enum: ['farmer', 'buyer', 'admin'] })], responses: { 200: ok('Users'), 403: err('Admins only') } } },
    '/admin/market-prices': {
      post: {
        tags: ['Admin'], summary: 'Publish a market price -> SOAP UpdateMarketPrice with WS-Security UsernameToken', security: secured,
        requestBody: body({ type: 'object', properties: { cropName: { type: 'string' }, market: { type: 'string' }, minPrice: { type: 'number' }, maxPrice: { type: 'number' }, priceDate: { type: 'string', format: 'date' } } }, { cropName: 'Carrot', market: 'Dambulla', minPrice: 230, maxPrice: 290 }),
        responses: { 201: ok('Price created'), 200: ok('Price updated'), 403: err('Admins only'), 422: COMMON[422] },
      },
    },

    // ---------------- Registry
    '/registry/services': {
      get: { tags: ['Service Registry'], summary: 'Discover all registered services', responses: { 200: ok('Services') } },
      post: {
        tags: ['Service Registry'], summary: 'Register / heartbeat a service (needs X-Registry-Key header)',
        parameters: [{ name: 'X-Registry-Key', in: 'header', required: true, schema: { type: 'string', example: 'dev-registry-key' } }],
        requestBody: body(ref('Service'), { name: 'MarketPriceService', type: 'SOAP', endpoint: 'http://localhost:8001/soap/marketprice', wsdl: 'http://localhost:8001/soap/marketprice?wsdl' }),
        responses: { 201: ok('Registered'), 200: ok('Heartbeat'), 401: err('Wrong registry key') },
      },
    },
    '/registry/services/{name}': {
      get: { tags: ['Service Registry'], summary: 'Discover one service', parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string', example: 'MarketPriceService' } }], responses: { 200: ok('Service', ref('Service')), 404: err('Not registered / DOWN') } },
      delete: { tags: ['Service Registry'], summary: 'Deregister', parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }, { name: 'X-Registry-Key', in: 'header', required: true, schema: { type: 'string' } }], responses: { 204: { description: 'Removed' } } },
    },
    '/registry/health': { get: { tags: ['Service Registry'], summary: 'Live health + latency of every service', responses: { 200: ok('Health report') } } },
  },
};
