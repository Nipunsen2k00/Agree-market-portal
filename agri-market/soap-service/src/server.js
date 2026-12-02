require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const soap = require('soap');
const service = require('./marketPriceService');
const db = require('./db');
const registry = require('./registryClient');

const PORT = Number(process.env.PORT) || 8001;
const SOAP_PATH = '/soap/marketprice';
const SERVICE_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}${SOAP_PATH}`;
const OPERATIONS = Object.keys(service.MarketPriceService.MarketPricePort);

// Load the WSDL and insert the real service address
const wsdl = fs
  .readFileSync(path.join(__dirname, 'wsdl', 'MarketPriceService.wsdl'), 'utf8')
  .replace('{{SERVICE_URL}}', SERVICE_URL);

const app = express();
// NOTE: do not add express.json() here - node-soap reads the raw XML body itself.

app.get('/', (req, res) => {
  res.type('html').send(`
    <h2>Agri Market - SOAP Market Price Service</h2>
    <p>Endpoint: <code>POST ${SERVICE_URL}</code></p>
    <p>WSDL: <a href="${SOAP_PATH}?wsdl">${SERVICE_URL}?wsdl</a></p>
    <p>Operations: ${OPERATIONS.join(', ')}</p>
    <p>UpdateMarketPrice requires a WS-Security UsernameToken header.</p>`);
});

// Health endpoint (used by the service registry dashboard)
app.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'UP', service: 'MarketPriceService', database: 'connected', operations: OPERATIONS });
  } catch (err) {
    res.status(503).json({ status: 'DEGRADED', service: 'MarketPriceService', database: err.message });
  }
});

const server = app.listen(PORT, () => {
  const soapServer = soap.listen(app, SOAP_PATH, service, wsdl, () => {
    console.log(`SOAP service running at ${SERVICE_URL}`);
    console.log(`WSDL available at   ${SERVICE_URL}?wsdl`);
  });

  // Print every SOAP request/response XML to the console (useful in the demo)
  soapServer.log = (type, data) => {
    if (type === 'received' || type === 'replied') {
      console.log(`\n----- SOAP ${type.toUpperCase()} -----\n${data}`);
    }
  };

  // SERVICE DISCOVERY: announce this service to the registry (in the REST API)
  registry.start({
    name: 'MarketPriceService',
    type: 'SOAP',
    version: '2.0',
    description: 'Sri Lankan wholesale market prices (SOAP 1.1, document/literal)',
    endpoint: SERVICE_URL,
    wsdl: `${SERVICE_URL}?wsdl`,
    health: `http://localhost:${PORT}/health`,
    operations: OPERATIONS,
  });
});

// Deregister cleanly on Ctrl+C / nodemon restart
async function shutdown() {
  await registry.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.once('SIGUSR2', shutdown); // nodemon restart
