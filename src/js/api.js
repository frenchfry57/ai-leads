const NOMINATIM_API = 'https://nominatim.openstreetmap.org/search';
const DEFAULT_COORDS = { lat: 40.7128, lng: -74.006 };

// Haversine distance formula
export function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c / 1000; // Distance in km
}

// Get user location via browser geolocation API
export async function getLocation() {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(DEFAULT_COORDS);
    navigator.geolocation.getCurrentPosition(
      pos =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      () => resolve(DEFAULT_COORDS)
    );
  });
}

// Search businesses through Tauri backend
export async function searchBusinesses(lat, lon, category, radius) {
  if (window.__TAURI__?.core?.invoke) {
    return await window.__TAURI__.core.invoke('search_businesses', {
      lat,
      lon,
      category,
      radius,
    });
  }
  // Fallback: direct Nominatim API call
  const url = `${NOMINATIM_API}?lat=${lat}&lon=${lon}&format=json&addressdetails=1&zoom=15&limit=50&q=${category}`;
  const resp = await fetch(url, { headers: { Accept: 'application/json' } });
  const data = await resp.json();
  return data.map(item => ({
    place_id: item.place_id,
    name: item.display_name,
    business_type: item.type,
    latitude: parseFloat(item.lat),
    longitude: parseFloat(item.lon),
    distance: haversine(
      lat,
      lon,
      parseFloat(item.lat),
      parseFloat(item.lon)
    ),
    address: item.address || '',
  }));
}

// format distance for display
export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)}m`;
  return `${km.toFixed(1)}km`;
}
