import type { Directive } from 'vue';
import { useLightbox, type LightboxImage } from '~/composables/useLightbox';

/**
 * Binding value of `v-lightbox`:
 * - an image object → the lightbox is active and opens this image (missing fields fall back to the <img>)
 * - `false` / `null` / `undefined` → the lightbox is inactive, the image behaves like a normal image
 */
export type LightboxBindingValue = LightboxImage | false | null | undefined;

interface LightboxState {
  value: LightboxBindingValue;
  onClick: () => void;
}

const states = new WeakMap<HTMLElement, LightboxState>();

function resolveImageElement(el: HTMLElement): HTMLImageElement | null {
  return el.tagName === 'IMG' ? (el as HTMLImageElement) : el.querySelector('img');
}

function isActive(value: LightboxBindingValue): value is LightboxImage {
  return Boolean(value) && typeof value === 'object';
}

function openFor(el: HTMLElement, value: LightboxImage) {
  const img = resolveImageElement(el);
  const { open } = useLightbox();
  open({
    src: value.src || img?.currentSrc || img?.src || '',
    alt: value.alt ?? img?.alt ?? '',
    width: value.width ?? (img?.naturalWidth || undefined),
    height: value.height ?? (img?.naturalHeight || undefined)
  });
}

function applyState(el: HTMLElement, value: LightboxBindingValue) {
  // Same hand cursor as on links; the zoom cursor only appears inside the lightbox.
  el.style.cursor = isActive(value) ? 'pointer' : '';
}

export const vLightbox: Directive<HTMLElement, LightboxBindingValue> = {
  mounted(el, binding) {
    const state: LightboxState = {
      value: binding.value,
      onClick: () => {
        if (isActive(state.value)) openFor(el, state.value);
      }
    };

    states.set(el, state);
    el.addEventListener('click', state.onClick);
    applyState(el, binding.value);
  },

  updated(el, binding) {
    const state = states.get(el);
    if (!state) return;
    state.value = binding.value;
    applyState(el, binding.value);
  },

  beforeUnmount(el) {
    const state = states.get(el);
    if (!state) return;
    el.removeEventListener('click', state.onClick);
    states.delete(el);
  }
};
