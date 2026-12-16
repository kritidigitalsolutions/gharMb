let pendingScript;

export function loadGoogleMaps() {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (pendingScript) return pendingScript;
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return Promise.reject(new Error('Google Maps is not configured. Ask your admin to add a Maps browser key.'));

  pendingScript = new Promise((resolve, reject) => {
    const callback = '__gharmbGoogleMapsReady';
    const script = document.createElement('script');
    const url = new URL('https://maps.googleapis.com/maps/api/js');
    url.search = new URLSearchParams({ key, v: 'quarterly', loading: 'async', callback, region: 'IN' });
    script.src = url.toString();
    script.async = true;
    const previousAuthFailure = window.gm_authFailure;
    const finish = (error) => {
      window.clearTimeout(timer);
      delete window[callback];
      if (error) {
        script.remove();
        reject(error);
      } else {
        resolve(window.google.maps);
      }
    };
    const timer = window.setTimeout(() => finish(new Error('Google Maps took too long to load. Close the picker and try again.')), 15000);
    window[callback] = () => finish();
    script.onerror = () => finish(new Error('Google Maps could not load. Check your connection and try again.'));
    window.gm_authFailure = () => {
      previousAuthFailure?.();
      window.dispatchEvent(new Event('gharmb:maps-auth-failed'));
      finish(new Error('Google Maps could not start. Check the browser key and its allowed website.'));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    pendingScript = undefined;
    throw error;
  });
  return pendingScript;
}
