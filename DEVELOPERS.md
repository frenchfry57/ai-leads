# Developers Guide

This document explains the architecture, internals, and conventions of the AI Leads codebase so new developers can jump in quickly.

---

## Project Structure

```
ai-leads/
├── src/                    # Frontend (Vite)
│   ├── index.html          # Single HTML entry point
│   ├── css/
│   │   └── style.css       # Global styles, CSS custom properties, components
│   └── js/
│       └── app.js          # All application logic: UI rendering, search, events
├── src-tauri/              # Backend (Rust + Tauri)
│   ├── Cargo.toml          # Rust dependencies (tauri, serde, reqwest, url)
│   ├── tauri.conf.json     # App name, window size, CSP, frontend dist path
│   ├── build.rs            # Tauri build script
│   └── src/
│       ├── main.rs         # OS entry point; calls ai_leads::run()
│       ├── lib.rs          # Tauri Builder setup, invoke_handler, module imports
│       └── commands.rs     # #[tauri::command] functions
├── package.json            # npm scripts: dev, build, tauri
└── vite.config.js          # Vite config (esnext target, excludes @tauri-apps/api)
```

---

## How the Backend Works

### Architecture

The backend is a Tauri v2 application written in Rust. It runs alongside the Vite-served frontend and exposes **Rust functions** as callable commands over the Tauri IPC layer.

```
Browser/JS ──(invoke)──▶ Tauri Backend (Rust) ──(HTTP)──▶ Nominatim API
```

### Key files

| File              | Role                                                                 |
|-------------------|----------------------------------------------------------------------|
| `src-tauri/src/main.rs` | OS entry point. Sets `#![cfg_attr(..., windows_subsystem = "windows")]` so Windows builds don't show a console window. Calls `ai_leads::run()`. |
| `src-tauri/src/lib.rs`  | Builds the Tauri app. Registers Tauri commands via `invoke_handler` and launches the window with the Vite frontend. |
| `src-tauri/src/commands.rs` | Holds all `#[tauri::command]` async functions. Each function is callable from the frontend via `window.__TAURI__.core.invoke()`. |
| `src-tauri/Cargo.toml`  | Rust dependencies: `tauri`, `serde` (serialization), `serde_json` (JSON parsing), `reqwest` (HTTP client), `url` (URL building). |

### Data flow for `search_businesses`

1. **Frontend** calls `window.__TAURI__.core.invoke('search_businesses', { latitude, longitude, radius_km, category })`.
2. **Rust command** builds a query URL to `https://nominatim.openstreetmap.org/search` with the given parameters.
3. An HTTP GET request is made (with a 15-second timeout) and the JSON response is parsed.
4. Results are **filtered** by distance using the Haversine formula and only entries within `radius_km` are kept.
5. A `Vec<BusinessResult>` is returned to the frontend via Tauri's IPC.

### HTTP client configuration

- Timeout: 15 seconds
- User-Agent: `AI-Leads/1.0`
- No auth or API key needed (Nominatim is free)

---

## How the Frontend Works

### No framework — vanilla JS

The entire app is vanilla JavaScript. There is no React, Vue, or any other framework. This keeps the bundle tiny and the code easy to modify.

### Rendering model

The `renderApp(coords)` function in `src/js/app.js` is responsible for rendering the entire UI. It:

1. Sets `app.innerHTML` to a template string containing all HTML elements.
2. Attaches event listeners to interactive elements (search button, slider, category input).

This is a simple re-render model — every click rebuilds the DOM via `innerHTML`. It is fine for this app's scale (< 100 elements).

### Key components (`app.js`)

| Function               | Description                                                                 |
|------------------------|-----------------------------------------------------------------------------|
| `haversine(...)`       | Distance calculation between two lat/lng points (km). Shared with Rust.     |
| `escapeHtml(str)`      | Basic HTML escape to prevent XSS in user-facing text.                       |
| `getLocation()`        | Promisified `navigator.geolocation.getCurrentPosition`. Returns `DEFAULT_COORDS` on failure. |
| `searchBusinesses(...)`| Main search entry point. Tries Tauri command first, falls back to a direct Nominatim fetch. |
| `renderResults(...)`   | Takes raw results, sorts by distance, builds `<div>`s for each result card.  |
| `renderApp(coords)`    | Renders the full UI shell, wires up events, sets initial empty state.       |
| `main()`               | Entry point. Gets location, calls `renderApp`.                              |

