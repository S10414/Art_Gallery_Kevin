// SolarController：依當地時間算出太陽方向、色溫、天空顏色與夜晚程度。
// 簡化的太陽軌跡：06:00 日出、18:30 日落、12:15 最高 70°；方位從東南掃過正南到西南。
// 展廳左牆（-X）朝南，所以正午的太陽在 -X 方向、偏東時在 +Z、偏西時在 -Z。
import * as THREE from 'three';

const SUNRISE = 6, SUNSET = 18.5, EL_MAX = 70, AZ_MAX = 45;
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rad = THREE.MathUtils.degToRad;

// 色溫 → RGB（0–1），Tanner Helland 的近似公式
export function kelvin(K) {
  const t = K / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = v => Math.min(Math.max(v, 0), 255) / 255;
  return [c(r), c(g), c(b)];
}
// 天空的天頂／地平線顏色（sRGB 十六進位）
const SKY = {
  day:   { zen: 0x2f6fcf, hor: 0xbfd9f2 },   // 正午：飽和的蔚藍
  dawn:  { zen: 0x6c8cc6, hor: 0xf3c2a6 },   // 清晨：淡粉橘的地平線
  dusk:  { zen: 0x4a3a7a, hor: 0xe2683f },   // 黃昏：紫紅漸層
  night: { zen: 0x081226, hor: 0x1b2a4c }    // 夜晚：深藍
};
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const MOON_DIR = new THREE.Vector3(-0.55, 0.72, -0.42).normalize();

// hour：0–24 的小數。回傳這個時間點的光照狀態
export function solarState(hour) {
  hour = ((hour % 24) + 24) % 24;
  const am = hour < (SUNRISE + SUNSET) / 2;
  let el, az;
  if (hour >= SUNRISE && hour <= SUNSET) {
    const t = (hour - SUNRISE) / (SUNSET - SUNRISE);
    el = EL_MAX * Math.sin(Math.PI * t);
    az = lerp(-AZ_MAX, AZ_MAX, t); // 負＝偏東，正＝偏西
  } else {
    const hs = (hour - SUNSET + 24) % 24, len = 24 - (SUNSET - SUNRISE);
    el = -28 * Math.sin(Math.PI * hs / len);
    az = 0;
  }
  // toSun：從場景指向太陽；L：光線行進方向（照進展廳時 L.x > 0、L.y < 0）
  const ce = Math.cos(rad(el));
  const toSun = new THREE.Vector3(-ce * Math.cos(rad(az)), Math.sin(rad(el)), -ce * Math.sin(rad(az))).normalize();
  const L = toSun.clone().negate();

  const night = smooth(4, -6, el);                    // 0 白天 → 1 夜晚
  const high = smooth(6, 40, el);                     // 太陽夠高時色溫趨近正午白光
  const K = lerp(am ? 3200 : 2400, 5600, high);       // 清晨金黃 3200 K、黃昏琥珀 2400 K、正午 5600 K
  const sunRGB = kelvin(K), moonRGB = kelvin(8000).map(v => v * 0.85);
  const low = am ? SKY.dawn : SKY.dusk, dayMix = smooth(3, 35, el);
  const zenith = mixHex(low.zen, SKY.day.zen, dayMix).lerp(new THREE.Color(SKY.night.zen), night);
  const horizon = mixHex(low.hor, SKY.day.hor, dayMix).lerp(new THREE.Color(SKY.night.hor), night);
  // 畫作洗牆燈：黃昏開始補到 30%，入夜 100%
  const wash = Math.max(night, am ? 0 : 0.3 * smooth(20, 5, el));
  return {
    hour, elevation: el, azimuth: az, am, toSun, L, night, wash,
    light: el > 0 ? toSun : MOON_DIR,                   // 投影陰影用的方向（夜裡是月光）
    sunRGB, moonRGB, kelvin: K,
    sunStrength: smooth(0, 10, el),                     // 直射光強度 0–1
    patch: smooth(1.5, 10, el),                         // 室內地上光斑的強度
    zenith, horizon,
    outdoorExposure: lerp(1, lerp(1, 0.85, smooth(10, 50, el)), 1 - night)
  };
}

// 時間來源：當地時間（每分鐘更新），或網址 ?time=17.5、時間滑桿指定的時間
export function createSolarController() {
  const listeners = new Set();
  const q = new URLSearchParams(location.search).get('time');
  let override = q !== null && q !== '' && isFinite(+q) ? ((+q % 24) + 24) % 24 : null;
  const now = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  let state = solarState(override ?? now());
  const emit = () => listeners.forEach(fn => fn(state));
  setInterval(() => { if (override === null) { state = solarState(now()); emit(); } }, 60000);
  return {
    get state() { return state; },
    get live() { return override === null; },
    setTime(h) { override = h === null ? null : ((h % 24) + 24) % 24; state = solarState(override ?? now()); emit(); },
    subscribe(fn) { listeners.add(fn); fn(state); return () => listeners.delete(fn); }
  };
}
