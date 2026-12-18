<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue';
import { amapKey, lookupSpot } from './amap';
import ActivityView from './ActivityView.vue';
import SpotEditor from './SpotEditor.vue';
import TransferView from './TransferView.vue';
import { emptyDraft, groupSpots, makeId, stringValue, type Spot, type SpotDraft, type VisitStatus } from './spots';
import { useTravelStore, type Theme } from './travelStore';
import { useTravelMap } from './useTravelMap';

const sections = [
  { id: 'map', label: '地图', icon: 'fa-map-location-dot' },
  { id: 'timeline', label: '时间线', icon: 'fa-clock' },
  { id: 'wishlist', label: '想去清单', icon: 'fa-heart' },
  { id: 'provinces', label: '省份列表', icon: 'fa-layer-group' },
  { id: 'stats', label: '统计', icon: 'fa-chart-column' },
  { id: 'transfer', label: '导入导出', icon: 'fa-box-archive' },
] as const;

type Page = (typeof sections)[number]['id'];

const store = useTravelStore();
const route = ref<Page>(readRoute());
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const narrow = matchMedia('(max-width: 720px)');
const systemDark = ref(systemTheme.matches);
const sidebarOpen = ref(!narrow.matches);
const filter = ref<'all' | VisitStatus>('all');
const filters = [
  { value: 'all', label: '全部' },
  { value: 'visited', label: '已去过' },
  { value: 'wishlist', label: '想去' },
] as const;
const mapElement = ref<HTMLElement | null>(null);
const visibleGroups = computed(() => groupSpots(filter.value === 'all' ? store.spots : store.spots.filter(spot => spot.status === filter.value)));
const editor = ref<'add' | 'edit' | null>(null);
const draft = ref<SpotDraft>(emptyDraft());
const selecting = ref(false);
const autoFilling = ref(false);
const toast = ref('');
let editId: string | undefined;
let search: AbortController | undefined;
let searchTimer: number | undefined;
let searchedLocation: Awaited<ReturnType<typeof lookupSpot>> = null;
let toastTimer: number | undefined;

const { focusSpot } = useTravelMap(mapElement, visibleGroups, selecting, {
  select(location) {
    searchedLocation = null;
    draft.value.lat = location.lat;
    draft.value.lng = location.lng;
    selecting.value = false;
  },
  edit(_group, spot) {
    editSpot(spot);
  },
  remove(_group, spot) {
    if (window.confirm(`确定删除「${spot.name}」？`)) save(() => store.remove(spot.id), '已删除景点');
  },
});

function readRoute(): Page {
  return sections.find(section => `#${section.id}` === location.hash)?.id ?? 'map';
}

function updateRoute() {
  if (selecting.value) selecting.value = false;
  route.value = readRoute();
}

function notify(message: string) {
  toast.value = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast.value = ''; }, 2800);
}

function save(action: () => void, message: string) {
  try {
    action();
    notify(message);
    return true;
  } catch {
    notify('无法写入浏览器存储，请检查可用空间和权限');
    return false;
  }
}

async function showSpot(spot: Spot) {
  if (filter.value !== 'all' && filter.value !== spot.status) filter.value = 'all';
  if (narrow.matches) sidebarOpen.value = false;
  if (route.value !== 'map') {
    route.value = 'map';
    location.hash = 'map';
  }
  await nextTick();
  if (route.value === 'map') focusSpot(spot);
}

function openAdd() {
  searchedLocation = null;
  draft.value = emptyDraft();
  editor.value = 'add';
}

function editSpot(spot: Spot) {
  editId = spot.id;
  draft.value = { ...spot };
  editor.value = 'edit';
}

function cancelSearch() {
  window.clearTimeout(searchTimer);
  search?.abort();
  search = undefined;
  autoFilling.value = false;
}

function closeEditor() {
  cancelSearch();
  searchedLocation = null;
  editor.value = null;
  editId = undefined;
  selecting.value = false;
}

function selectOnMap() {
  cancelSearch();
  route.value = 'map';
  if (location.hash !== '#map') {
    history.pushState(null, '', '#map');
  }
  if (narrow.matches) sidebarOpen.value = false;
  selecting.value = true;
}

function confirmSpot() {
  const { lat, lng, status, date } = draft.value;
  const name = stringValue(draft.value.name);
  const province = stringValue(draft.value.province);
  if (!editor.value || !name || !province || lat === null || lng === null) return;
  const spot: Spot = {
    id: editId ?? makeId(), name, province, lat, lng, status,
    date: status === 'visited' ? date : '',
    city: stringValue(draft.value.city), district: stringValue(draft.value.district),
    desc: stringValue(draft.value.desc), link: stringValue(draft.value.link),
  };
  if (save(() => store.save(spot), editId ? '已保存修改' : '景点已添加')) closeEditor();
}

async function autoFillSpot(automatic = false) {
  const name = draft.value.name.trim();
  if (!amapKey || !name || autoFilling.value) return;
  const request = new AbortController();
  search = request;
  autoFilling.value = true;
  try {
    const result = await lookupSpot(name, request.signal);
    if (request.signal.aborted || name !== draft.value.name.trim() || (automatic && draft.value.province.trim())) return;
    if (result) {
      Object.assign(draft.value, result);
      searchedLocation = result;
      notify('已获取省市区和坐标');
    } else {
      notify('未找到景点，可试试加上城市名称');
    }
  } catch {
    if (!request.signal.aborted) notify('高德地图查询失败，可手动填写并选点');
  } finally {
    if (search === request) cancelSearch();
  }
}

