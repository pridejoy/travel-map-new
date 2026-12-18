import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { exampleSpots, groupSpots, localToday, makeId, parseSpots, spotIdentity, type Spot } from './spots';

const dataKey = 'travel-map-spots';
const themeKey = 'travel-map-theme';
export type Theme = 'light' | 'dark' | 'system';

function loadSpots() {
  try {
    const saved = localStorage.getItem(dataKey) ?? localStorage.getItem('travelSpotData');
    return saved === null ? exampleSpots() : parseSpots(saved) ?? exampleSpots();
  } catch {
    return exampleSpots();
  }
}

function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // System preference is available even when storage is disabled.
  }
  return 'system';
}

export const useTravelStore = defineStore('travel', () => {
  const spots = ref(loadSpots());
  const theme = ref<Theme>(loadTheme());
  const groups = computed(() => groupSpots(spots.value));
  const visited = computed(() => spots.value.filter(spot => spot.status === 'visited'));
  const wishlist = computed(() => spots.value.filter(spot => spot.status === 'wishlist'));

  function setSpots(next: Spot[]) {
    localStorage.setItem(dataKey, JSON.stringify(next));
    spots.value = next;
  }

  function save(spot: Spot) {
    const exists = spots.value.some(item => item.id === spot.id);
    setSpots(exists ? spots.value.map(item => item.id === spot.id ? spot : item) : [...spots.value, spot]);
  }

  function remove(id: string) {
    setSpots(spots.value.filter(spot => spot.id !== id));
  }

  function complete(spot: Spot) {
    save({ ...spot, status: 'visited', date: localToday() });
  }

  function importSpots(incoming: Spot[], replace: boolean) {
    if (replace) {
      setSpots(incoming);
      return incoming.length;
    }
    const combined = [...spots.value];
    const ids = new Set(combined.map(spot => spot.id));
    const identities = new Set(combined.map(spotIdentity));
    for (const spot of incoming) {
      const identity = spotIdentity(spot);
      if (identities.has(identity)) continue;
      const id = ids.has(spot.id) ? makeId() : spot.id;
      combined.push({ ...spot, id });
      identities.add(identity);
      ids.add(id);
    }
    const added = combined.length - spots.value.length;
    setSpots(combined);
    return added;
  }

  function setTheme(value: Theme) {
    localStorage.setItem(themeKey, value);
    theme.value = value;
  }

  return { spots, groups, visited, wishlist, theme, save, remove, complete, importSpots, setSpots, setTheme };
});
