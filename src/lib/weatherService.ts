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

export interface NearbyCityOption extends CityPreset {
  distanceKm: number;
}

export const CITY_PRESETS: CityPreset[] = [
  // 海南核心与周边点位
  { key: "haikou", name: "海口（海南数据谷）", latitude: 20.044, longitude: 110.1999 },
  { key: "haikou_guomao", name: "海口 · 国贸 / 龙华", latitude: 20.025, longitude: 110.319 },
  { key: "haikou_meilan", name: "海口 · 美兰 / 海甸岛", latitude: 20.068, longitude: 110.354 },
  { key: "chengmai", name: "澄迈 · 老城软件园", latitude: 19.969, longitude: 110.123 },
  { key: "wenchang", name: "文昌", latitude: 19.543, longitude: 110.798 },
  { key: "qionghai", name: "琼海 · 博鳌", latitude: 19.246, longitude: 110.466 },
  { key: "wanning", name: "万宁 · 日月湾", latitude: 18.795, longitude: 110.389 },
  { key: "danzhou", name: "儋州", latitude: 19.521, longitude: 109.581 },
  { key: "sanya", name: "三亚 · 市区 / 三亚湾", latitude: 18.2528, longitude: 109.5119 },
  { key: "sanya_haitang", name: "三亚 · 海棠湾", latitude: 18.374, longitude: 109.749 },
  // 珠三角核心与周边
  { key: "guangzhou_tianhe", name: "广州 · 天河 / 珠江新城", latitude: 23.1291, longitude: 113.3245 },
  { key: "guangzhou_panyu", name: "广州 · 番禺 / 大学城", latitude: 22.9377, longitude: 113.3842 },
  { key: "foshan", name: "佛山 · 禅城 / 顺德", latitude: 23.0215, longitude: 113.1214 },
  { key: "dongguan", name: "东莞 · 南城 / 松山湖", latitude: 22.927, longitude: 113.884 },
  { key: "shenzhen", name: "深圳 · 福田 / 罗湖", latitude: 22.5431, longitude: 114.0579 },
  { key: "shenzhen_nanshan", name: "深圳 · 南山 / 科技园", latitude: 22.5333, longitude: 113.9304 },
  { key: "shenzhen_baoan", name: "深圳 · 宝安 / 前海", latitude: 22.555, longitude: 113.8838 },
  { key: "zhuhai", name: "珠海 · 香洲", latitude: 22.2707, longitude: 113.5767 },
  { key: "zhongshan", name: "中山", latitude: 22.5176, longitude: 113.3928 },
  { key: "huizhou", name: "惠州", latitude: 23.1118, longitude: 114.4162 },
  { key: "nanning", name: "南宁", latitude: 22.817, longitude: 108.3665 },
  // 长三角核心与周边
  { key: "shanghai", name: "上海 · 浦东 / 陆家嘴", latitude: 31.2304, longitude: 121.505 },
  { key: "shanghai_xuhui", name: "上海 · 徐汇 / 静安", latitude: 31.1885, longitude: 121.4368 },
  { key: "suzhou", name: "苏州 · 工业园区", latitude: 31.319, longitude: 120.684 },
  { key: "wuxi", name: "无锡", latitude: 31.4912, longitude: 120.3119 },
  { key: "hangzhou", name: "杭州 · 西湖 / 拱墅", latitude: 30.2741, longitude: 120.1551 },
  { key: "hangzhou_binjiang", name: "杭州 · 滨江 / 钱江", latitude: 30.2084, longitude: 120.2119 },
  { key: "ningbo", name: "宁波", latitude: 29.8683, longitude: 121.544 },
  { key: "nanjing", name: "南京", latitude: 32.0603, longitude: 118.7969 },
  // 京津冀与北方
  { key: "beijing", name: "北京 · 朝阳 / CBD", latitude: 39.9219, longitude: 116.4435 },
  { key: "beijing_haidian", name: "北京 · 海淀 / 中关村", latitude: 39.9834, longitude: 116.3168 },
  { key: "tianjin", name: "天津", latitude: 39.0842, longitude: 117.2009 },
  { key: "shijiazhuang", name: "石家庄", latitude: 38.0428, longitude: 114.5149 },
  { key: "qingdao", name: "青岛", latitude: 36.0671, longitude: 120.3826 },
  { key: "shenyang", name: "沈阳", latitude: 41.8057, longitude: 123.4315 },
  // 西南 / 华中 / 东南
  { key: "chengdu", name: "成都 · 锦江 / 高新", latitude: 30.5728, longitude: 104.0668 },
  { key: "chongqing", name: "重庆 · 渝中 / 江北", latitude: 29.563, longitude: 106.5516 },
  { key: "wuhan", name: "武汉 · 武昌 / 光谷", latitude: 30.506, longitude: 114.405 },
  { key: "changsha", name: "长沙 · 五一 / 岳麓", latitude: 28.2282, longitude: 112.9388 },
  { key: "xian", name: "西安 · 高新 / 雁塔", latitude: 34.2305, longitude: 108.887 },
  { key: "zhengzhou", name: "郑州", latitude: 34.7466, longitude: 113.6253 },
  { key: "xiamen", name: "厦门 · 思明 / 湖里", latitude: 24.4798, longitude: 118.0894 },
  { key: "fuzhou", name: "福州", latitude: 26.0745, longitude: 119.2965 },
  { key: "kunming", name: "昆明", latitude: 25.0389, longitude: 102.7183 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * 根据给定经纬度返回距离最近的周边定位点（默认 7 个），按距离由近到远排序。
 */
export function getNearbyCityPresets(
  latitude: number,
  longitude: number,
  limit = 7
): NearbyCityOption[] {
  return CITY_PRESETS.map((preset) => ({
    ...preset,
    distanceKm: Math.round(haversineKm(latitude, longitude, preset.latitude, preset.longitude)),
  }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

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
