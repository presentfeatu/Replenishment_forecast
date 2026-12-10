import { NextRequest, NextResponse } from "next/server";
import {
  CITY_PRESETS,
  fetchRealWeather,
  fetchRealWeatherByCoords,
  getNearbyCityPresets,
} from "@/lib/weatherService";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const latStr = searchParams.get("lat");
  const lonStr = searchParams.get("lon");
  const label = searchParams.get("label") || undefined;

  if (latStr !== null && lonStr !== null) {
    const lat = Number(latStr);
    const lon = Number(lonStr);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      const weather = await fetchRealWeatherByCoords(lat, lon, label);
      return NextResponse.json({
        weather,
        cities: getNearbyCityPresets(weather.latitude, weather.longitude, 7),
      });
    }
  }

  const city = searchParams.get("city") || "haikou";
  const weather = await fetchRealWeather(city);
  return NextResponse.json({
    weather,
    cities: getNearbyCityPresets(weather.latitude, weather.longitude, 7),
    allCitiesCount: CITY_PRESETS.length,
  });
}
