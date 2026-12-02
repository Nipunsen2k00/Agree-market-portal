/**
 * Converts any JSON value into XML (used for REST content negotiation).
 *   { success: true, data: [{ id: 1 }] }
 *   ->
 *   <response><success>true</success><data><item><id>1</id></item></data></response>
 */
const escape = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

// XML element names cannot start with a digit or contain spaces / symbols.
const tagName = (key) => {
  const clean = String(key).replace(/[^A-Za-z0-9_.-]/g, '_');
  return /^[A-Za-z_]/.test(clean) ? clean : `_${clean}`;
};

function toXmlNode(name, value, indent) {
  const pad = '  '.repeat(indent);
  const tag = tagName(name);

  if (value === null || value === undefined) return `${pad}<${tag} nil="true"/>`;
  if (value instanceof Date) return `${pad}<${tag}>${value.toISOString()}</${tag}>`;

  if (Array.isArray(value)) {
    if (!value.length) return `${pad}<${tag}/>`;
    const items = value.map((v) => toXmlNode('item', v, indent + 1)).join('\n');
    return `${pad}<${tag}>\n${items}\n${pad}</${tag}>`;
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value);
    if (!entries.length) return `${pad}<${tag}/>`;
    const children = entries.map(([k, v]) => toXmlNode(k, v, indent + 1)).join('\n');
    return `${pad}<${tag}>\n${children}\n${pad}</${tag}>`;
  }

  return `${pad}<${tag}>${escape(value)}</${tag}>`;
}

function toXml(body, rootName = 'response') {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${toXmlNode(rootName, body, 0)}\n`;
}

module.exports = { toXml };
