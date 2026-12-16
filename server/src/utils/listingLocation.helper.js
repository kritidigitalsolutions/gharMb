// Match the location labels already used by GharMB listings. A metro search
// expands to its represented localities; an explicit locality does not expand.
const mumbaiTerms = ['mumbai', 'bombay', 'greater mumbai', 'mumbai metropolitan region', 'mmr'];
const mira = String.raw`mira[\s-]*bh?ayand[ae]r`;
const miraRoad = String.raw`mira[\s-]+road`;
const bhayandar = String.raw`bh?ayand[ae]r`;
const mumbaiArea = [String.raw`(?:navi[\s-]+)?mumbai`, 'bombay', 'thane', mira, miraRoad, bhayandar, 'kashimira', 'kashigaon', 'bhuleshwar'];

const normal = value => value.trim().toLowerCase().replace(/[\s-]+/g, ' ');
const escapeRegex = value => value.replace(/[.*+?^{}()${}|[\]\\]/g, '\\$&');

function getCityTerm(value) {
  if (typeof value !== 'string') return '';
  const term = value.split(',')[0].trim().slice(0, 100);
  return ['all', 'all cities', 'all india', 'null', 'undefined'].includes(normal(term)) ? '' : term;
}

function locationPattern(value, { metropolitan = true } = {}) {
  const term = typeof value === 'string' ? value.trim().slice(0, 100) : '';
  const normalized = normal(term);
  if (metropolitan && mumbaiTerms.includes(normalized)) {
    return new RegExp(`\\b(?:${mumbaiArea.join('|')})\\b`, 'i');
  }
  if (/^mira ?bh?ayand[ae]r$/.test(normalized)) return new RegExp(`\\b${mira}\\b`, 'i');
  if (/^bh?ayand[ae]r$/.test(normalized)) return new RegExp(`\\b${bhayandar}\\b`, 'i');
  return new RegExp(term.split(/[\s-]+/).map(escapeRegex).join(String.raw`[\s-]+`), 'i');
}

function locationConditions(term) {
  const pattern = locationPattern(term);
  return [{ city: pattern }, { locality: pattern }];
}

function keywordConditions(search, textFields) {
  const text = search.trim().slice(0, 100);
  const literal = new RegExp(escapeRegex(text), 'i');
  return [...textFields.map(field => ({ [field]: literal })), { fullAddress: literal }, ...locationConditions(text)];
}

function addLocationFilter(query, city) {
  const term = getCityTerm(city);
  if (term) (query.$and ||= []).push({ $or: locationConditions(term) });
}

module.exports = { getCityTerm, locationPattern, locationConditions, keywordConditions, addLocationFilter };
