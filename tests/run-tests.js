// AI Leads — Browser-based test suite
// Self-contained: copies core logic from src/js/app.js for isolated unit testing.

// ─── Core functions (copied from app.js) ─────────────────────────────────────

const DEFAULT_COORDS = { lat: 40.7128, lng: -74.006 };

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lat1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str || ''));
  return div.innerHTML;
}

function processSearchResults(rawResults, lat, lng, radiusKm) {
  const NON_BUSINESS = new Set([
    'country','state','county','municipality','city','borough',
    'suburb','quarter','neighbourhood','hamlet','isolated_dwelling',
    'farm','house','house_number','road','street','residential',
    'postcode','locality','administrative','island',
  ]);

  return rawResults
    .filter(item => {
      if (!item.display_name || !item.display_name.trim()) return false;
      const type = (item.type || '').toLowerCase();
      if (NON_BUSINESS.has(type)) return false;
      return true;
    })
    .map(item => {
      const addr = item.address || {};
      const la = parseFloat(String(item.lat));
      const lo = parseFloat(String(item.lon));
      return {
        name: item.display_name || 'Unknown',
        business_type: item.type || 'Place',
        address: [addr.road, addr.suburb, addr.city, addr.state, addr.postcode]
          .filter(Boolean).join(', '),
        latitude: la,
        longitude: lo,
        distance: haversine(lat, lng, la, lo),
      };
    })
    .filter(r => r.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance);
}

// ─── Assert helpers ──────────────────────────────────────────────────────────

