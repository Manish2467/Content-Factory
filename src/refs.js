// Where the facts of a video come from. The owner names the sources; nothing here invents one.
const KNOWN = { 'who.int': 'WHO', 'unicef.org': 'UNICEF', 'cdc.gov': 'CDC', 'nhs.uk': 'NHS', 'mohp.gov.np': 'MoHP Nepal', 'edcd.gov.np': 'EDCD Nepal', 'nhrc.gov.np': 'NHRC Nepal', 'healthychildren.org': 'American Academy of Pediatrics', 'mayoclinic.org': 'Mayo Clinic', 'medlineplus.gov': 'MedlinePlus' };
export const MAX_REFS = 4;

/** One source per line: a name, a link, or both. */
export function readRefs(text) {
  const out = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/[\p{Cc}<>]/gu, ' ').trim(); if (!line) continue;
    const link = /https?:\/\/[^\s]+/i.exec(line)?.[0] ?? '', url = link.replace(/[),.;।]+$/, '');
    let host = ''; if (url) { try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { throw new Error(`This link does not work: ${url.slice(0, 80)}`); } }
    const typed = line.replace(link, ' ').replace(/[()]\s*[()]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:,;–—•*-]+|[\s:,;(–—-]+$/g, '');
    const known = Object.keys(KNOWN).find((h) => host === h || host.endsWith(`.${h}`)), name = typed || KNOWN[known] || host;
    if (!/[\p{L}\p{N}]/u.test(name)) throw new Error('Write the name of the source');
    if (name.length > 120 || url.length > 400) throw new Error('Keep each source under 120 characters, plus its link');
    if (!out.some((r) => r.name === name && r.url === url)) out.push({ name, url });
  }
  if (out.length > MAX_REFS) throw new Error(`Add up to ${MAX_REFS} sources`);
  return out;
}
export const refsText = (refs = []) => refs.map((r) => [r.name, r.url].filter(Boolean).join(' ')).join('\n');

export const refsLabel = (lang) => (lang === 'en' ? 'Source' : 'स्रोत');
/** The small line on the video: only who said it. The full title and link go under the post. */
export function refsLine(refs, lang) {
  if (!refs?.length) return '';
  const names = [...new Set(refs.map((r) => r.name.split(/\s*[,:|(–—]|\s+-\s+/)[0].trim() || r.name).map((n) => (n.length > 34 ? `${n.slice(0, 33).trim()}…` : n)))];
  while (names.length > 1 && names.join(', ').length > 52) names.pop();
  return `${refsLabel(lang)}: ${names.join(', ')}`;
}
export const refsPost = (refs, lang) => (refs?.length ? `${refsLabel(lang)}:\n${refsText(refs)}` : '');

// Words of health advice. Two different ones make it a health video.
export const HEALTH = 'निमोनिया|रुघा|खोकी|ज्वरो|डाक्टर|चिकित्सक|अस्पताल|औषधि|औषधी|बिरामी|(?:^|[^\\u0900-\\u097f])रोग|संक्रमण|भाइरस|खोप|लक्षण|उपचार|स्वास्थ्य|स्तनपान|गर्भवती|मधुमेह|सुगर|रक्तचाप|प्रेसर|क्यान्सर|मुटु|फोक्सो|मिर्गौला|पखाला|एलर्जी|नवजात|\\b(?:health|doctor|hospital|medicine|disease|infection|virus|fever|cough|pneumonia|vaccines?|symptoms?|treatment|diabetes|blood pressure|cancer|pregnan\\w+|newborn|breastfeed\\w*|antibiotics?)\\b';
export const isHealth = (text) => new Set([...String(text ?? '').toLowerCase().matchAll(new RegExp(HEALTH, 'giu'))].map((m) => m[0])).size >= 2;
