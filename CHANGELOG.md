# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/)

## [1.0.0] - 2025-07-04

### Initial Release

#### Added
- AI-powered local business discovery with geolocation-based search
- Tauri v2 desktop wrapper with native Rust backend
- Nominatim (OpenStreetMap) search with radius-filtered results
- Haversine distance calculation in both frontend (JS) and backend (Rust)
- Category-based business filtering (e.g. "Restaurant", "Cafe")
- Configurable search radius (1-50 km) with range slider
- Responsive UI with editorial dark/white aesthetic
- Optimistic DOM updates for search results rendering
- API caching layer with configurable TTL for geolocation and search results
- Debounced category input for auto-search
- Web fallback path for search when running outside Tauri (browser mode)
- Tauri command `search_businesses` for native API calls with 15s timeout
- CSP header for secure content loading
- Keyboard support (Enter to search from category field)
- Loading states with spinner animation and status updates
- Error handling with graceful fallback and user-facing error messages
- Cached location indicator to reduce redundant geolocation prompts

#### Tech Stack
- **Frontend**: Vanilla JS (ES modules), CSS custom properties, responsive design
- **Backend**: Tauri v2, Rust, reqwest, serde, url
- **CSS**: System font stack, hardware-accelerated, dark/light monochrome palette
- **Bundler**: Vite
