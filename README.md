# AI Leads

A modern Tauri desktop app for discovering and analyzing local business leads using geolocation data.

## Features

- **Business Discovery** — find nearby businesses using real-time geolocation data
- **Lead Analysis** — evaluate and prioritize leads based on location and contextual signals
- **Geolocation Integration** — leverage Nominatim API for reverse geocoding and address enrichment
- **Desktop-Native Performance** — lightweight, fast, and secure with Tauri's Rust backend

## Installation

```bash
npm install
npm run dev
```

## Tech Stack

| Layer     | Technology                        |
| --------- | --------------------------------- |
| Framework | Tauri v2                          |
| Backend   | Rust                              |
| Frontend  | Vanilla JavaScript                |
| Build Tool| Vite                              |
| Geocoding | Nominatim API (OpenStreetMap)     |

## Architecture

The app is built with modularity in mind. Each feature is encapsulated in its own module, making it easy to extend functionality, test in isolation, and maintain a clean codebase as the project grows.
