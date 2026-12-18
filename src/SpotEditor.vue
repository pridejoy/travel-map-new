<script setup lang="ts">
import { computed } from 'vue';
import type { SpotDraft } from './spots';

const spot = defineModel<SpotDraft>({ required: true });
const props = defineProps<{
  mode: 'add' | 'edit';
  selecting: boolean;
  autoFilling: boolean;
  hasSearch: boolean;
}>();
const emit = defineEmits<{
  close: [];
  autofill: [];
  select: [];
  save: [];
}>();

const isEdit = computed(() => props.mode === 'edit');
const coordinates = computed(() => {
  const { lat, lng } = spot.value;
  return lat === null || lng === null ? '' : `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
});
const canSave = computed(() => Boolean(spot.value.name.trim() && spot.value.province.trim() && coordinates.value));
</script>

<template>
  <div class="modal-overlay" :class="{ show: !selecting }" @click.self="emit('close')">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="spot-editor-title" @submit.prevent="emit('save')">
      <div class="modal-header">
        <h2 id="spot-editor-title" class="modal-title">
          <i class="fa-solid" :class="isEdit ? 'fa-pen-to-square' : 'fa-plus-circle'"></i>
          {{ isEdit ? '修改景点信息' : '添加新景点' }}
        </h2>
        <button type="button" class="modal-close" aria-label="关闭" @click="emit('close')"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label for="spot-name">景点名称</label>
          <div class="spot-name-field">
            <input id="spot-name" v-model="spot.name" type="text" placeholder="请输入景点名称" required>
            <button v-if="hasSearch" type="button" class="btn-confirm autofill-btn" :disabled="!spot.name.trim() || autoFilling" @click="emit('autofill')">
              {{ autoFilling ? '查询中...' : '自动填充' }}
            </button>
          </div>
        </div>
        <div class="form-group">
          <label for="spot-province">省份</label>
          <input id="spot-province" v-model="spot.province" type="text" placeholder="请输入省份" required>
        </div>
        <div class="form-group">
          <label for="spot-city">城市</label>
          <input id="spot-city" v-model="spot.city" type="text" placeholder="请输入城市（可选）">
        </div>
        <div class="form-group">
          <label for="spot-district">区县</label>
          <input id="spot-district" v-model="spot.district" placeholder="区县（可选）">
        </div>
        <div class="editor-row">
          <div class="form-group">
            <label for="spot-status">旅行状态</label>
            <select id="spot-status" v-model="spot.status">
              <option value="visited">已去过</option>
              <option value="wishlist">想去</option>
            </select>
          </div>
          <div v-if="spot.status === 'visited'" class="form-group">
            <label for="spot-date">到访日期</label>
            <input id="spot-date" v-model="spot.date" type="date">
          </div>
        </div>
        <div class="form-group">
          <label for="spot-desc">旅行笔记</label>
          <textarea id="spot-desc" v-model="spot.desc" placeholder="记录这次旅行（可选）"></textarea>
        </div>
        <div class="form-group">
          <label for="spot-link">链接</label>
          <input id="spot-link" v-model="spot.link" type="text" inputmode="url" placeholder="景点链接（可选）">
        </div>
        <div class="form-group">
          <label for="spot-position">位置</label>
          <button id="spot-position" type="button" class="location-indicator" @click="emit('select')">
            <i class="fa-solid fa-map-pin"></i>
            <span>{{ coordinates ? '点击重新选择位置' : '点击在地图上选择位置' }}</span>
            <span class="coords">{{ coordinates || '未选择' }}</span>
          </button>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn-cancel" @click="emit('close')">取消</button>
        <button type="submit" class="btn-confirm" :disabled="!canSave || autoFilling">{{ isEdit ? '保存修改' : '确定' }}</button>
      </div>
    </form>
  </div>
</template>
