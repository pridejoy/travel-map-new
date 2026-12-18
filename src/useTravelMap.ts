import { divIcon, layerGroup, map, marker, tileLayer, type LatLng, type LeafletMouseEvent, type Marker } from 'leaflet';
import { onMounted, onUnmounted, watch, type Ref } from 'vue';
import type { Province, Spot } from './spots';

export function useTravelMap(
  element: Ref<HTMLElement | null>,
  groups: Ref<Province[]>,
  selecting: Ref<boolean>,
  actions: {
    select: (location: LatLng) => void;
    edit: (group: Province, spot: Spot) => void;
    remove: (group: Province, spot: Spot) => void;
  },
) {
  const markers = new Map<string, Marker>();
  const markerLayer = layerGroup();
  const icon = divIcon({
    className: 'custom-marker visited', iconSize: [28, 36], iconAnchor: [14, 36],
    html: '<i class="fa-solid fa-map-pin" aria-hidden="true"></i>',
  });
  const wishlistIcon = divIcon({
    className: 'custom-marker wishlist', iconSize: [28, 36], iconAnchor: [14, 36],
    html: '<i class="fa-solid fa-map-pin" aria-hidden="true"></i>',
  });
  const previewIcon = divIcon({
    className: 'custom-marker preview-marker', iconSize: [32, 40], iconAnchor: [16, 40],
    html: '<i class="fa-solid fa-map-pin" aria-hidden="true"></i>',
  });
  let instance: ReturnType<typeof map> | undefined;
  let observer: ResizeObserver | undefined;
  let preview: Marker | undefined;

  function refreshMarkers() {
    markerLayer.clearLayers();
    markers.clear();
    for (const group of groups.value) {
      for (const spot of group.list) {
        const pin = marker([spot.lat, spot.lng], { icon: spot.status === 'visited' ? icon : wishlistIcon, title: spot.name });
        pin.bindPopup(() => createPopup(spot, () => actions.edit(group, spot), () => actions.remove(group, spot)), {
          maxWidth: 280, offset: [0, -18],
        });
        markerLayer.addLayer(pin);
        markers.set(spot.id, pin);
      }
    }
  }

  function focusSpot(spot: Spot) {
    if (!instance) return;
    const travelMap = instance;
    travelMap.stop().invalidateSize();
    const pin = markers.get(spot.id);
    if (travelMap.getZoom() === 14 && travelMap.getCenter().distanceTo([spot.lat, spot.lng]) < 1) {
      pin?.openPopup();
      return;
    }
    travelMap.once('moveend', () => pin?.openPopup());
    travelMap.flyTo([spot.lat, spot.lng], 14, { duration: 0.85, animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  }

  watch(groups, refreshMarkers);
  watch(selecting, active => {
    if (!active) {
      preview?.remove();
      preview = undefined;
    }
    if (active) instance?.closePopup();
  });

  onMounted(() => {
    if (!element.value) return;
    const travelMap = map(element.value).setView([36, 118], 5);
    instance = travelMap;
    tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
      attribution: '© 高德地图', subdomains: ['1', '2', '3', '4'],
    }).addTo(travelMap);
    markerLayer.addTo(travelMap);
    refreshMarkers();

    observer = new ResizeObserver(() => travelMap.invalidateSize({ debounceMoveend: true }));
    observer.observe(element.value);

    travelMap.on('click', (event: LeafletMouseEvent) => {
      if (selecting.value) actions.select(event.latlng.wrap());
    });
    travelMap.on('mousemove', (event: LeafletMouseEvent) => {
      if (!selecting.value) return;
      if (preview) {
        preview.setLatLng(event.latlng);
      } else {
        preview = marker(event.latlng, { icon: previewIcon, interactive: false, keyboard: false }).addTo(travelMap);
      }
    });
  });

  onUnmounted(() => {
    observer?.disconnect();
    instance?.remove();
  });

  return { focusSpot };
}

function createPopup(spot: Spot, onEdit: () => void, onRemove: () => void) {
  const panel = document.createElement('div');
  panel.className = 'info-wrap';
  const title = document.createElement('div');
  title.className = 'info-title';
  addIconLabel(title, 'fa-landmark', spot.name);
  panel.append(title);

  if (spot.city || spot.district) {
    const city = document.createElement('div');
    city.className = 'info-city';
    addIconLabel(city, 'fa-location-dot', [spot.city, spot.district].filter(Boolean).join(' · '));
    panel.append(city);
  }
  if (spot.desc) {
    const description = document.createElement('div');
    description.className = 'info-desc';
    description.textContent = spot.desc;
    panel.append(description);
  }

  const controls = document.createElement('div');
  controls.className = 'popup-actions';
  if (spot.link && /^https?:\/\//i.test(spot.link.trim())) {
    const link = document.createElement('a');
    link.className = 'info-link';
    link.href = spot.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    addIconLabel(link, 'fa-arrow-up-right-from-square', '查看详情');
    controls.append(link);
  }

  const edit = document.createElement('button');
  edit.className = 'edit-location-btn';
  edit.addEventListener('click', onEdit);
  addIconLabel(edit, 'fa-pen-to-square', '修改信息');

  const remove = document.createElement('button');
  remove.className = 'delete-location-btn';
  remove.addEventListener('click', onRemove);
  addIconLabel(remove, 'fa-trash-can', '删除地点');
  controls.append(edit, remove);
  panel.append(controls);
  return panel;
}

function addIconLabel(element: HTMLElement, icon: string, label: string) {
  const illustration = document.createElement('i');
  illustration.className = `fa-solid ${icon}`;
  illustration.setAttribute('aria-hidden', 'true');
  element.append(illustration, ` ${label}`);
}
