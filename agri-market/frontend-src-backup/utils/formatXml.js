/** Pretty-prints an XML string with indentation (for showing SOAP messages). */
export default function formatXml(xml) {
  if (!xml) return '';
  const PAD = '  ';
  let depth = 0;
  return xml
    .replace(/>\s*</g, '><')
    .replace(/></g, '>\n<')
    .split('\n')
    .map((line) => {
      if (/^<\/[^>]+>$/.test(line)) depth = Math.max(depth - 1, 0); // closing tag
      const out = PAD.repeat(depth) + line;
      const opening = /^<[^!?/][^>]*[^/]>$/.test(line) || /^<[^!?/]>$/.test(line);
      const selfContained = /^<[^>]+>.*<\/[^>]+>$/.test(line);
      if (opening && !selfContained) depth += 1;
      return out;
    })
    .join('\n');
}
