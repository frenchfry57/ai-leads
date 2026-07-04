export async function getGeolocation() {
  return new Promise(resolve => {
    if (!navigator.geolocation) resolve(null);
    navigator.geolocation.getCurrentPosition(
      pos => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      }),
      () => resolve(null),
      { timeout: 8000 }
    );
  });
}
