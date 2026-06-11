import type { Weather, WeatherType } from "../types";

export const weatherTypes: Weather[] = [
  {
    type: "sunny",
    name: "晴天",
    emoji: "☀️",
    customerRateModifier: 0.4,
    priceModifier: 0.1,
    description: "阳光明媚，逛街的人特别多",
  },
  {
    type: "cloudy",
    name: "多云",
    emoji: "⛅",
    customerRateModifier: 0,
    priceModifier: 0,
    description: "天气一般，客流量正常",
  },
  {
    type: "rainy",
    name: "雨天",
    emoji: "🌧️",
    customerRateModifier: -0.5,
    priceModifier: -0.1,
    description: "下雨了，街上人很少",
  },
];

export const getWeatherByType = (type: WeatherType): Weather => {
  return weatherTypes.find((w) => w.type === type) || weatherTypes[1];
};

export const getRandomWeather = (): Weather => {
  const weights = [0.4, 0.4, 0.2];
  const random = Math.random();
  let cumulative = 0;
  for (let i = 0; i < weatherTypes.length; i++) {
    cumulative += weights[i];
    if (random < cumulative) {
      return weatherTypes[i];
    }
  }
  return weatherTypes[1];
};
