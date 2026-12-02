/**
 * CONTENT NEGOTIATION - the same REST resource can be returned as JSON or XML.
 *
 * The client chooses the format with the HTTP "Accept" header:
 *   Accept: application/json  -> JSON (default)
 *   Accept: application/xml   -> XML
 * or, for easy testing in a browser, with ?format=xml / ?format=json.
 *
 * We wrap res.json(), so every controller supports XML without any changes.
 */
const { toXml } = require('../utils/xml');

module.exports = function contentNegotiation(req, res, next) {
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    let wantsXml;
    if (req.query.format === 'xml') wantsXml = true;
    else if (req.query.format === 'json') wantsXml = false;
    else {
      // req.accepts() picks the best match from the Accept header.
      // JSON is listed first, so "*/*" or no header -> JSON.
      const best = req.accepts(['application/json', 'application/xml', 'text/xml']);
      wantsXml = best === 'application/xml' || best === 'text/xml';
    }

    res.vary('Accept');
    if (wantsXml) {
      return res.type('application/xml; charset=utf-8').send(toXml(body));
    }
    return originalJson(body);
  };

  next();
};
