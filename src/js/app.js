import { getLocation, searchBusinesses, formatDistance, haversine } from './api.js';
import FeatureManager from '../modules/feature-system.js';

/** Escape special HTML characters in a string */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/** Render a single result as an HTML card string */
function renderCard(result) {
  const distance = result.distance != null ? formatDistance(result.distance) : '';
  return `
    <div class="result-card">
      <h3 class="result-card__name">${escapeHtml(result.name || result.display_name || 'Unknown')}</h3>
      <div class="result-card__type">${escapeHtml(result.business_type || result.type || '')}</div>
      <div class="result-card__address">${escapeHtml(result.address || '')}</div>
      ${distance ? `<div class="result-card__distance">${escapeHtml(distance)}</div>` : ''}
    </div>`;
}

/**
 * Build and render the full app shell via innerHTML.
 *
 * After writing the DOM structure it wires up the radius slider
 * display value and returns event handlers so the caller can
 * attach them to the search controls.
 */
function renderAppShell() {
  const app = document.getElementById('app');
  if (!app) return null;

  // Insert a spin keyframe so the loading indicator works
  if (!document.getElementById('global-spin')) {
    const style = document.createElement('style');
    style.id = 'global-spin';
    style.textContent = '@keyframes spin{to{transform:rotate(360deg)}}';
    document.head.appendChild(style);
  }

  app.innerHTML = `
<header>
  <div class="logo"><span class="logo-icon">AL</span> AI Leads</div>
  <span id="coords">--</span>
</header>
<div class="status-bar">Loading...</div>
<main>
  <section class="search-section">
    <h2>Businesses Near Me</h2>
    <div class="search-bar">
      <input id="category" type="text" placeholder="restaurant, cafe, shop, bar..." />
      <input type="range" id="radius" min="1" max="100" value="10" />
      <output id="radius-label">10 km</output>
      <button id="search-btn">Search</button>
    </div>
  </section>
  <div id="results"></div>
</main>
<footer>AI Leads v0.1</footer>`;

  // Wire radius slider live display
  const radiusInput = document.getElementById('radius');
  const radiusLabel = document.getElementById('radius-label');
  radiusInput.addEventListener('input', () => {
    radiusLabel.textContent = `${radiusInput.value} km`;
  });

  return { resultsContainer: document.getElementById('results') };
}

/**
 * Perform a business search using the active coords and current
 * category / radius values. Handles loading state and errors.
 */
async function performSearch(resultsContainer, coords) {
  const category = document.getElementById('category').value.trim();
  const radius = parseInt(document.getElementById('radius').value, 10);
  const btn = document.getElementById('search-btn');

  // --- loading state ---
  btn.disabled = true;
  btn.textContent = 'Searching...';
  document.querySelector('.status-bar').textContent = 'Searching...';
  resultsContainer.innerHTML =
    '<div class="results__empty" style="display:flex;align-items:center;justify-content:center;gap:8px;">' +
    '<span style="display:inline-block;width:16px;height:16px;border:2px solid #ddd;' +
    'border-top-color:#000;border-radius:0;animation:spin 0.5s linear infinite;"></span>' +
    'Searching...</div>';

  try {
    // Call the search API via the feature module
    const businesses = await FeatureManager.search(coords, category, radius);

    if (!businesses.length) {
      resultsContainer.innerHTML =
        '<div class="results__empty">No businesses found.</div>';
      document.querySelector('.status-bar').textContent = 'No results found';
      return;
    }

    resultsContainer.innerHTML = businesses.map(renderCard).join('');
    document.querySelector('.status-bar').textContent =
      `Found ${businesses.length} result${businesses.length !== 1 ? 's' : ''}`;
  } catch (err) {
    console.error('[AI Leads] Search error:', err);
    resultsContainer.innerHTML =
      '<div class="results__empty">Search failed: ' + escapeHtml(err.message) + '</div>';
    document.querySelector('.status-bar').textContent = 'Error';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Search';
  }
}

/** Entry-point: run when the DOM is ready */
async function main() {
  const { resultsContainer } = renderAppShell();

  const coords = await getLocation();
  document.getElementById('coords').textContent =
    `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;

  // Wire search button
  document.getElementById('search-btn').addEventListener('click', () => {
    performSearch(resultsContainer, coords);
  });

  // Wire Enter key in category input
  document.getElementById('category').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') performSearch(resultsContainer, coords);
  });
}

document.addEventListener('DOMContentLoaded', main);
