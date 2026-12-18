<script setup lang="ts">
import { computed } from 'vue';
import { getStats, provinceTotal, type Spot } from './spots';
import { useTravelStore } from './travelStore';

defineProps<{ page: 'timeline' | 'wishlist' | 'provinces' | 'stats' }>();
const emit = defineEmits<{ locate: [spot: Spot]; edit: [spot: Spot]; complete: [spot: Spot] }>();
const store = useTravelStore();

const timeline = computed(() => {
  const years = new Map<string, Spot[]>();
  const ordered = [...store.visited].sort((a, b) => b.date.localeCompare(a.date));
  for (const spot of ordered) {
    const year = spot.date.slice(0, 4) || '未记录日期';
    const list = years.get(year) ?? [];
    list.push(spot);
    years.set(year, list);
  }
  return [...years];
});

const stats = computed(() => getStats(store.spots));
const heatmap = computed(() => timeline.value.filter(([year]) => /^\d{4}$/.test(year)).map(([year, spots]) => {
  const months = Array.from({ length: 12 }, () => 0);
  for (const spot of spots) months[Number(spot.date.slice(5, 7)) - 1]++;
  return { year, months };
}));
const peak = computed(() => Math.max(1, ...heatmap.value.flatMap(row => row.months)));
</script>

<template>
  <section v-if="page === 'timeline'" class="content-page">
    <div class="page-heading"><h1>旅行时间线</h1><p>按到访年份回顾去过的地方</p></div>
    <p v-if="!timeline.length" class="panel empty">还没有到访记录。</p>
    <div v-for="[year, spots] in timeline" :key="year" class="timeline-group">
      <h2>{{ year }} <small>{{ spots.length }} 个景点</small></h2>
      <article v-for="spot in spots" :key="spot.id" class="timeline-item panel">
        <div><time v-if="spot.date" :datetime="spot.date">{{ spot.date }}</time><h3>{{ spot.name }}</h3><p>{{ [spot.province, spot.city !== spot.province ? spot.city : '', spot.district].filter(Boolean).join(' · ') }}</p><p v-if="spot.desc">{{ spot.desc }}</p></div>
        <button class="btn-cancel" @click="emit('locate', spot)">地图定位</button>
      </article>
    </div>
  </section>

  <section v-else-if="page === 'wishlist'" class="content-page">
    <div class="page-heading"><h1>想去清单</h1><p>{{ store.wishlist.length }} 个地方等待出发</p></div>
    <p v-if="!store.wishlist.length" class="panel empty">清单为空。添加景点时，可以将状态设为「想去」。</p>
    <div class="wishlist-grid">
      <article v-for="spot in store.wishlist" :key="spot.id" class="panel wish-item">
        <span class="item-kicker"><i class="status-dot wishlist"></i>{{ spot.province }} {{ spot.city }}</span>
        <h2>{{ spot.name }}</h2><p v-if="spot.desc">{{ spot.desc }}</p>
        <div class="page-actions">
          <button class="btn-confirm" @click="emit('complete', spot)"><i class="fa-solid fa-check"></i> 已达成</button>
          <button class="btn-cancel" @click="emit('locate', spot)">地图定位</button>
        </div>
      </article>
    </div>
  </section>

  <section v-else-if="page === 'provinces'" class="content-page">
    <div class="page-heading"><h1>省份列表</h1><p>{{ store.groups.length }} 个省级地区 · {{ store.spots.length }} 个景点</p></div>
    <p v-if="!store.groups.length" class="panel empty">还没有景点。</p>
    <details v-for="group in store.groups" :key="group.province" class="panel province-panel" open>
      <summary>{{ group.province }} <span>{{ group.list.length }} 个景点</span></summary>
      <article v-for="spot in group.list" :key="spot.id" class="province-row">
        <div><h3><i class="status-dot" :class="spot.status"></i>{{ spot.name }}</h3><p>{{ [spot.city, spot.district].filter(Boolean).join(' · ') || group.province }}</p></div>
        <div class="page-actions">
          <button class="btn-cancel" @click="emit('edit', spot)">编辑</button>
          <button class="btn-cancel" @click="emit('locate', spot)">地图定位</button>
        </div>
      </article>
    </details>
  </section>

  <section v-else class="content-page">
    <div class="page-heading"><h1>足迹统计</h1><p>标记覆盖范围和逐月到访记录</p></div>
    <dl class="stat-grid">
      <div class="panel stat"><dt>景点总数</dt><dd>{{ stats.spots }}</dd><p>已去过 {{ store.visited.length }} · 想去 {{ store.wishlist.length }}</p></div>
      <div class="panel stat"><dt>城市数</dt><dd>{{ stats.cities }}</dd><p>按省市组合去重</p></div>
      <div class="panel stat"><dt>省份覆盖度</dt><dd>{{ stats.covered }}<small> / {{ provinceTotal }}</small></dd><p>中国省级行政区</p></div>
    </dl>
    <div class="panel heat-panel">
      <h2>年度热力</h2>
      <p v-if="!heatmap.length" class="empty">给已去过的景点添加到访日期后，这里会显示逐月统计。</p>
      <div v-else class="heat-scroll">
        <table class="heat-table">
          <thead><tr><th scope="col">年份</th><th v-for="month in 12" :key="month" scope="col">{{ month }}月</th></tr></thead>
          <tbody>
            <tr v-for="row in heatmap" :key="row.year">
              <th scope="row">{{ row.year }}</th>
              <td v-for="(count, month) in row.months" :key="month">
                <span :title="`${row.year} 年 ${month + 1} 月 · ${count} 次到访`" :style="{ '--intensity': count ? (25 + 75 * count / peak) + '%' : '0%' }">{{ count }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
