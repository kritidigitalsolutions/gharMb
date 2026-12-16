import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LoaderCircle, MapPin, Search, X } from 'lucide-react';
import API from '../../api/api';
import { loadGoogleMaps } from '../../utils/googleMaps';
import { hasCompleteListingAddress, normalizeListingAddress, parseListingPin } from '../../utils/listingMapLocation';

const INDIA = { lat: 20.5937, lng: 78.9629 };
const boundsOf = (point) => point?.toJSON?.() || point;

const ProjectLocationPicker = ({ open, onClose, onSelect, latitude, longitude, locality, city, state, fullAddress, pincode }) => {
  const canvas = useRef(null);
  const mapRef = useRef(null);
  const lookup = useRef(null);
  const clearSelection = useRef(null);
  const generation = useRef(0);
  const reviewRequest = useRef(0);
  const [pin, setPin] = useState(null);
  const [address, setAddress] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [mapError, setMapError] = useState('');
  const [searchError, setSearchError] = useState('');
  const [addressError, setAddressError] = useState('');

  useEffect(() => {
    if (!open || !canvas.current) return;
    const current = ++generation.current;
    const valid = () => current === generation.current;
    let map;
    let marker;
    let mapClick;
    let markerDrag;
    let timer;
    const savedPin = parseListingPin(latitude, longitude);
    const savedAddress = normalizeListingAddress({ locality, city, state, fullAddress, pincode });
    setQuery(fullAddress || [locality, city].filter(Boolean).join(', '));
    setPin(savedPin);
    setAddress(savedPin && hasCompleteListingAddress(savedAddress) ? savedAddress : null);
    setLoading(true);
    setSearching(false);
    setResolving(false);
    setMapError('');
    setSearchError('');
    setAddressError('');
    const authFailure = () => {
      if (!valid()) return;
      setLoading(false);
      setMapError('Google Maps could not start. Check the browser key and its allowed website.');
    };
    window.addEventListener('gharmb:maps-auth-failed', authFailure);

    async function initialize() {
      try {
        const maps = await loadGoogleMaps();
        const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
          maps.importLibrary('maps'),
          maps.importLibrary('marker'),
        ]);
        if (!valid()) return;
        const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() || (import.meta.env.DEV ? 'DEMO_MAP_ID' : '');
        if (!mapId) throw new Error('Google Maps is missing a map ID. Ask your admin to configure it.');
        map = new Map(canvas.current, {
          center: savedPin || INDIA,
          zoom: savedPin ? 16 : 5,
          mapId,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          clickableIcons: false,
        });
        mapRef.current = map;
        marker = new AdvancedMarkerElement({ title: 'Listing location', gmpDraggable: true });
        if (savedPin) {
          marker.position = savedPin;
          marker.map = map;
        }
        clearSelection.current = () => {
          reviewRequest.current++;
          window.clearTimeout(timer);
          marker.map = null;
          setPin(null);
          setAddress(null);
          setAddressError('');
          setResolving(false);
        };
        lookup.current = (candidate) => {
          if (!valid()) return;
          const point = boundsOf(candidate);
          const selected = parseListingPin(point?.lat, point?.lng);
          if (!selected) return;
          const request = ++reviewRequest.current;
          window.clearTimeout(timer);
          marker.position = selected;
          marker.map = map;
          setPin(selected);
          setAddress(null);
          setAddressError('');
          setResolving(true);
          timer = window.setTimeout(async () => {
            try {
              const response = await API.post('/admin/projects/reverse-location', {
                latitude: selected.lat,
                longitude: selected.lng,
              });
              if (!valid() || request !== reviewRequest.current) return;
              const resolved = normalizeListingAddress(response.data?.data?.address);
              if (!hasCompleteListingAddress(resolved)) {
                setAddressError('No complete address and pincode found at this pin. Try a nearby point or retry.');
              } else {
                setAddress(resolved);
              }
            } catch {
              if (valid() && request === reviewRequest.current) setAddressError('Could not find the address. Retry or move the pin.');
            } finally {
              if (valid() && request === reviewRequest.current) setResolving(false);
            }
          }, 400);
        };
        mapClick = map.addListener('click', (event) => lookup.current?.(event.latLng));
        markerDrag = marker.addListener('dragend', () => lookup.current?.(marker.position));
        setLoading(false);
      } catch (error) {
        if (!valid()) return;
        setLoading(false);
        setMapError(error.message || 'Google Maps is unavailable.');
      }
    }
    initialize();
    return () => {
      generation.current++;
      window.clearTimeout(timer);
      window.removeEventListener('gharmb:maps-auth-failed', authFailure);
      mapClick?.remove();
      markerDrag?.remove();
      if (marker) marker.map = null;
      mapRef.current = null;
      lookup.current = null;
      clearSelection.current = null;
    };
  }, [open, latitude, longitude, locality, city, state, fullAddress, pincode]);

  const searchLocation = async (event) => {
    event.preventDefault();
    if (!query.trim() || !mapRef.current || mapError || searching) return;
    const current = generation.current;
    setSearching(true);
    setSearchError('');
    try {
      const response = await API.post('/admin/projects/resolve-location', { query: query.trim() });
      if (current !== generation.current || !mapRef.current) return;
      const coords = response.data?.data?.coordinates;
      const center = parseListingPin(coords?.[1], coords?.[0]);
      if (!center) throw new Error('Location not found');
      clearSelection.current?.();
      mapRef.current.setCenter(center);
      mapRef.current.setZoom(16);
    } catch {
      if (current === generation.current) setSearchError('Location not found. Try a nearby landmark or move the map to the site.');
    } finally {
      if (current === generation.current) setSearching(false);
    }
  };

  if (!open) return null;
  const canUse = pin && address && !loading && !mapError && !resolving;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="listing-map-title"
        className="flex h-dvh w-full min-w-0 flex-col overflow-y-auto overscroll-contain sm:h-[86dvh] sm:max-h-[850px] sm:max-w-4xl sm:rounded-2xl sm:border border-[var(--border)] bg-[var(--bg-surface)] shadow-2xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] px-3 pb-2 pt-[max(.75rem,env(safe-area-inset-top))] sm:p-4">
          <div>
            <h2 id="listing-map-title" className="text-sm font-bold text-[var(--text-primary)]">Choose location on Google Maps</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Find the area, then place the pin on the exact site.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--bg-muted)]" aria-label="Close map picker"><X size={18} /></button>
        </header>
        <form onSubmit={searchLocation} className="flex shrink-0 gap-2 border-b border-[var(--border)] p-3">
          <input aria-label="Search map" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a locality or landmark"
            disabled={loading || Boolean(mapError)} className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)] px-3 text-xs outline-none focus:border-brand" />
          <button type="submit" disabled={loading || Boolean(mapError) || searching || !query.trim()}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-3 sm:px-4 text-xs font-bold text-white disabled:opacity-50">
            {searching ? <LoaderCircle size={15} className="animate-spin" /> : <Search size={15} />} Search
          </button>
        </form>
        {searchError && <p role="alert" className="px-4 py-2 text-xs text-rose-500">{searchError}</p>}
        <div className="relative min-h-40 flex-1 bg-[var(--bg-muted)]">
          <div ref={canvas} aria-label="Listing map" className="absolute inset-0" />
          {(loading || mapError) && (
            <div role={mapError ? 'alert' : 'status'} className="absolute inset-0 grid place-items-center bg-[var(--bg-muted)] px-8 text-center text-xs text-[var(--text-muted)]">
              {mapError || 'Loading Google Maps…'}
            </div>
          )}
          {!loading && !mapError && (
            <button type="button" onClick={() => lookup.current?.(mapRef.current?.getCenter())}
              className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold shadow">
              Drop pin at map center
            </button>
          )}
        </div>
        <footer className="shrink-0 border-t border-[var(--border)] px-3 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 basis-full break-words text-xs text-[var(--text-muted)] sm:flex-1" aria-live="polite">
              {resolving ? 'Finding the address for this pin…' : address?.fullAddress || addressError || 'No location selected.'}
              {addressError && pin && <button type="button" onClick={() => lookup.current?.(pin)} className="ml-2 font-semibold text-brand">Retry address</button>}
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold">Cancel</button>
              <button type="button" disabled={!canUse} onClick={() => onSelect({ latitude: pin.lat, longitude: pin.lng, address })}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 sm:flex-initial rounded-xl bg-brand px-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                <MapPin size={14} /> Use this location
              </button>
            </div>
          </div>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="mt-2 inline-block text-[10px] text-[var(--text-muted)] underline">
            Address lookup © OpenStreetMap contributors
          </a>
        </footer>
      </section>
    </div>, document.body
  );
};

export default ProjectLocationPicker;
