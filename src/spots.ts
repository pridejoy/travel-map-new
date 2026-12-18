export type VisitStatus = 'visited' | 'wishlist';

export interface Spot {
  id: string;
  name: string;
  province: string;
  city: string;
  district: string;
  lat: number;
  lng: number;
  status: VisitStatus;
  date: string;
  desc: string;
  link: string;
}

export type SpotDraft = Omit<Spot, 'id' | 'lat' | 'lng'> & { lat: number | null; lng: number | null };
export interface Province { province: string; list: Spot[] }

export function emptyDraft(): SpotDraft {
  return { name: '', province: '', city: '', district: '', lat: null, lng: null, status: 'visited', date: '', desc: '', link: '' };
}

export function makeId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
}

export function exampleSpots(): Spot[] {
  return [
    { ...emptyDraft(), id: 'example-shanghai', name: '上海植物园', province: '上海', city: '上海', lat: 31.147, lng: 121.444, desc: '上海大型植物园' },
    { ...emptyDraft(), id: 'example-zhejiang', name: '西湖', province: '浙江', city: '杭州', lat: 30.259, lng: 120.149, desc: '杭州必游地标' },
    { ...emptyDraft(), id: 'example-hebei', name: '北戴河', province: '河北', city: '秦皇岛', lat: 39.83, lng: 119.48, status: 'wishlist', desc: '海滨度假胜地' },
  ];
}

export function groupSpots(spots: Spot[]): Province[] {
  const groups = new Map<string, Province>();
  for (const spot of spots) {
    const key = provinceKey(spot.province);
    const group = groups.get(key) ?? { province: spot.province, list: [] };
    group.list.push(spot);
    groups.set(key, group);
  }
  return Array.from(groups.values());
}

const chinaProvinces = new Set('北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆 台湾 香港 澳门'.split(' '));
export const provinceTotal = chinaProvinces.size;

export function provinceKey(province: string) {
  return province.replace(/(特别行政区|维吾尔自治区|壮族自治区|回族自治区|自治区|省|市)$/, '');
}

export function spotIdentity(spot: Spot) {
  return JSON.stringify([provinceKey(spot.province), spot.city.replace(/市$/, ''), spot.name, spot.lat, spot.lng]);
}

export function getStats(spots: Spot[]) {
  const cities = new Set(spots.filter(spot => spot.city).map(spot => JSON.stringify([provinceKey(spot.province), spot.city.replace(/市$/, '')])));
  const provinces = new Set(spots.map(spot => provinceKey(spot.province)));
  return { spots: spots.length, cities: cities.size, provinces: provinces.size, covered: [...provinces].filter(province => chinaProvinces.has(province)).length };
}

export function parseSpots(text: string): Spot[] | null {
  try {
    const data: unknown = JSON.parse(text);
    const input = isRecord(data) ? data.spots : data;
    if (!Array.isArray(input)) return null;
    const result: Spot[] = [];
    const ids = new Set<string>();

    function add(entry: unknown, province: string) {
      if (!isRecord(entry)) return false;
      const name = stringValue(entry.name);
      const lat = parseCoordinate(entry.lat, 90);
      const lng = parseCoordinate(entry.lng, 180);
      const date = stringValue(entry.date);
      const status = entry.status ?? 'visited';
      if (!province || !name || lat === null || lng === null || (status !== 'visited' && status !== 'wishlist') || (date && !validDate(date))) return false;
      let id = stringValue(entry.id);
      if (!id || ids.has(id)) id = makeId();
      ids.add(id);
      result.push({ id, name, province, city: stringValue(entry.city), district: stringValue(entry.district), lat, lng, status,
        date: status === 'visited' ? date : '', desc: stringValue(entry.desc), link: stringValue(entry.link) });
      return true;
    }

    const grouped = input.some(item => isRecord(item) && 'list' in item);
    for (const item of input) {
      if (!isRecord(item)) return null;
      const province = stringValue(item.province);
      if (grouped) {
        if (!province || !Array.isArray(item.list) || !item.list.every(entry => add(entry, province))) return null;
      } else if (!add(item, province)) {
        return null;
      }
    }
    return result;
  } catch {
    return null;
  }
}

export function parseCoordinate(value: unknown, limit: number): number | null {
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
}

export function localToday(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, '0')).join('-');
}

function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function stringValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
