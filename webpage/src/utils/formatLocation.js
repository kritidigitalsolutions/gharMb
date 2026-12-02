/**
 * Safely extract a human-readable location string from a GeoJSON / MongoDB
 * property or project object, ensuring objects like `{ type, coordinates }`
 * are never passed to React JSX.
 */

const joinAddressParts = (...parts) =>
  parts
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(', ');

export const formatLocationValue = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value !== 'object') return String(value);

  // Nested address object (skip GeoJSON { type, coordinates })
  const fromLocalityCity = joinAddressParts(value.locality, value.city);
  if (fromLocalityCity) return fromLocalityCity;

  if (typeof value.formattedAddress === 'string' && value.formattedAddress.trim()) {
    return value.formattedAddress.trim();
  }
  if (typeof value.address === 'string' && value.address.trim()) {
    return value.address.trim();
  }
  if (typeof value.state === 'string' && value.state.trim()) {
    return value.state.trim();
  }

  return '';
};

export const formatPropertyLocation = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item !== 'object') return String(item);

  // 1. Direct string location (used by curated fallback listings)
  if (typeof item.location === 'string' && item.location.trim()) {
    return item.location.trim();
  }

  // 2. Nested object location (if non-GeoJSON address fields exist)
  const nestedLocation = formatLocationValue(item.location);
  if (nestedLocation) return nestedLocation;

  // 3. MongoDB top-level locality / city / address fields
  const fromFields = joinAddressParts(item.locality, item.city);
  if (fromFields) return fromFields;

  if (typeof item.address === 'string' && item.address.trim()) {
    return item.address.trim();
  }
  if (item.address && typeof item.address === 'object') {
    const fromAddr = formatLocationValue(item.address);
    if (fromAddr) return fromAddr;
  }

  return '';
};
