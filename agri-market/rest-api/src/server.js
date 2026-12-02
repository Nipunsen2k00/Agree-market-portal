const { port, soapWsdlUrl } = require('./config/env');
const app = require('./app');

app.listen(port, () => {
  console.log(`REST API running on http://localhost:${port}/api`);
  console.log(`Using SOAP Market Price Service WSDL: ${soapWsdlUrl}`);
});
