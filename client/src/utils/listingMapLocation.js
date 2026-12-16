export function parseListingPin(latitude, longitude) {
  if (latitude == null || longitude == null || String(latitude).trim() === '' || String(longitude).trim() === '') return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)
    ? { lat, lng } : null;
}

export function normalizeListingAddress(address) {
  const city = String(address?.city || '').trim();
  const locality = String(address?.locality || '').trim() || city;
  return {
    city,
    locality,
    state: String(address?.state || '').trim(),
    fullAddress: String(address?.fullAddress || '').trim(),
    pincode: String(address?.pincode || '').trim(),
  };
}

export function hasCompleteListingAddress(address) {
  const { city, locality, fullAddress, pincode } = normalizeListingAddress(address);
  return Boolean(city && locality && fullAddress && /^\d{6}$/.test(pincode));
}
