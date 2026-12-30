export const formatCompactIndianPrice = (value) => {
  if (typeof value === 'string' && value.includes('₹')) return value.trim();
  const num = Number(value);
  if (!num || Number.isNaN(num) || num <= 0) return '';
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} L`;
  return `₹${num.toLocaleString('en-IN')}`;
};

const extractBhkLabel = (item) => {
  if (!item) return '';
  if (Array.isArray(item.bhkConfigurations) && item.bhkConfigurations.length > 0) {
    const labels = [
      ...new Set(
        item.bhkConfigurations
          .map((b) => String(b?.bhk || b?.bhkType || '').trim())
          .filter(Boolean)
      ),
    ];
    if (labels.length > 0) return labels.join(', ');
  }
  const raw = item.bhkSummary || item.bedrooms;
  if (raw === undefined || raw === null || raw === '') return '';
  const str = String(raw).trim();
  if (!str) return '';
  return /bhk/i.test(str) ? str : `${str} BHK`;
};

const extractAreaLabel = (item) => {
  if (!item) return '';
  let rawArea = item.area || item.carpetArea || item.builtUpArea;
  if ((!rawArea || Number(rawArea) <= 0) && Array.isArray(item.bhkConfigurations) && item.bhkConfigurations.length > 0) {
    rawArea = item.bhkConfigurations.find((b) => Number(b?.carpetArea) > 0)?.carpetArea;
  }
  const num = Number(String(rawArea || '').replace(/[^0-9.]/g, ''));
  if (!num || Number.isNaN(num) || num <= 0) return '';
  return `${num.toLocaleString('en-IN')} sq.ft`;
};

const extractPriceLabel = (item) => {
  if (!item) return '';
  const raw = item.priceLabel || item.priceRange || item.formattedPrice;
  if (typeof raw === 'string' && raw.trim() && !/price on request/i.test(raw)) {
    return raw.trim();
  }
  return formatCompactIndianPrice(item.price || item.minPrice);
};

export const formatSeoListingTitle = (item) => {
  if (!item) return 'Property Listing';
  const baseTitle = String(item.projectName || item.title || 'Property Listing').trim();
  const lower = baseTitle.toLowerCase();

  const bhk = extractBhkLabel(item);
  const area = extractAreaLabel(item);
  const price = extractPriceLabel(item);

  const parts = [];
  if (bhk && !lower.includes('bhk')) parts.push(bhk);
  if (area && !lower.includes('sq')) parts.push(area);
  if (price && !lower.includes('₹')) parts.push(price);

  return parts.length > 0 ? `${baseTitle} — ${parts.join(' | ')}` : baseTitle;
};
