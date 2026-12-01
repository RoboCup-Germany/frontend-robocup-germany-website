import { ref, type InjectionKey, type Ref } from 'vue';

export interface LightboxImage {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
}

const activeImage = ref<LightboxImage | null>(null);

/**
 * Provided by a content element with the lightbox toggle (e.g. T3CeRcgTextimage); every image
 * component below it (e.g. TextImagePicture) picks it up, whatever layout renders it.
 */
export const LIGHTBOX_ENABLED_KEY: InjectionKey<Readonly<Ref<boolean>>> = Symbol('lightbox-enabled');

/**
 * Interprets the "lightbox" toggle of a content element (TYPO3 checkbox: 0/1, sometimes as string).
 * The lightbox is opt-in: anything that is not explicitly enabled counts as disabled.
 */
export function isLightboxEnabled(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') return value.trim() === '1' || value.trim().toLowerCase() === 'true';
  return false;
}

export function useLightbox() {
  function open(image: LightboxImage) {
    if (!image?.src) return;
    activeImage.value = image;
  }

  function close() {
    activeImage.value = null;
  }

  return {
    activeImage,
    open,
    close
  };
}
