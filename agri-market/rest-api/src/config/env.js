require('dotenv').config();

const required = ['DATABASE_URL', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(', ')}. Copy .env.example to .env`);
  process.exit(1);
}

module.exports = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL !== 'false',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  soapWsdlUrl: process.env.SOAP_WSDL_URL || 'http://localhost:8001/soap/marketprice?wsdl',
  soapUsername: process.env.SOAP_USERNAME || 'agri-admin',
  soapPassword: process.env.SOAP_PASSWORD || 'admin-secret',
  registryKey: process.env.REGISTRY_KEY || 'dev-registry-key',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
