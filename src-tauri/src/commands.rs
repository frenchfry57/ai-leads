use serde::{Deserialize, Serialize};
use std::time::Duration;
use url::Url;

/// Represents the user's current or fallback location.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Location {
    pub lat: f64,
    pub lng: f64,
}

/// Search for businesses or points of interest near the given coordinates
/// using the Nominatim OpenStreetMap API.
///
/// # Arguments
/// * `latitude` - The center latitude for the search.
/// * `longitude` - The center longitude for the search.
/// * `radius_km` - The search radius in kilometers (results are filtered by this).
/// * `category` - Optional category query string to filter results.
///
/// # Returns
/// A vector of `BusinessResult` sorted by proximity, or an error string.
#[tauri::command]
pub async fn search_businesses(
    latitude: f64,
    longitude: f64,
    radius_km: f64,
    category: String,
) -> Result<Vec<BusinessResult>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent("AI-Leads/1.0")
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let mut url = Url::parse("https://nominatim.openstreetmap.org/search")
        .map_err(|e| format!("Failed to parse Nominatim URL: {e}"))?;

    url.query_pairs_mut().append_pair("lat", &latitude.to_string());
    url.query_pairs_mut().append_pair("lon", &longitude.to_string());
    url.query_pairs_mut().append_pair("format", "json");
    url.query_pairs_mut().append_pair("addressdetails", "1");
    url.query_pairs_mut().append_pair("zoom", "15");
    url.query_pairs_mut().append_pair("limit", "50");

    if !category.is_empty() {
        url.query_pairs_mut().append_pair("q", &category);
    }

    let resp = client
        .get(url)
        .header("User-Agent", "AI-Leads/1.0")
        .send()
        .await
        .map_err(|e| format!("Request to Nominatim failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Nominatim API returned error status: {}",
            resp.status()
        ));
    }

    let nearby: Vec<serde_json::Value> = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse Nominatim response: {e}"))?;

    let mut results: Vec<BusinessResult> = nearby
        .iter()
        .filter_map(|item| {
            let lat: f64 = item["lat"].as_f64()?;
            let lon: f64 = item["lon"].as_f64()?;
            let display_name: &str = item["display_name"].as_str()?;
            let place_type: &str = item["type"].as_str().unwrap_or("business");

            let distance = haversine(latitude, longitude, lat, lon);

            if distance <= radius_km {
                Some(BusinessResult {
                    place_id: item["place_id"].as_str().unwrap_or("").to_string(),
                    name: display_name.to_string(),
                    business_type: place_type.to_string(),
                    latitude: lat,
                    longitude: lon,
                    distance,
                    address: display_name.to_string(),
                })
            } else {
                None
            }
        })
        .collect();

    results.sort_by(|a, b| a.distance.partial_cmp(&b.distance).unwrap());

    Ok(results)
}

/// Returns the user's current or fallback location.
/// This is a pass-through command — the frontend handles real geolocation.
/// Returns hardcoded NYC coords as a fallback when the frontend cannot provide location.
///
/// # Arguments
/// * `_use_fallback` - If true, returns hardcoded NYC coordinates. If false, returns an
///   error telling the frontend to use its own geolocation API.
///
/// # Returns
/// A `Location` with latitude and longitude, or an error string.
#[tauri::command]
pub async fn get_coordinates(use_fallback: bool) -> Result<Location, String> {
    if use_fallback {
        Ok(Location {
            lat: 40.7128,
            lng: -74.0060,
        })
    } else {
        Err(
            "Frontend should use the browser geolocation API to obtain coordinates. \
             Use use_fallback=true for a default location."
                .to_string(),
        )
    }
}

/// Represents a single business or point of interest found by a search.
#[derive(Debug, Serialize, Deserialize)]
pub struct BusinessResult {
    pub place_id: String,
    pub name: String,
    pub business_type: String,
    pub latitude: f64,
    pub longitude: f64,
    pub distance: f64,
    pub address: String,
}

/// Calculate the great-circle distance between two points on Earth
/// using the haversine formula. Returns distance in kilometers.
///
/// # Arguments
/// * `lat1` - Latitude of the first point in degrees.
/// * `lon1` - Longitude of the first point in degrees.
/// * `lat2` - Latitude of the second point in degrees.
/// * `lon2` - Longitude of the second point in degrees.
fn haversine(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64 {
    const R: f64 = 6371.0;
    let dlat = (lat2 - lat1).to_radians();
    let dlon = (lon2 - lon1).to_radians();
    let a = (dlat / 2.0).sin().powi(2)
        + lat1.to_radians().cos() * lat2.to_radians().cos() * (dlon / 2.0).sin().powi(2);
    2.0 * a.sqrt().atan2((1.0 - a).sqrt()) * R
}
