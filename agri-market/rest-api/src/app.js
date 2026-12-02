const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { clientOrigin } = require('./config/env');
const db = require('./config/db');
const contentNegotiation = require('./middleware/contentNegotiation');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const openapi = require('./docs/openapi');

const app = express();

app.set('trust proxy', 'loopback'); // correct req.ip behind the Vite dev proxy (rate limiting)
app.use(cors({
  origin: clientOrigin,
  exposedHeaders: ['Location', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset', 'Retry-After'],
}));
app.use(express.json({ limit: '100kb' }));
app.use(morgan('dev')); // logs every request: METHOD URL STATUS time
app.use(contentNegotiation); // JSON or XML, chosen by the Accept header

// Health check - also checks the database connection
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ success: true, status: 'ok', database: 'connected', uptimeSeconds: Math.round(process.uptime()) });
  } catch (err) {
    res.status(503).json({ success: false, status: 'degraded', database: err.message });
  }
});

// API documentation: OpenAPI 3 contract + Swagger UI
app.get('/api/openapi.json', (req, res) => res.json(openapi));
app.get('/api/docs', (req, res) => {
  res.type('html').send(`<!doctype html>
<html><head><meta charset="utf-8"><title>Agri Market API Docs</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css"></head>
<body><div id="swagger"></div>
<script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({ url: '/api/openapi.json?format=json', dom_id: '#swagger', persistAuthorization: true });</script>
</body></html>`);
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/listings', require('./routes/listingRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/farmers', require('./routes/farmerRoutes'));
app.use('/api/market', require('./routes/marketRoutes'));
app.use('/api/weather', require('./routes/weatherRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/stats', require('./routes/statsRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/registry', require('./routes/registryRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
