import type {
  DailyWeatherForecast,
  RealWeatherData,
  ScenarioKey,
} from "../types/inventory.ts";

export interface CityPreset {
  key: string;
  name: string;
  latitude: number;
  longitude: number;
}

export const CITY_PRESETS: CityPreset[] = [
  { key: "haikou", name: "海口（海南数据谷）", latitude: 20.044, longitude: 110.1999 },
  { key: "sanya", name: "三亚", latitude: 18.2528, longitude: 109.5119 },
  { key: "shenzhen", name: "深圳", latitude: 22.5431, longitude: 114.0579 },
  { key: "shanghai", name: "上海", latitude: 31.2304, longitude: 121.4737 },
  { key: "beijing", name: "北京", latitude: 39.9042, longitude: 116.4074 },
  { key: "hangzhou", name: "杭州", latitude: 30.2741, longitude: 120.1551 },
  { key: "chengdu", name: "成都", latitude: 30.5728, longitude: 104.0668 },
];

const WEEKDAYS_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function decodeWmoWeatherCode(code: number): string {
  if (code === 0) return "晴朗";
  if (code === 1 || code === 2) return "晴间多云";
  if (code === 3) return "阴天";
  if (code === 45 || code === 48) return "雾霾";
  if (code >= 51 && code <= 57) return "毛毛雨";
  if (code >= 61 && code <= 63) return "小到中雨";
  if (code >= 65 && code <= 67) return "大雨";
  if (code >= 71 && code <= 77) return "降雪";
  if (code >= 80 && code <= 81) return "阵雨";
  if (code >= 82 && code <= 99) return "暴雨 / 雷阵雨";
  return "多云";
}

export function mapWeatherToScenario(
  condition: string,
  precipitationMm: number,
  isWeekend: boolean
): ScenarioKey {
  if (/暴雨|大雨|雷阵雨/.test(condition) || precipitationMm >= 15) {
    return "storm_weekday";
  }
  if (isWeekend && !/雨/.test(condition)) {
    return "sunny_weekend";
  }
  return "normal_weekday";
}

function getLocalDateInfo(isoDate: string): { weekday: string; isWeekend: boolean } {
  const d = new Date(`${isoDate}T12:00:00+08:00`);
  const day = d.getDay();
  return {
    weekday: WEEKDAYS_ZH[day] || "工作日",
    isWeekend: day === 0 || day === 6,
  };
}

function buildFallbackWeather(city: CityPreset): RealWeatherData {
  const now = new Date();
  const daily: DailyWeatherForecast[] = [0, 1, 2].map((offset) => {
    const dt = new Date(now.getTime() + offset * 86400_000);
    const iso = dt.toISOString().slice(0, 10);
    const info = getLocalDateInfo(iso);
    return {
      date: iso,
      weekday: info.weekday,
      isWeekend: info.isWeekend,
      weatherCode: offset === 1 ? 2 : 1,
      condition: offset === 1 ? "晴间多云" : "晴朗",
      tempMax: 26 + offset,
      tempMin: 20,
      precipitationMm: 0,
      precipProb: 15,
    };
  });

  const today = daily[0];
  return {
    city: city.name,
    cityKey: city.key,
    latitude: city.latitude,
    longitude: city.longitude,
    fetchedAt: now.toISOString(),
    source: "local_fallback",
    currentTemp: 25,
    currentHumidity: 68,
    currentCondition: today.condition,
    todayDate: today.date,
    todayWeekday: today.weekday,
    isTodayWeekend: today.isWeekend,
    mappedScenario: mapWeatherToScenario(today.condition, 0, today.isWeekend),
    daily,
  };
}

async function reverseGeocodeLabel(lat: number, lon: number): Promise<string> {
  const fallback = `当前定位 (${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E)`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10&accept-language=zh-CN`,
      {
        signal: controller.signal,
        headers: { "User-Agent": "freshcast-replenish/1.0" },
        cache: "no-store",
      }
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        county?: string;
        state_district?: string;
        state?: string;
      };
    };
    const a = data?.address;
    if (!a) return fallback;
    const city = a.city || a.state || "";
    const district = a.county || a.town || a.state_district || "";
    if (city && district && city !== district) {
      return `${city} · ${district}`;
    }
    return city || district || fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRealWeatherByCoords(
  latitude: number,
  longitude: number,
  label?: string
): Promise<RealWeatherData> {
  const lat = Math.round(latitude * 10000) / 10000;
  const lon = Math.round(longitude * 10000) / 10000;
  const resolvedName =
    label && label.trim() ? label.trim() : await reverseGeocodeLabel(lat, lon);
  return fetchOpenMeteoForLocation({
    key: "geo",
    name: resolvedName,
    latitude: lat,
    longitude: lon,
  });
}

export async function fetchRealWeather(cityKey?: string): Promise<RealWeatherData> {
  const city =
    CITY_PRESETS.find((c) => c.key === (cityKey || "haikou").toLowerCase()) ||
    CITY_PRESETS[0];
  return fetchOpenMeteoForLocation(city);
}

async function fetchOpenMeteoForLocation(city: CityPreset): Promise<RealWeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}&current=temperature_2m,relative_humidity_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FShanghai&forecast_days=3`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
      };
      daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_sum?: number[];
        precipitation_probability_max?: number[];
      };
    };

    const times = json.daily?.time || [];
    if (times.length === 0) {
      throw new Error("Open-Meteo 返回空天气序列");
    }

    const daily: DailyWeatherForecast[] = times.slice(0, 3).map((dateStr, idx) => {
      const code = json.daily?.weather_code?.[idx] ?? 1;
      const info = getLocalDateInfo(dateStr);
      return {
        date: dateStr,
        weekday: info.weekday,
        isWeekend: info.isWeekend,
        weatherCode: code,
        condition: decodeWmoWeatherCode(code),
        tempMax: Math.round((json.daily?.temperature_2m_max?.[idx] ?? 25) * 10) / 10,
        tempMin: Math.round((json.daily?.temperature_2m_min?.[idx] ?? 19) * 10) / 10,
        precipitationMm:
          Math.round((json.daily?.precipitation_sum?.[idx] ?? 0) * 10) / 10,
        precipProb: Math.round(json.daily?.precipitation_probability_max?.[idx] ?? 0),
      };
    });

    const today = daily[0];
    const currentCode = json.current?.weather_code ?? today.weatherCode;
    const currentCondition = decodeWmoWeatherCode(currentCode);

    return {
      city: city.name,
      cityKey: city.key,
      latitude: city.latitude,
      longitude: city.longitude,
      fetchedAt: new Date().toISOString(),
      source: "open_meteo_live",
      currentTemp: Math.round((json.current?.temperature_2m ?? today.tempMax) * 10) / 10,
      currentHumidity: Math.round(json.current?.relative_humidity_2m ?? 65),
      currentCondition,
      todayDate: today.date,
      todayWeekday: today.weekday,
      isTodayWeekend: today.isWeekend,
      mappedScenario: mapWeatherToScenario(
        currentCondition,
        today.precipitationMm,
        today.isWeekend
      ),
      daily,
    };
  } catch {
    return buildFallbackWeather(city);
  } finally {
    clearTimeout(timer);
  }
}
