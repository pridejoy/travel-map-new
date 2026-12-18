import { parseCoordinate, stringValue } from './spots';

export const amapKey: string = import.meta.env.VITE_AMAP_KEY?.trim() ?? '';

export async function lookupSpot(name: string, signal: AbortSignal) {
  const query = new URLSearchParams({ keywords: name, key: amapKey, offset: '1', extensions: 'base' });
  const response = await fetch(`https://restapi.amap.com/v3/place/text?${query}`, { signal });
  if (!response.ok) throw new Error('高德地图查询失败');
  const data: { status?: string; info?: string; pois?: { pname?: unknown; cityname?: unknown; adname?: unknown; location?: unknown }[] } = await response.json();
  if (data.status !== '1') throw new Error('高德地图查询失败');
  const poi = data.pois?.[0];
  if (!poi || typeof poi.location !== 'string') return null;
  const [rawLng, rawLat] = poi.location.split(',');
  const lat = parseCoordinate(rawLat, 90);
  const lng = parseCoordinate(rawLng, 180);
  const province = stringValue(poi.pname);
  if (!province || lat === null || lng === null) return null;
  return { province, city: stringValue(poi.cityname) || province, district: stringValue(poi.adname), lat, lng };
}