function updateSystemTheme(event: MediaQueryListEvent) {
  systemDark.value = event.matches;
}

function handleEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (selecting.value) selecting.value = false;
  else if (editor.value) closeEditor();
}

watch(() => draft.value.name, value => {
  cancelSearch();
  if (!amapKey || editor.value !== 'add') return;
  const previous = searchedLocation;
  searchedLocation = null;
  if (previous && draft.value.lat === previous.lat && draft.value.lng === previous.lng) {
    draft.value.lat = null;
    draft.value.lng = null;
    for (const field of ['province', 'city', 'district'] as const) {
      if (draft.value[field] === previous[field]) draft.value[field] = '';
    }
  }
  if (value.trim().length < 2 || draft.value.lat !== null) return;
  searchTimer = window.setTimeout(() => {
    if (!draft.value.province.trim()) void autoFillSpot(true);
  }, 650);
});

watchEffect(() => {
  document.documentElement.dataset.theme = store.theme === 'dark' || (store.theme === 'system' && systemDark.value) ? 'dark' : 'light';
});

onMounted(() => {
  window.addEventListener('hashchange', updateRoute);
  window.addEventListener('keydown', handleEscape);
  systemTheme.addEventListener('change', updateSystemTheme);
});

onUnmounted(() => {
  window.removeEventListener('hashchange', updateRoute);
  window.removeEventListener('keydown', handleEscape);
  systemTheme.removeEventListener('change', updateSystemTheme);
  window.clearTimeout(toastTimer);
  cancelSearch();
});
</script>

<template>
  <header class="topbar">
    <a href="#map" class="brand"><span class="brand-icon"><i class="fa-solid fa-location-arrow"></i></span> 旅行足迹</a>
    <nav aria-label="主导航">
      <a v-for="section in sections" :key="section.id" :href="'#' + section.id" :aria-current="route === section.id ? 'page' : undefined">
        <i class="fa-solid" :class="section.icon" aria-hidden="true"></i>{{ section.label }}
      </a>
    </nav>
    <label class="theme-control">
      <i class="fa-solid fa-circle-half-stroke" aria-hidden="true"></i>
      <select aria-label="主题" :value="store.theme" @change="save(() => store.setTheme(($event.target as HTMLSelectElement).value as Theme), '主题已保存')">
        <option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option>
      </select>
    </label>
  </header>

  <main>
    <section v-show="route === 'map'" class="map-page" :class="{ 'sidebar-open': sidebarOpen }" aria-label="旅行地图">
      <aside class="map-sidebar" :inert="!sidebarOpen">
        <div class="sidebar-heading">
          <div><h1>我的地图</h1><p>{{ store.visited.length }} 个已去过 · {{ store.wishlist.length }} 个想去</p></div>
          <button class="icon-btn" type="button" aria-label="收起景点列表" @click="sidebarOpen = false"><i class="fa-solid fa-chevron-left"></i></button>
        </div>
        <button class="btn-confirm" type="button" @click="openAdd"><i class="fa-solid fa-plus"></i> 添加景点</button>
        <div class="filters" aria-label="标记状态">
          <button v-for="item in filters" :key="item.value" :aria-pressed="filter === item.value" @click="filter = item.value">{{ item.label }}</button>
        </div>
        <div class="province-groups">
          <p v-if="!visibleGroups.length" class="empty">这里还没有景点。</p>
          <details v-for="group in visibleGroups" :key="group.province" open>
            <summary>{{ group.province }} <span>{{ group.list.length }}</span></summary>
            <button v-for="spot in group.list" :key="spot.id" class="map-list-item" @click="showSpot(spot)">
              <i class="status-dot" :class="spot.status"></i><span>{{ spot.name }}</span><small>{{ spot.city }}</small>
            </button>
          </details>
        </div>
      </aside>
      <div class="map-canvas">
        <div ref="mapElement" class="leaflet-map" :class="{ 'select-mode': selecting }"></div>
        <div class="map-tools">
          <button v-if="!sidebarOpen" class="map-control" @click="sidebarOpen = true"><i class="fa-solid fa-list"></i> 景点列表</button>
          <button v-if="!sidebarOpen" class="map-control" @click="openAdd"><i class="fa-solid fa-plus"></i> 添加景点</button>
        </div>
        <div class="map-legend"><span><i class="status-dot visited"></i> 已去过</span><span><i class="status-dot wishlist"></i> 想去</span></div>
      </div>
    </section>

    <TransferView v-if="route === 'transfer'" @notify="notify" />
    <ActivityView
      v-else-if="route !== 'map'" :page="route"
      @locate="showSpot" @edit="editSpot"
      @complete="spot => save(() => store.complete(spot), '已标为去过')"
    />
  </main>

  <SpotEditor v-if="editor" v-model="draft" :mode="editor" :selecting="selecting" :auto-filling="autoFilling" :has-search="Boolean(amapKey)"
    @close="closeEditor" @autofill="autoFillSpot()" @select="selectOnMap" @save="confirmSpot" />
  <div v-if="selecting" class="select-hint">点击地图选择位置 <button @click="selecting = false">取消选点</button></div>
  <div v-if="toast" class="toast" role="status">{{ toast }}</div>
</template>
