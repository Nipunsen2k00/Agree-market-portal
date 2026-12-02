import formatXml from '../utils/formatXml';

/** Shows the raw SOAP request and response envelopes side by side. */
export default function SoapXmlViewer({ soap }) {
  if (!soap) return null;
  return (
    <div className="soap-viewer">
      <p className="muted">
        Operation: <b>{soap.operation}</b> {soap.wsdl && <>· WSDL: <code>{soap.wsdl}</code></>}
        {soap.discoveredVia && <> · found via <b>{soap.discoveredVia === 'service-registry' ? 'service registry (discovery)' : '.env fallback'}</b></>}
        {soap.wsSecurity && <> · 🔐 <b>WS-Security UsernameToken</b> in SOAP Header</>}
      </p>
      <div className="soap-grid">
        <div>
          <h4>SOAP Request (REST API → SOAP service)</h4>
          <pre className="code">{formatXml(soap.request)}</pre>
        </div>
        <div>
          <h4>SOAP Response (SOAP service → REST API)</h4>
          <pre className="code">{formatXml(soap.response)}</pre>
        </div>
      </div>
    </div>
  );
}
