import type { DisplayImage, DisplayImageSize } from '~/utils/media-image';

export type TextImageLayout = 'single' | 'multi' | 'slideshow';

export type TextImageView = {
  src: string;
  srcSmall: string | null;
  srcsetDefault: string | null;
  srcsetSmall: string | null;
  alt: string;
  title: string;
  creator: string;
  /** Link target of the image; null when the image is not linked. */
  link: string | null;
  width?: number;
  height?: number;
  /** Grid cell in the "single" layout (6 columns from sm on, 2 columns below). */
  cellClass: string;
  /** Width of the image inside a slide of the "slideshow" layout. */
  slideClass: string;
  /** Maximum image height in the "single" layout. */
  imageClass: string;
  sizes: string;
  nuxtSizes: string;
};

type ImageSizeLayout = Pick<TextImageView, 'cellClass' | 'slideClass' | 'imageClass' | 'sizes' | 'nuxtSizes'>;

// The image area is at most 800px wide (one column of the 12-column grid from xl on, ~600px).
// Within it, large = full width, medium = 1/2, small = 1/3. Below sm, large and medium take the
// full width and small takes half. The backend caps the delivered resolution per size accordingly
// (2x of the largest slot, see FileReferenceToArray in the TYPO3 backend).
const IMAGE_SIZE_LAYOUTS: Record<DisplayImageSize, ImageSizeLayout> = {
  large: {
    cellClass: 'col-span-2 sm:col-span-6',
    slideClass: 'w-full',
    imageClass: 'max-h-[520px]',
    sizes: '(min-width: 1280px) 600px, (min-width: 864px) 800px, 100vw',
    nuxtSizes: 'xs:100vw md:800px xl:600px'
  },
  medium: {
    cellClass: 'col-span-2 sm:col-span-3',
    slideClass: 'w-full sm:w-1/2',
    imageClass: 'max-h-[360px]',
    sizes: '(min-width: 1280px) 300px, (min-width: 864px) 400px, (min-width: 640px) 50vw, 100vw',
    nuxtSizes: 'xs:100vw sm:50vw md:400px xl:300px'
  },
  small: {
    cellClass: 'col-span-1 sm:col-span-2',
    slideClass: 'w-1/2 sm:w-1/3',
    imageClass: 'max-h-[240px]',
    sizes: '(min-width: 1280px) 200px, (min-width: 864px) 270px, (min-width: 640px) 33vw, 50vw',
    nuxtSizes: 'xs:50vw sm:33vw md:270px xl:200px'
  }
};

const toPositiveOrUndefined = (value?: number | null): number | undefined => {
  return value && value > 0 ? value : undefined;
};

/**
 * Elements without a stored layout (created before the field existed) show all images.
 */
export const resolveTextImageLayout = (value: unknown): TextImageLayout => {
  return value === 'single' || value === 'slideshow' ? value : 'multi';
};

export const toTextImageViews = (images: DisplayImage[]): TextImageView[] => {
  return images
    .map((image): TextImageView | null => {
      const srcDefault = image.urlDefault || null;
      const srcSmall = image.urlSmall || null;
      const src = srcDefault || srcSmall;

      if (!src) {
        return null;
      }

      return {
        src,
        srcSmall,
        srcsetDefault: image.srcsetDefault || null,
        srcsetSmall: image.srcsetSmall || null,
        alt: image.alt ?? '',
        title: image.title ?? '',
        creator: (image.creator ?? '').trim(),
        link: image.link || null,
        width: toPositiveOrUndefined(image.width),
        height: toPositiveOrUndefined(image.height),
        ...IMAGE_SIZE_LAYOUTS[image.imageSize ?? 'large']
      };
    })
    .filter((image): image is TextImageView => Boolean(image));
};

// --- "multi" layout: masonry ---

export type MasonryColumns = TextImageView[][];

export interface TextImageMasonry {
  /** Columns below sm (always 2). */
  mobile: MasonryColumns;
  /** Columns from sm on (2, or 3 from MASONRY_THREE_COLUMNS_FROM images on). */
  desktop: MasonryColumns;
}

/** From this number of images on, the masonry uses three columns from sm on. */
const MASONRY_THREE_COLUMNS_FROM = 5;

// Column widths inside the image area (at most 800px, ~600px from xl on), used for `sizes`.
const MASONRY_SIZES: Record<2 | 3, Pick<TextImageView, 'sizes' | 'nuxtSizes'>> = {
  2: {
    sizes: '(min-width: 1280px) 300px, (min-width: 864px) 400px, 50vw',
    nuxtSizes: 'xs:50vw md:400px xl:300px'
  },
  3: {
    sizes: '(min-width: 1280px) 200px, (min-width: 864px) 270px, (min-width: 640px) 33vw, 50vw',
    nuxtSizes: 'xs:50vw sm:33vw md:270px xl:200px'
  }
};

// Fallback aspect ratio (height / width) when the backend delivers no dimensions.
const DEFAULT_HEIGHT_RATIO = 3 / 4;

const heightRatio = (image: TextImageView): number => {
  return image.width && image.height ? image.height / image.width : DEFAULT_HEIGHT_RATIO;
};

/**
 * Distributes the images over `count` columns of equal width: each image goes into the column that
 * is currently the shortest (leftmost on ties). The heights follow from the image dimensions, so the
 * layout is the same on the server and in the browser (no measuring, no layout shift), images are
 * never cropped and the reading order stays left-to-right, top-to-bottom.
 */
export const distributeIntoColumns = (images: TextImageView[], count: 2 | 3): MasonryColumns => {
  const columns: MasonryColumns = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  // In a masonry column images keep their natural height (no max-height of the size presets).
  const columnOverrides = { imageClass: '', ...MASONRY_SIZES[count] };

  for (const image of images) {
    let target = 0;
    for (let index = 1; index < count; index++) {
      if ((heights[index] ?? 0) < (heights[target] ?? 0)) target = index;
    }
    columns[target]?.push({ ...image, ...columnOverrides });
    heights[target] = (heights[target] ?? 0) + heightRatio(image);
  }

  return columns;
};

export interface TextImageRowItem {
  image: TextImageView;
  /** Width share in the row (= aspect ratio), so all images in the row get the same height. */
  grow: number;
}

/**
 * Two images: one row with equal heights (widths follow the aspect ratios). Masonry would put a wide
 * and a tall image into columns of very different height.
 */
export const buildTextImageRow = (images: TextImageView[]): TextImageRowItem[] => {
  const columnOverrides = { imageClass: '', ...MASONRY_SIZES[2] };
  return images.map((image) => ({
    image: { ...image, ...columnOverrides },
    grow: 1 / heightRatio(image)
  }));
};

/** Masonry for the "multi" layout; the per-image size only applies to the "single"/"slideshow" layouts. */
export const buildTextImageMasonry = (images: TextImageView[]): TextImageMasonry => {
  const desktopCount: 2 | 3 = images.length >= MASONRY_THREE_COLUMNS_FROM ? 3 : 2;
  return {
    mobile: distributeIntoColumns(images, 2),
    desktop: distributeIntoColumns(images, desktopCount)
  };
};
