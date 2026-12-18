<script setup lang="ts">
import { computed, ref } from 'vue';
import { downloadFile, exportSpotList } from './downloads';
import { parseSpots } from './spots';
import { useTravelStore } from './travelStore';

const emit = defineEmits<{ notify: [message: string] }>();
const store = useTravelStore();
const text = ref('');
const replace = ref(false);
const dragging = ref(false);
const loading = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const confirmText = ref('');
const clearing = ref(false);
const parsed = computed(() => loading.value ? null : parseSpots(text.value));
let upload = 0;

async function readFile(file?: File) {
  if (!file) return;
  const id = ++upload;
  loading.value = true;
  try {
    const content = (await file.text()).replace(/^\uFEFF/, '');
    if (id === upload) text.value = content;
  } catch {
    if (id === upload) emit('notify', '无法读取 JSON 文件');
  } finally {
    if (id === upload) loading.value = false;
  }
}

function onFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  void readFile(input.files?.[0]);
  input.value = '';
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  void readFile(event.dataTransfer?.files[0]);
}

function importData() {
  if (!parsed.value) return;
  if (replace.value && !window.confirm('覆盖导入会替换现有景点，确定继续？')) return;
  try {
    const count = store.importSpots(parsed.value, replace.value);
    emit('notify', `已导入 ${count} 个景点`);
    text.value = '';
  } catch {
    emit('notify', '无法保存导入数据，请检查浏览器存储空间');
  }
}

function exportJSON() {
  downloadFile(JSON.stringify({ title: '旅行足迹', exportDate: new Date().toISOString(), spots: store.spots }, null, 2), 'travel-map.json', 'application/json');
  emit('notify', '已生成 JSON 备份');
}

function exportHTML() {
  downloadFile(exportSpotList(store.groups), 'travel-map.html', 'text/html;charset=utf-8');
  emit('notify', '已生成 HTML 清单');
}

function openClear() {
  confirmText.value = '';
  clearing.value = true;
}

function clearData() {
  if (!clearing.value || confirmText.value.trim() !== '清除') return;
  try {
    store.setSpots([]);
    clearing.value = false;
    emit('notify', '所有景点已清除');
  } catch {
    emit('notify', '无法写入浏览器存储');
  }
}
</script>

<template>
  <section class="content-page">
    <div class="page-heading"><h1>导入导出</h1><p>备份 {{ store.spots.length }} 个景点，或从旧版地图迁移记录</p></div>
    <div class="transfer-grid">
      <section class="panel transfer-panel">
        <h2>导入景点</h2>
        <button type="button" class="drop-area" :class="{ dragging }" @click="fileInput?.click()"
          @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="onDrop">
          <i class="fa-solid fa-file-arrow-up"></i><strong>拖入 JSON 文件，或点击选择</strong>
        </button>
        <input ref="fileInput" type="file" accept=".json,application/json" @change="onFile" hidden>
        <label for="import-text">或粘贴 JSON</label>
        <textarea id="import-text" v-model="text" :disabled="loading" rows="5" placeholder="支持省份分组或扁平景点数组"></textarea>
        <p v-if="text.trim() && !loading && !parsed" class="error">JSON 格式、名称、省份、坐标、状态或日期有误。</p>
        <p v-else-if="parsed" class="muted" role="status">已识别 {{ parsed.length }} 个景点</p>
        <div class="transfer-actions">
          <label><input v-model="replace" type="checkbox"> 覆盖现有数据</label>
          <button class="btn-confirm" :disabled="!parsed" @click="importData">开始导入</button>
        </div>
      </section>
      <div class="transfer-aside">
        <section class="panel transfer-panel">
          <h2>导出备份</h2>
          <p>JSON 可重新导入，HTML 清单可直接分享。</p>
          <div class="page-actions"><button class="btn-confirm" @click="exportJSON">导出 JSON</button><button class="btn-cancel" @click="exportHTML">导出 HTML</button></div>
          <a href="./travel-map9.json" download>下载旧版示例 JSON</a>
        </section>
        <section class="panel transfer-panel danger-panel">
          <h2>清除数据</h2><p>清除浏览器中的全部景点记录。</p>
          <button class="danger-btn" :disabled="!store.spots.length" @click="openClear">清除全部景点</button>
        </section>
      </div>
    </div>
  </section>

  <div v-if="clearing" class="modal-overlay show" @click.self="clearing = false">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="clear-title" @submit.prevent="clearData">
      <div class="modal-header"><h2 id="clear-title">确认清除 {{ store.spots.length }} 个景点</h2></div>
      <label for="confirm-clear">请输入「清除」继续</label>
      <input id="confirm-clear" v-model="confirmText" autocomplete="off">
      <div class="modal-footer"><button type="button" class="btn-cancel" @click="clearing = false">取消</button><button class="danger-btn" :disabled="confirmText.trim() !== '清除'">确认清除</button></div>
    </form>
  </div>
</template>