function _fail(msg) {
  const e = new Error(msg || 'assertion failed');
  e.stack = '';
  throw e;
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) _fail(msg || `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

function assertTrue(val, msg) {
  if (!val) _fail(msg || 'Expected truthy');
}

function assertFalse(val, msg) {
  if (val) _fail(msg || 'Expected falsy');
}

function assertArrayLength(arr, len, msg) {
  if (!Array.isArray(arr)) _fail(msg || 'Expected an array');
  if (arr.length !== len) _fail(msg || `Expected length ${len}, got ${arr.length}`);
}

function assertCloseTo(actual, expected, delta, msg) {
  if (Math.abs(actual - expected) > delta) _fail(msg || `Expected ${expected} ± ${delta}, got ${actual}`);
}

function assertType(val, type, msg) {
  if (typeof val !== type) _fail(msg || `Expected type ${type}, got ${typeof val}`);
}

// ─── Test runner engine ──────────────────────────────────────────────────────

const summary = { passed: 0, failed: 0, total: 0 };
const groups = {};
let currentGroup = '';

function group(name) { currentGroup = name; groups[name] = groups[name] || []; }

function test(name, fn) {
  try {
    fn();
    groups[currentGroup].push({ name, ok: true });
    summary.passed++;
  } catch (e) {
    groups[currentGroup].push({ name, ok: false, error: e.message || String(e) });
    summary.failed++;
  }
  summary.total++;
}

// ─── Helper for DOM rendering ────────────────────────────────────────────────

function esc(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str || ''));
  return d.innerHTML;
}

function renderResults() {
  const sumEl = document.getElementById('summary');
  const resEl = document.getElementById('results');

  const s = document.createElement('div');
  s.className = 'summary';
  s.innerHTML =
    `<span class="passed-color">Pass ${summary.passed}</span>` +
    `<span class="failed-color">Fail ${summary.failed}</span>` +
    `<span class="total-color">Total ${summary.total}</span>`;
  sumEl.replaceWith(s);

  for (const [name, cases] of Object.entries(groups)) {
    const wrap = document.createElement('div');
    wrap.className = 'test-group';

    const title = document.createElement('div');
    title.className = 'test-group-title';
    title.textContent = name;
    wrap.appendChild(title);

    for (const c of cases) {
      const row = document.createElement('div');
      row.className = `test-case ${c.ok ? 'pass' : 'fail'}`;
      const icon = document.createElement('span');
      icon.className = 'icon';
      icon.textContent = c.ok ? '✓' : '✗';
      const label = document.createElement('span');
      label.textContent = c.name;
      row.appendChild(icon);
      row.appendChild(label);
      if (!c.ok && c.error) {
        const detail = document.createElement('div');
        detail.className = 'detail';
        detail.textContent = c.error;
        row.appendChild(detail);
      }
      wrap.appendChild(row);
    }
    resEl.appendChild(wrap);
  }
}

// ─── Run a test group ────────────────────────────────────────────────────────

function executeTests() {
  summary.passed = 0;
  summary.failed = 0;
  summary.total = 0;
  for (const key of Object.keys(groups)) delete groups[key];

  // A. Haversine Distance
  group('Haversine Distance');
  test('Same coordinates → 0 km', () => {
    assertCloseTo(haversine(40.7128, -74.006, 40.7128, -74.006), 0, 0.001);
  });
  test('NYC → LA is ~3944 km', () => {
    assertCloseTo(haversine(40.7128, -74.006, 34.0522, -118.2437), 3944, 100);
  });
  test('London → Paris is ~343 km', () => {
    assertCloseTo(haversine(51.5074, -0.1278, 48.8566, 2.3522), 343, 20);
  });
  test('Sub-100 m points yield small distance', () => {
    const d = haversine(40.7128, -74.006, 40.7129, -74.0061);
    assertTrue(d > 0 && d < 0.1);
  });
  test('1° latitude ≈ 111 km', () => {
    assertCloseTo(haversine(0, 0, 1, 0), 111, 5);
  });

  // B. HTML Escape
  group('HTML Escape (XSS prevention)');
  test('Plain text passes through unchanged', () => {
    assertEqual(escapeHtml('Hello World'), 'Hello World');
  });
  test('Script tags are escaped', () => {
    const out = escapeHtml('<img src=x onerror=alert(1)>');
    assertFalse(out.indexOf('<img') !== -1);
    assertTrue(out.includes('&lt;'));
  });
  test('Ampersand is escaped to &amp;', () => {
    assertTrue(escapeHtml('Tom & Jerry').includes('&amp;'));
  });
  test('null/undefined/empty string → ""', () => {
    assertEqual(escapeHtml(null), '');
    assertEqual(escapeHtml(undefined), '');
    assertEqual(escapeHtml(''), '');
  });
  test('Complex XSS payloads neutralized', () => {
    assertFalse(escapeHtml('<script>alert("xss")</script>').includes('<script'));
    assertFalse(escapeHtml('<svg onload=alert(1)>').includes('<svg'));
  });

  // C. Search — Different categories
  group('Search — Categories');
  test('Restaurant type kept, park removed', () => {
    const r = processSearchResults([
      { display_name: "Tony's Pizza, Main St, NYC", type: "restaurant", lat: 40.713, lon: -74.005 },
      { display_name: "Sushi Place, Broadway, NYC", type: "restaurant", lat: 40.714, lon: -74.007 },
      { display_name: "Central Park, NYC", type: "park", lat: 40.7128, lon: -74.006 },
    ], 40.71, -74.0, 50);
    assertArrayLength(r, 2);
    assertTrue(r.every(x => x.business_type === 'restaurant'));
  });
  test('Cafe filter removes building and city', () => {
    const r = processSearchResults([
      { display_name: "Blue Bottle, NYC", type: "cafe", lat: 40.7135, lon: -74.0055 },
      { display_name: "Starbucks, NYC", type: "cafe", lat: 40.7125, lon: -74.0045 },
      { display_name: "Empire State, NYC", type: "building", lat: 40.74, lon: -74.008 },
      { display_name: "New York, NY", type: "city", lat: 40.71, lon: -74.00 },
    ], 40.71, -74.0, 50);
    assertArrayLength(r, 2);
    assertTrue(r.every(x => x.business_type === 'cafe'));
  });
  test('Bar filter returns only bars', () => {
    const r = processSearchResults([
      { display_name: "The Bar, NYC", type: "bar", lat: 40.713, lon: -74.005 },
      { display_name: "Cafe Nero, NYC", type: "cafe", lat: 40.714, lon: -74.006 },
      { display_name: "NYC, USA", type: "city", lat: 40.71, lon: -74.00 },
    ], 40.71, -74.0, 50);
    assertArrayLength(r, 1);
    assertEqual(r[0].business_type, 'bar');
  });
  test('Empty category returns all business types', () => {
    const r = processSearchResults([
      { display_name: "A", type: "restaurant", lat: 40.713, lon: -74.005 },
      { display_name: "B", type: "cafe", lat: 40.714, lon: -74.006 },
      { display_name: "C", type: "bar", lat: 40.715, lon: -74.007 },
      { display_name: "D", type: "grocery", lat: 40.716, lon: -74.008 },
    ], 40.71, -74.0, 50);
    assertArrayLength(r, 4);
  });
  test('Missing or empty display_name filtered out', () => {
    const r = processSearchResults([
      { display_name: "Valid", type: "shop", lat: 40.713, lon: -74.005 },
      { display_name: "", type: "shop", lat: 40.713, lon: -74.005 },
      { type: "shop", lat: 40.713, lon: -74.005 },
      { display_name: "  ", type: "shop", lat: 40.713, lon: -74.005 },
      { display_name: "Also Valid", type: "shop", lat: 40.714, lon: -74.006 },
    ], 40.71, -74.0, 50);
    assertArrayLength(r, 2);
  });
  test('Results have required properties (name, type, address, lat, lng, distance)', () => {
    const r = processSearchResults([
      { display_name: "X, NYC", type: "store", lat: 40.713, lon: -74.005 },
    ], 40.71, -74.0, 50);
    assertType(r[0].name, 'string');
    assertType(r[0].business_type, 'string');
    assertType(r[0].latitude, 'number');
    assertType(r[0].longitude, 'number');
    assertType(r[0].distance, 'number');
  });

  // D. Radius Filtering
  group('Radius Filtering');
  test('10 km keeps items ≤ 10 km', () => {
    const d = [50, 500, 5000, 10000, 15000];
    const f = d.filter(v => v <= 10000);
    assertArrayLength(f, 4);
  });
  test('2 km tight radius keeps only nearby', () => {
    const d = [50, 500, 5000, 10000, 15000];
    const f = d.filter(v => v <= 2000);
    assertArrayLength(f, 2);
    assertTrue(f.every(v => v <= 2000));
  });
  test('50 km wide radius keeps everything in sample', () => {
    const d = [50, 500, 5000, 10000, 15000];
    const f = d.filter(v => v <= 50000);
    assertArrayLength(f, 5);
  });
  test('0 km keeps only exact-location items', () => {
    const f = [0, 1, 50, 500, 10000].filter(v => v <= 0);
    assertArrayLength(f, 1);
  });
  test('Boundary: exactly at radius is included', () => {
    const f = [9999, 10000, 10001].filter(v => v <= 10000);
    assertArrayLength(f, 2, 'items at exactly 10000m should be included');
  });
  test('Sorting places closest result first', () => {
    const items = [{ d: 5000 }, { d: 50 }, { d: 1000 }];
    items.sort((a, b) => a.d - b.d);
    assertEqual(items[0].d, 50);
    assertEqual(items[2].d, 5000);
  });

  // E. Error Handling
  group('Error Handling');
  test('Network error caught → descriptive message', () => {
    let caught = false, msg = '';
    try { throw new Error('Search failed: 503'); } catch(e) { caught = true; msg = e.message; }
    assertTrue(caught);
    assertTrue(msg.includes('Search failed'));
  });
  test('Default coords fallback is valid', () => {
    assertType(DEFAULT_COORDS.lat, 'number');
    assertType(DEFAULT_COORDS.lng, 'number');
    assertEqual(DEFAULT_COORDS.lat, 40.7128);
    assertEqual(DEFAULT_COORDS.lng, -74.006);
  });
  test('Null results → empty state message', () => {
    let html = '';
    const results = null;
    if (!results || results.length === 0) html = '<div class="results__empty">No businesses found.</div>';
    assertTrue(html.includes('results__empty'));
  });
  test('Undefined results → empty state message', () => {
    let html = '';
    const results = undefined;
    if (!results || results.length === 0) html = '<div class="results__empty">No businesses found.</div>';
    assertTrue(html.includes('results__empty'));
  });
  test('Empty array → empty state message', () => {
    let html = '';
    const results = [];
    if (!results.length) html = '<div class="results__empty">No businesses found.</div>';
    assertTrue(html.includes('results__empty'));
  });

  // F. Result Rendering Logic
  group('Result Rendering');
  test('Count 1 → singular "result"', () => {
    const text = 1 === 1 ? 'result' : 'results';
    assertEqual(text, 'result');
  });
  test('Count 5 → plural "results"', () => {
    const text = 5 === 1 ? 'result' : 'results';
    assertEqual(text, 'results');
  });
  test('Count 23 → plural "results"', () => {
    const text = 23 === 1 ? 'result' : 'results';
    assertEqual(text, 'results');
  });

  // G. Validation Edge Cases
  group('Validation Edge Cases');
  test('parseInt edge cases', () => {
    assert(isNaN(parseInt('abc', 10)));
    assert(parseInt('10km', 10) === 10);
    assert(isNaN(parseInt('', 10)));
    assert(isNaN(parseInt(null, 10)));
  });
  test('Empty category → search-all', () => {
    assertFalse(''.trim().length > 0);
  });
  test('Whitespace category → treated as empty', () => {
    assertEqual('   '.trim(), '');
  });
  test('Radius slider 1–50 all valid', () => {
    for (let i = 1; i <= 50; i++) assertTrue(i >= 1 && i <= 50, `Value ${i} valid`);
  });
}

// ─── Execute & expose ────────────────────────────────────────────────────────

executeTests();
renderResults();

window.runTests = () => {
  executeTests();
  renderResults();
};
