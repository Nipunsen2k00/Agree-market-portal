/**
 * Consumes the external Open-Meteo REST API (https://open-meteo.com, free, no API key).
 * Converts its JSON into a simpler format and adds farming advice.
 */
const axios = require('axios');
const ApiError = require('../utils/ApiError');
const { DISTRICTS } = require('../utils/districts');

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_MS = 10 * 60 * 1000; // cache each district for 10 minutes
const cache = new Map();

const WEATHER_CODES = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 80: 'Rain showers', 81: 'Rain showers',
  82: 'Violent rain showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail',
};

function farmingAdvice(daily, current) {
  const advice = [];
  const next3 = daily.slice(0, 3);
  const maxRain = Math.max(...next3.map((d) => d.rainMm));
  const maxTemp = Math.max(...daily.map((d) => d.maxTemp));
  const weekRain = daily.reduce((sum, d) => sum + d.rainMm, 0);

  if (maxRain >= 20) advice.push('Heavy rain expected in the next 3 days. Delay harvesting and fertilizer application, and check drainage.');
  else if (maxRain >= 5) advice.push('Some rain expected soon. Avoid spraying pesticides before rain.');
  else advice.push('Dry days ahead. Plan irrigation for water-sensitive crops.');

  if (maxTemp >= 33) advice.push('High temperatures this week. Water crops in the early morning or evening.');
  if (current && current.relative_humidity_2m >= 85 && weekRain >= 10) {
    advice.push('High humidity and rain: watch for fungal diseases (leaf spot, blight).');
  }

  // Best day for harvesting / spraying = the day with the least rain
  const best = daily.reduce((a, b) => (b.rainMm < a.rainMm ? b : a));
  advice.push(`Best day for harvesting or spraying: ${best.date} (${best.rainMm} mm rain expected).`);
  advice.push(`Total rain expected this week: ${Math.round(weekRain * 10) / 10} mm.`);
  return advice;
}

async function getWeather(district) {
  const coords = DISTRICTS[district];
  if (!coords) throw ApiError.notFound(`Unknown district "${district}"`);

  const cached = cache.get(district);
  if (cached && Date.now() - cached.time < CACHE_MS) return { ...cached.data, cached: true };

  let response;
  try {
    response = await axios.get(OPEN_METEO_URL, {
      timeout: 8000,
      params: {
        latitude: coords[0],
        longitude: coords[1],
        current: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code',
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code',
        timezone: 'Asia/Colombo',
        forecast_days: 7,
      },
    });
  } catch (err) {
    throw new ApiError(502, 'Weather service is unavailable right now', { cause: err.message });
  }

  const { current, daily } = response.data;
  const days = daily.time.map((date, i) => ({
    date,
    minTemp: daily.temperature_2m_min[i],
    maxTemp: daily.temperature_2m_max[i],
    rainMm: daily.precipitation_sum[i],
    condition: WEATHER_CODES[daily.weather_code[i]] || 'Unknown',
  }));

  const data = {
    district,
    source: 'Open-Meteo (open-meteo.com)',
    current: {
      temperature: current.temperature_2m,
      humidity: current.relative_humidity_2m,
      rainMm: current.precipitation,
      windSpeed: current.wind_speed_10m,
      condition: WEATHER_CODES[current.weather_code] || 'Unknown',
      time: current.time,
    },
    forecast: days,
    advice: farmingAdvice(days, current),
  };

  cache.set(district, { time: Date.now(), data });
  return { ...data, cached: false };
}

module.exports = { getWeather };
