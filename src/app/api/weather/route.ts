import { NextRequest, NextResponse } from "next/server";
import { CITY_PRESETS, fetchRealWeather } from "@/lib/weatherService";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const city = searchParams.get("city") || "haikou";
  const weather = await fetchRealWeather(city);
  return NextResponse.json({ weather, cities: CITY_PRESETS });
}
