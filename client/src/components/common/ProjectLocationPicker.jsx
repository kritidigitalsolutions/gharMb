import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LoaderCircle, MapPin, Search, X } from 'lucide-react';
import API from '../../api/api';

const toCoordinate = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const ProjectLocationPicker = ({
  open,
  onClose,
  onSelect,
  latitude,
  longitude,
  locality,
  city,
  fullAddress,
  pincode,
}) => {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const addressLookupTimerRef = useRef(null);
  const addressRequestIdRef = useRef(0);
  const [selectedCoordinates, setSelectedCoordinates] = useState(null);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isAddressLoading, setIsAddressLoading] = useState(false);
  const [addressLookupError, setAddressLookupError] = useState('');
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    if (!open || !mapElementRef.current) return undefined;

    let cancelled = false;
    const savedLat = toCoordinate(latitude);
    const savedLng = toCoordinate(longitude);
    const hasSavedCoordinates = savedLat !== null && savedLng !== null && (savedLat !== 0 || savedLng !== 0);
    const startingPoint = hasSavedCoordinates ? [savedLat, savedLng] : [20.5937, 78.9629];
    const map = L.map(mapElementRef.current, { zoomControl: true }).setView(startingPoint, hasSavedCoordinates ? 16 : 5);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const markerIcon = L.divIcon({
      className: '',
      html: '<div style="width:30px;height:30px;border:3px solid #fff;border-radius:50% 50% 50% 0;background:#ff5a3c;transform:rotate(-45deg);box-shadow:0 2px 8px #0005"></div>',
      iconSize: [30, 30],
      iconAnchor: [15, 30],
    });

    const updateSelectedPoint = (point) => {
      markerRef.current?.setLatLng(point);
      setSelectedCoordinates({ latitude: point.lat, longitude: point.lng });
      setSelectedAddress(null);
      setAddressLookupError('');
      setIsAddressLoading(true);

      const requestId = ++addressRequestIdRef.current;
      window.clearTimeout(addressLookupTimerRef.current);
      addressLookupTimerRef.current = window.setTimeout(async () => {
        try {
          const response = await API.post('/admin/projects/reverse-location', {
            latitude: point.lat,
            longitude: point.lng,
          });
          if (requestId !== addressRequestIdRef.current) return;
          const address = response?.data?.data?.address || null;
          setSelectedAddress(address);
          if (!address?.fullAddress) setAddressLookupError('Address details are unavailable for this point.');
        } catch (_) {
          if (requestId === addressRequestIdRef.current) {
            setAddressLookupError('Could not look up the address for this point.');
          }
        } finally {
          if (requestId === addressRequestIdRef.current) setIsAddressLoading(false);
        }
      }, 500);
    };

    const marker = L.marker(startingPoint, { draggable: true, icon: markerIcon }).addTo(map);
    markerRef.current = marker;
    marker.on('dragend', () => updateSelectedPoint(marker.getLatLng()));
    map.on('click', (event) => updateSelectedPoint(event.latlng));

    if (hasSavedCoordinates) {
      updateSelectedPoint(L.latLng(savedLat, savedLng));
    } else {
      setSelectedCoordinates(null);
      API.post('/admin/projects/resolve-location', { locality, city, fullAddress, pincode })
        .then((response) => {
          if (cancelled) return;
          const coordinates = response?.data?.data?.coordinates;
          const resolvedLng = toCoordinate(coordinates?.[0]);
          const resolvedLat = toCoordinate(coordinates?.[1]);
          if (resolvedLat === null || resolvedLng === null) return;
          const point = L.latLng(resolvedLat, resolvedLng);
          map.setView(point, 16);
          updateSelectedPoint(point);
        })
        .catch(() => {
          if (!cancelled) setSearchError('Address lookup failed. Search for the location or move the pin manually.');
        });
    }

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 100);
    return () => {
      cancelled = true;
      window.clearTimeout(resizeTimer);
      window.clearTimeout(addressLookupTimerRef.current);
      addressRequestIdRef.current += 1;
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [open, latitude, longitude, locality, city, fullAddress, pincode]);

  useEffect(() => {
    if (!open) return;
    setSearchQuery([fullAddress, locality, city, pincode].filter(Boolean).join(', '));
    setSearchError('');
  }, [open, fullAddress, locality, city, pincode]);

  const searchLocation = async (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query || !mapRef.current) return;

    setIsSearching(true);
    setSearchError('');
    try {
      const response = await API.post('/admin/projects/resolve-location', {
        locality: query,
        city: query,
        fullAddress: query,
      });
      const coordinates = response?.data?.data?.coordinates;
      const resolvedLng = toCoordinate(coordinates?.[0]);
      const resolvedLat = toCoordinate(coordinates?.[1]);
      if (resolvedLat === null || resolvedLng === null) {
        throw new Error('No location found');
      }

      const point = L.latLng(resolvedLat, resolvedLng);
      mapRef.current.setView(point, 17);
      markerRef.current?.setLatLng(point);
      const map = mapRef.current;
      if (map) {
        map.fire('click', { latlng: point });
      }
    } catch {
      setSearchError('Location search failed. Try a fuller address or place the pin manually.');
    } finally {
      setIsSearching(false);
    }
  };

  const confirmSelectedLocation = async () => {
    if (!selectedCoordinates || isResolvingAddress) return;

    setIsResolvingAddress(true);
    let address = selectedAddress;
    if (!address) {
      try {
        const response = await API.post('/admin/projects/reverse-location', selectedCoordinates);
        address = response?.data?.data?.address || null;
      } catch (_) {
        // Keep the selected coordinates usable even when reverse geocoding is unavailable.
      }
    }

    onSelect({ ...selectedCoordinates, address });
    setIsResolvingAddress(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !isResolvingAddress) onClose(); }}
    >
      <section className="flex h-[88vh] max-h-[900px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-2xl">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border)] p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Choose project location</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Search the address, then click the map or drag the pin to the exact site.</p>
          </div>
          <button type="button" onClick={onClose} disabled={isResolvingAddress} className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] disabled:opacity-50" aria-label="Close map picker">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={searchLocation} className="flex shrink-0 gap-2 border-b border-[var(--border)] p-3 sm:p-4">
          <div className="relative min-w-0 flex-1">
            <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search address, locality, or landmark"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/50 pl-9 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-brand"
            />
          </div>
          <button type="submit" disabled={isSearching || !searchQuery.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-3 text-xs font-bold text-white disabled:opacity-50">
            {isSearching ? <LoaderCircle size={15} className="animate-spin" /> : <Search size={15} />}
            <span className="hidden sm:inline">Search</span>
          </button>
        </form>

        {searchError && <p className="px-4 pt-2 text-xs text-rose-500">{searchError}</p>}
        <div ref={mapElementRef} className="min-h-0 flex-1 bg-slate-100" />

        <footer className="flex shrink-0 flex-col gap-3 border-t border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-[11px] text-[var(--text-muted)]">
            {selectedCoordinates ? (
              <>
                <div className="max-w-2xl break-words font-semibold text-[var(--text-primary)]">
                  {isAddressLoading ? 'Finding selected address...' : (selectedAddress?.fullAddress || addressLookupError || 'Address not available for this point.')}
                </div>
                <div className="mt-1 font-mono text-[10px]">
                  Latitude: {selectedCoordinates.latitude.toFixed(6)} <span className="mx-1">•</span>
                  Longitude: {selectedCoordinates.longitude.toFixed(6)}
                </div>
              </>
            ) : 'Search for the project address or select a point on the map.'}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={isResolvingAddress} className="h-9 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">Cancel</button>
            <button
              type="button"
              disabled={!selectedCoordinates || isResolvingAddress}
              onClick={confirmSelectedLocation}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isResolvingAddress && <LoaderCircle size={14} className="animate-spin" />}
              {isResolvingAddress ? 'Finding address...' : 'Use this location'}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
};

export default ProjectLocationPicker;