### Fallback behavior

When **not** running inside a Tauri window (e.g., opened directly in a browser), `window.__TAURI__` is undefined. `searchBusinesses()` falls back to a direct `fetch()` to Nominatim, re-implements distance filtering in JS, and returns the same result shape. This makes the UI testable without `npm run tauri dev`.

### Design system (`style.css`)

All visual constants live in `:root` as CSS custom properties:

- **Colors**: `--color-black` through `--color-lightest`, plus `--color-bg`
- **Typography**: `--font-stack` (system fonts), `--font-mono` (monospace)
- **Spacing**: `--spacing-xs` through `--spacing-xxl`
- **Layout**: `--header-height`, `--footer-height`, `--max-width`

To change the look, modify the variables in `:root` — not the individual components.

---

## How to Add a New Tauri Command

Follow these steps:

### Step 1 — Define the command in `src-tauri/src/commands.rs`

```rust
#[derive(Debug, Serialize, Deserialize)]
pub struct MyNewOutput {
    pub result: String,
    pub count: i32,
}

#[tauri::command]
pub async fn my_new_command(
    input: String,
    threshold: f64,
) -> Result<MyNewOutput, String> {
    // your business logic here
    let output = MyNewOutput {
        result: "done".to_string(),
        count: 42,
    };
    Ok(output)
}
```

- Derive `Serialize` and `Deserialize` on all structs passed over IPC.
- Return `Result<T, String>` — Tauri automatically turns `Err(...)` into a rejected Promise on the JS side.
- Use `async fn` if you need to await an HTTP call or any async operation.

### Step 2 — Register the command in `src-tauri/src/lib.rs`

```rust
.invoke_handler(tauri::generate_handler![
    commands::search_businesses,
    commands::my_new_command,   // <-- add here
])
```

### Step 3 — Call from the frontend in `src/js/app.js`

```js
try {
    const result = await window.__TAURI__.core.invoke('my_new_command', {
        input: 'some text',
        threshold: 0.5,
    });
    console.log(result);
} catch (err) {
    console.error('Command failed:', err);
}
```

### Step 4 (optional) — Update `Cargo.toml`

If you need new Rust crates, add them under `[dependencies]`:

```toml
some-crate = "0.x"
```

Then run `cargo build` to download and compile the dependency.

---

## How to Add a New Frontend Feature

### 1. Add HTML elements

If the feature requires new markup, add it inside `renderApp()` in `src/js/app.js` where the template string is built, or dynamically via `document.createElement` + `appendChild`.

### 2. Add CSS

Add new CSS rules to `src/css/style.css`. For new components, follow the existing BEM naming convention used throughout:

```css
/* Existing pattern */
.search-panel__input { ... }
.result-card__address { ... }

/* New feature example */
.my-feature { ... }
.my-feature__title { ... }
.my-feature__value { ... }
```

### 3. Wire up JavaScript

In `renderApp()`, after `innerHTML` is set, attach listeners to the new elements. Example:

```js
// Inside renderApp(), after innerHTML assignment:
document.getElementById('my-feature-btn').addEventListener('click', () => {
    // handler logic
});
```

### 4. Test

- Run `npm run dev` to test in the browser (without Tauri).
- Run `npm run tauri dev` to test the full desktop experience.

---

## Code Conventions

- **Indentation**: 2 spaces, no tabs
- **Naming**: camelCase for JS functions/variables, UPPER_SNAKE_CASE for constants
- **CSS**: BEM-style (`block__element--modifier`)
- **Error handling**: Try/catch around async calls; user-facing errors are escaped with `escapeHtml()` before rendering into DOM
- **No frameworks**: Keep it vanilla whenever possible
- **No build tools for CSS**: Raw CSS with custom properties only

---

## Debugging

- **Tauri logs**: Open the Tauri devtools (Ctrl+Shift+I) to see Rust-side logs.
- **Frontend logs**: Browser devtools console shows `[AI Leads]` prefixed messages.
- **Network**: Monitor Network tab for Nominatim API calls.
