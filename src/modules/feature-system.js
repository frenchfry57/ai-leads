import { getLocation, searchBusinesses, formatDistance, haversine } from '../js/api.js';

/**
 * FeatureManager - Module-based feature manager for AI Leads.
 * Handles modular features (currently: Locations/Geolocation).
 */

const FEATURE_STATE = {
  coords: null,
  available: false,
};

/**
 * Get business locations from the user's current position.
 * Uses browser geolocation API with fallback to default coordinates.
 */
async function getLocations() {
  try {
    const loc = await getLocation();
    FEATURE_STATE.coords = loc;
    FEATURE_STATE.available = true;
    return loc;
  } catch (err) {
    console.warn('[FeatureSystem] Location unavailable:', err.message);
    FEATURE_STATE.available = false;
    return FEATURE_STATE.coords;
  }
}

/**
 * Search businesses near the specified coordinates.
 * Enriches results with Haversine distance calculations and sorts by proximity.
 */
async function search(coords, category, radiusKm) {
  if (!coords) {
    coords = FEATURE_STATE.coords;
  }
  if (!coords) {
    throw new Error('Geolocation not available. Please enable location services.');
  }

  const rawResults = await searchBusinesses(coords.lat, coords.lng, category, radiusKm);

  // Enrich each result with a computed distance from search origin
  const enriched = rawResults.map((item) => {
    if (item.distance == null) {
      item.distance = haversine(coords.lat, coords.lng, item.latitude, item.longitude);
    }
    return item;
  });

  // Sort by closest first
  enriched.sort((a, b) => a.distance - b.distance);

  return enriched;
}

/**
 * Format coordinates for display in the header.
 */
function formatCoords(coords) {
  if (!coords) return '--, --';
  return `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;
}

/**
 * Get the current location state (availability + cached coords).
 */
function getLocationState() {
  return { ...FEATURE_STATE };
}

export default {
  getLocations,
  search,
  formatCoords,
  getLocationState,
};
