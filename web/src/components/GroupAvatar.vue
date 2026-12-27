<script setup lang="ts">
import { computed } from 'vue';
import type { Thread, ThreadParticipant } from '../types';
import { resolveAvatar } from '../avatars';
import AvatarBadge from './AvatarBadge.vue';

const props = withDefaults(defineProps<{
  thread: Thread;
  meId?: string;
  size?: 'sm' | 'md' | 'lg';
  onlineMap?: Record<string, boolean | null>;
}>(), {
  size: 'md'
});

const directPeer = computed<ThreadParticipant | null>(() => {
  if (props.thread.kind !== 'direct') return null;
  const list = props.thread.participants || [];
  return list.find(p => p.id !== props.meId) || list[0] || null;
});

const groupMembers = computed(() => (props.thread.participants || []).slice(0, 9));

// Authentic WeChat centered row packing: 3 -> [1, 2], 4 -> [2, 2], 5 -> [2, 3], 7 -> [1, 3, 3], etc.
const rows = computed(() => {
  const list = groupMembers.value;
  const n = list.length;
  if (n <= 2) return [list];
  if (n === 3) return [list.slice(0, 1), list.slice(1, 3)];
  if (n === 4) return [list.slice(0, 2), list.slice(2, 4)];
  if (n === 5) return [list.slice(0, 2), list.slice(2, 5)];
  if (n === 6) return [list.slice(0, 3), list.slice(3, 6)];
  if (n === 7) return [list.slice(0, 1), list.slice(1, 4), list.slice(4, 7)];
  if (n === 8) return [list.slice(0, 2), list.slice(2, 5), list.slice(5, 8)];
  return [list.slice(0, 3), list.slice(3, 6), list.slice(6, 9)];
});

const isThreeCol = computed(() => groupMembers.value.length >= 5);

const boxSize = computed(() => ({
  sm: 'w-8 h-8 rounded-[5px] p-[2px]',
  md: 'w-10 h-10 rounded-[6px] p-[2px]',
  lg: 'w-12 h-12 rounded-[7px] p-[2.5px]'
}[props.size]));

const tileSize = computed(() => {
  const s = props.size;
  if (isThreeCol.value) {
    return s === 'sm' ? 'w-[8px] h-[8px] text-[5.5px]' : s === 'lg' ? 'w-[13px] h-[13px] text-[7px]' : 'w-[10.5px] h-[10.5px] text-[6px]';
  }
  return s === 'sm' ? 'w-[13px] h-[13px] text-[7px]' : s === 'lg' ? 'w-[20px] h-[20px] text-[9px]' : 'w-[16.5px] h-[16.5px] text-[8px]';
});
</script>

<template>
  <AvatarBadge
    v-if="thread.kind === 'direct' && directPeer"
    :person="directPeer"
    :size="size"
    :show-presence="true"
    :online="onlineMap?.[directPeer.id] ?? null"
  />
  <div
    v-else
    :class="boxSize"
    class="flex flex-col items-center justify-center gap-[1.5px] shrink-0 bg-[#DCDCDC] dark:bg-[#333333] overflow-hidden select-none"
  >
    <div v-for="(row, rIdx) in rows" :key="rIdx" class="flex items-center justify-center gap-[1.5px]">
      <div
        v-for="m in row"
        :key="m.id"
        :class="tileSize"
        class="rounded-[2px] flex items-center justify-center overflow-hidden font-semibold shrink-0"
        :style="{ backgroundColor: resolveAvatar(m).bg, color: resolveAvatar(m).fg }"
      >
        <img v-if="resolveAvatar(m).image" :src="resolveAvatar(m).image" :alt="m.name" class="w-full h-full object-cover" />
        <span v-else class="leading-none truncate">{{ resolveAvatar(m).label.slice(0, 1) }}</span>
      </div>
    </div>
  </div>
</template>
