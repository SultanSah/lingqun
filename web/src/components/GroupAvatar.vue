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
const gridCols = computed(() => (groupMembers.value.length <= 4 ? 2 : 3));

const boxSize = computed(() => ({
  sm: 'w-8 h-8 rounded-[5px] p-[2px] gap-[1.5px]',
  md: 'w-10 h-10 rounded-[6px] p-[2px] gap-[2px]',
  lg: 'w-12 h-12 rounded-[7px] p-[2.5px] gap-[2px]'
}[props.size]));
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
    :class="[boxSize, gridCols === 2 ? 'grid-cols-2' : 'grid-cols-3']"
    class="grid shrink-0 bg-[#DCDCDC] dark:bg-[#333333] overflow-hidden select-none content-center justify-items-center"
  >
    <div
      v-for="m in groupMembers"
      :key="m.id"
      class="w-full h-full aspect-square rounded-[2px] flex items-center justify-center overflow-hidden font-semibold"
      :style="{
        backgroundColor: resolveAvatar(m).bg,
        color: resolveAvatar(m).fg,
        fontSize: gridCols === 2 ? '8px' : '6px'
      }"
    >
      <img v-if="resolveAvatar(m).image" :src="resolveAvatar(m).image" :alt="m.name" class="w-full h-full object-cover" />
      <span v-else class="leading-none truncate">{{ resolveAvatar(m).label.slice(0, 1) }}</span>
    </div>
  </div>
</template>
