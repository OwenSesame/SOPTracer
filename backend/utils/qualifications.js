function namedQualification(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ');
  const text = name
    .replace(/\b(?:N\.?\s*C\.?|national\s+certificat(?:e|ion))\s*(?:[ivxlcdm]+|\d+)\b/gi, '')
    .replace(/\b(?:none|unknown|unspecified|not\s+(?:applicable|specified|available|reported|provided|recorded)|n\s*[/.-]?\s*a|no|null|tesda|nc|national|certification|certificate|qualification|level)\b/gi, '')
    .replace(/[^\p{L}]/gu, ' ').trim();
  return text && !/^[ivxlcdm]+(?:\s+[ivxlcdm]+)*$/i.test(text) ? name : null;
}

function qualificationKey(value) {
  return namedQualification(value)?.toUpperCase();
}

function programQualifications(program) {
  const suggestion = namedQualification(program?.defaultTesdaCert);
  const previous = Array.isArray(program?.previousTesdaQualifications) ? program.previousTesdaQualifications : [];
  const options = new Map();
  for (const value of [suggestion, ...previous]) {
    const name = namedQualification(value);
    if (name && !options.has(name.toUpperCase())) options.set(name.toUpperCase(), name);
  }
  return { suggestion, options: [...options.values()] };
}

module.exports = { namedQualification, qualificationKey, programQualifications };
