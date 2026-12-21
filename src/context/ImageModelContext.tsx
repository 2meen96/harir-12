import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ImageModelId =
  | 'gemini-nano-banana-3'
  | 'gemini-3-pro-image'
  | 'gemini-3.1-flash-lite-image';

export type ImageResolution = '1K' | '2K' | '4K';

export interface ImageModelDefinition {
  id: ImageModelId;
  name: string;
  subtitleAr: string;
  badgeAr: string;
  qualityLabelAr: string;
  speedLabelAr: string;
  descriptionAr: string;
  supportedSizes: ImageResolution[];
  supportsImageSizeConfig: boolean;
  /** Approximate USD cost per generated image at each resolution (standard Gemini API paid tier) */
  approxCostUsd: Record<ImageResolution, number>;
}

const IQD_PER_USD = 1500;

export const IMAGE_MODELS: Record<ImageModelId, ImageModelDefinition> = {
  'gemini-nano-banana-3': {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    subtitleAr: 'الأقوى والأحدث',
    badgeAr: 'الأقوى · 4K',
    qualityLabelAr: 'دقة فائقة',
    speedLabelAr: 'متوسط',
    descriptionAr:
      'أقوى نموذج لتوليد وتعديل الصور؛ أدق حفاظ على ملامح الوجه ومسام البشرة مع دعم 1K و2K و4K.',
    supportedSizes: ['1K', '2K', '4K'],
    supportsImageSizeConfig: true,
    approxCostUsd: {
      '1K': 0.14,
      '2K': 0.18,
      '4K': 0.26,
    },
  },
  'gemini-3-pro-image': {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    subtitleAr: 'احترافي Pro 3.0',
    badgeAr: 'احترافي · Pro',
    qualityLabelAr: 'جودة استوديو',
    speedLabelAr: 'متوسط',
    descriptionAr:
      'مثالي للمحاكاة الطبية والتجميلية المركّبة مع واقعية عالية للإضاءة والتفاصيل الدقيقة.',
    supportedSizes: ['1K', '2K', '4K'],
    supportsImageSizeConfig: true,
    approxCostUsd: {
      '1K': 0.134,
      '2K': 0.134,
      '4K': 0.24,
    },
  },
  'gemini-3.1-flash-lite-image': {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana 2 Lite',
    subtitleAr: 'سريع واقتصادي',
    badgeAr: 'الأوفر والأسرع',
    qualityLabelAr: 'جيد جداً',
    speedLabelAr: 'فائق السرعة',
    descriptionAr:
      'استجابة فورية وتكلفة أقل بحوالي 75% — مثالي للتجارب اليومية والمعاينات السريعة المتعددة.',
    supportedSizes: ['1K'],
    supportsImageSizeConfig: false,
    approxCostUsd: {
      '1K': 0.035,
      '2K': 0.035,
      '4K': 0.035,
    },
  },
};

export const IMAGE_MODEL_LIST: ImageModelDefinition[] = [
  IMAGE_MODELS['gemini-nano-banana-3'],
  IMAGE_MODELS['gemini-3-pro-image'],
  IMAGE_MODELS['gemini-3.1-flash-lite-image'],
];

export const DEFAULT_IMAGE_MODEL_ID: ImageModelId = 'gemini-nano-banana-3';
export const DEFAULT_IMAGE_SIZE: ImageResolution = '1K';

const MODEL_STORAGE_KEY = 'aesthetica_image_model_v1';
const SIZE_STORAGE_KEY = 'aesthetica_image_size_v1';

export function isValidImageModelId(val: unknown): val is ImageModelId {
  return (
    val === 'gemini-nano-banana-3' ||
    val === 'gemini-3-pro-image' ||
    val === 'gemini-3.1-flash-lite-image'
  );
}

export function isValidImageResolution(val: unknown): val is ImageResolution {
  return val === '1K' || val === '2K' || val === '4K';
}

export function getEffectiveImageSize(
  modelId: ImageModelId,
  requestedSize: ImageResolution
): ImageResolution {
  const def = IMAGE_MODELS[modelId];
  return def.supportedSizes.includes(requestedSize) ? requestedSize : def.supportedSizes[0];
}

