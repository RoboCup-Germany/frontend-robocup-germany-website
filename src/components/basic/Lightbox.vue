<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useLightbox } from '~/composables/useLightbox';

/** Zoom factor of the single zoom step, relative to the size that fits the screen. */
const ZOOM_FACTOR = 2;

const { activeImage, close } = useLightbox();

const image = ref<HTMLImageElement | null>(null);
const zoomed = ref(false);
// Shift of the zoomed image (px) away from the screen centre.
const pan = ref({ x: 0, y: 0 });
// Size of the fitted (unzoomed) image, measured when zooming in.
let fittedSize: { width: number; height: number } | null = null;

const imageStyle = computed(() => ({
  transform: zoomed.value
    ? `translate(${pan.value.x}px, ${pan.value.y}px) scale(${ZOOM_FACTOR})`
    : 'none'
}));

/**
 * Pan along one axis: the zoomed image stays centred and can only move until its edge reaches the
 * screen edge, so no empty area appears. Pointer at the start of the axis shows the start of the image.
 */
function panFor(pointer: number, viewport: number, fitted: number) {
  const overflow = fitted * ZOOM_FACTOR - viewport;
  if (overflow <= 0 || viewport <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, pointer / viewport));
  return (overflow / 2) * (1 - 2 * ratio);
}

function updatePan(event: PointerEvent | MouseEvent) {
  if (!fittedSize) return;
  pan.value = {
    x: panFor(event.clientX, window.innerWidth, fittedSize.width),
    y: panFor(event.clientY, window.innerHeight, fittedSize.height)
  };
}

function onPointerMove(event: PointerEvent) {
  if (zoomed.value) updatePan(event);
}

// One zoom step: the first click enlarges the image, the second click shrinks it back.
function toggleZoom(event: MouseEvent) {
  if (zoomed.value) {
    resetZoom();
    return;
  }
  if (!image.value) return;
  const rect = image.value.getBoundingClientRect();
  fittedSize = { width: rect.width, height: rect.height };
  updatePan(event);
  zoomed.value = true;
}

function resetZoom() {
  zoomed.value = false;
  pan.value = { x: 0, y: 0 };
  fittedSize = null;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && activeImage.value) close();
}

watch(activeImage, (value) => {
  resetZoom();
  if (typeof document === 'undefined') return;
  document.documentElement.style.overflow = value ? 'hidden' : '';
});

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('resize', resetZoom);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('resize', resetZoom);
  if (typeof document !== 'undefined') {
    document.documentElement.style.overflow = '';
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox-fade">
      <div
        v-if="activeImage"
        role="dialog"
        aria-modal="true"
        :aria-label="activeImage.alt || undefined"
        class="fixed inset-0 z-[1000] overflow-clip bg-[color-mix(in_srgb,var(--color-black)_85%,transparent)]"
        @click.self="close"
        @pointermove="onPointerMove"
      >
        <!-- Clicking the free area around the image closes the lightbox. -->
        <div class="flex h-full w-full items-center justify-center clamp-padding" @click.self="close">
          <img
            ref="image"
            :src="activeImage.src"
            :alt="activeImage.alt || ''"
            :width="activeImage.width"
            :height="activeImage.height"
            :style="imageStyle"
            :class="[
              'lightbox-fit block h-auto w-auto select-none transition-transform duration-200 ease-out shadow-[0_10px_40px_color-mix(in_srgb,var(--color-black)_50%,transparent)]',
              zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            ]"
            draggable="false"
            @click="toggleZoom"
          >
        </div>

        <button
          type="button"
          class="fixed top-[calc(var(--spacing)*3)] right-[calc(var(--spacing)*3)] z-10 flex items-center justify-center w-[calc(var(--spacing)*8)] h-[calc(var(--spacing)*8)] border-none rounded-full bg-[color-mix(in_srgb,var(--color-white)_15%,transparent)] text-white font-sans text-lg leading-none p-0 cursor-pointer transition-colors duration-200 ease-in-out hover:bg-[var(--color-primary)] hover:text-white"
          aria-label="Bild schließen"
          @click="close"
        >
          <span aria-hidden="true" class="flex items-center justify-center -mt-[3.5px]">&times;</span>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.clamp-padding {
  --lightbox-padding: clamp(calc(var(--spacing) * 3), 4vw, calc(var(--spacing) * 8));
  padding: var(--lightbox-padding);
}

/* Fitted view: the whole image is visible inside the padded viewport. */
.lightbox-fit {
  max-width: calc(100vw - 2 * var(--lightbox-padding));
  max-height: calc(100vh - 2 * var(--lightbox-padding));
}

.lightbox-fade-enter-active,
.lightbox-fade-leave-active {
  transition: opacity 0.2s ease;
}

.lightbox-fade-enter-from,
.lightbox-fade-leave-to {
  opacity: 0;
}
</style>