export function getApproxPriceUsd(
  modelId: ImageModelId,
  size: ImageResolution = '1K'
): number {
  const def = IMAGE_MODELS[modelId];
  const effectiveSize = getEffectiveImageSize(modelId, size);
  return def.approxCostUsd[effectiveSize];
}

export function formatApproxPriceUsd(usd: number): string {
  if (usd < 0.05) return `~$${usd.toFixed(3)}`;
  if (Math.round(usd * 1000) % 10 !== 0) return `~$${usd.toFixed(3)}`;
  return `~$${usd.toFixed(2)}`;
}

export function formatApproxPriceIqd(usd: number): string {
  const iqd = Math.round((usd * IQD_PER_USD) / 5) * 5;
  return `~${iqd.toLocaleString('en-US')} د.ع`;
}

export function getStoredImageModelPreference(): {
  model: ImageModelId;
  imageSize: ImageResolution;
  config?: { imageConfig: { imageSize: ImageResolution } };
} {
  let model: ImageModelId = DEFAULT_IMAGE_MODEL_ID;
  let size: ImageResolution = DEFAULT_IMAGE_SIZE;

  if (typeof window !== 'undefined') {
    try {
      const savedModel = window.localStorage.getItem(MODEL_STORAGE_KEY);
      if (isValidImageModelId(savedModel)) {
        model = savedModel;
      }
      const savedSize = window.localStorage.getItem(SIZE_STORAGE_KEY);
      if (isValidImageResolution(savedSize)) {
        size = savedSize;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  const effectiveSize = getEffectiveImageSize(model, size);
  const meta = IMAGE_MODELS[model];

  return {
    model,
    imageSize: effectiveSize,
    config: meta.supportsImageSizeConfig
      ? { imageConfig: { imageSize: effectiveSize } }
      : undefined,
  };
}

interface ImageModelContextValue {
  selectedModel: ImageModelId;
  modelMeta: ImageModelDefinition;
  imageSize: ImageResolution;
  approxCostUsd: number;
  setSelectedModel: (next: ImageModelId) => void;
  setImageSize: (next: ImageResolution) => void;
  getRequestConfig: () => { imageConfig: { imageSize: ImageResolution } } | undefined;
}

const ImageModelContext = createContext<ImageModelContextValue | null>(null);

export function ImageModelProvider({ children }: { children: React.ReactNode }) {
  const [selectedModel, setSelectedModelState] = useState<ImageModelId>(
    () => getStoredImageModelPreference().model
  );
  const [imageSize, setImageSizeState] = useState<ImageResolution>(
    () => getStoredImageModelPreference().imageSize
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(MODEL_STORAGE_KEY, selectedModel);
    } catch {
      // Ignore storage errors
    }
  }, [selectedModel]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIZE_STORAGE_KEY, imageSize);
    } catch {
      // Ignore storage errors
    }
  }, [imageSize]);

  const setSelectedModel = (next: ImageModelId) => {
    setSelectedModelState(next);
    const effective = getEffectiveImageSize(next, imageSize);
    if (effective !== imageSize) {
      setImageSizeState(effective);
    }
  };

  const setImageSize = (next: ImageResolution) => {
    const effective = getEffectiveImageSize(selectedModel, next);
    setImageSizeState(effective);
  };

  const value = useMemo<ImageModelContextValue>(() => {
    const meta = IMAGE_MODELS[selectedModel];
    const effectiveSize = getEffectiveImageSize(selectedModel, imageSize);
    return {
      selectedModel,
      modelMeta: meta,
      imageSize: effectiveSize,
      approxCostUsd: meta.approxCostUsd[effectiveSize],
      setSelectedModel,
      setImageSize,
      getRequestConfig: () =>
        meta.supportsImageSizeConfig
          ? { imageConfig: { imageSize: effectiveSize } }
          : undefined,
    };
  }, [selectedModel, imageSize]);

  return (
    <ImageModelContext.Provider value={value}>
      {children}
    </ImageModelContext.Provider>
  );
}

export function useImageModel(): ImageModelContextValue {
  const ctx = useContext(ImageModelContext);
  if (!ctx) {
    throw new Error('useImageModel must be used within an ImageModelProvider');
  }
  return ctx;
}
