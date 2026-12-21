import React, { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { X, Check, Monitor, Smartphone, Square, Maximize } from 'lucide-react';

interface CropModalProps {
  imageSrc: string;
  onCropCancel: () => void;
  onCropComplete: (croppedImageBase64: string) => void;
}

export default function CropModal({ imageSrc, onCropCancel, onCropComplete }: CropModalProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

  const [aspect, setAspect] = useState<number | undefined>(undefined);
  const [originalAspect, setOriginalAspect] = useState<number>(1);

  const onCropCompleteEvent = useCallback((_croppedArea: any, croppedAreaPixelsVal: any) => {
    setCroppedAreaPixels(croppedAreaPixelsVal);
  }, []);

  const onMediaLoaded = useCallback((mediaSize: { width: number; height: number }) => {
    setOriginalAspect(mediaSize.width / mediaSize.height);
  }, []);

  const currentAspect = aspect || originalAspect;

  const createImage = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.src = url;
    });

  const getCroppedImg = async (src: string, pixelCrop: any): Promise<string> => {
    const image = await createImage(src);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      return '';
    }

    const MAX_DIMENSION = 1024;
    let targetWidth = pixelCrop.width;
    let targetHeight = pixelCrop.height;

    if (targetWidth > MAX_DIMENSION || targetHeight > MAX_DIMENSION) {
      if (targetWidth > targetHeight) {
        targetHeight = Math.round((targetHeight * MAX_DIMENSION) / targetWidth);
        targetWidth = MAX_DIMENSION;
      } else {
        targetWidth = Math.round((targetWidth * MAX_DIMENSION) / targetHeight);
        targetHeight = MAX_DIMENSION;
      }
    }

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    ctx.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      targetWidth,
      targetHeight
    );

    return canvas.toDataURL('image/jpeg', 0.8);
  };

  const handleDone = async () => {
    if (croppedAreaPixels) {
      try {
        const croppedBase64 = await getCroppedImg(imageSrc, croppedAreaPixels);
        onCropComplete(croppedBase64);
      } catch (e) {
        console.error(e);
        onCropCancel();
      }
    }
  };

  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center bg-brand-ink/80 backdrop-blur-sm p-4">
      <div className="bg-brand-canvas border-2 border-brand-ink rounded-2xl w-full max-w-2xl h-[85vh] flex flex-col overflow-hidden shadow-2xl relative">
        {/* Header */}
        <div className="px-5 py-3.5 bg-brand-ink text-brand-on-ink flex justify-between items-center">
          <h3 className="font-serif text-xl font-bold text-brand-on-ink">قص وضبط أبعاد الصورة</h3>
          <button
            type="button"
            onClick={onCropCancel}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-brand-on-ink/15 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Cropper Container */}
        <div className="flex-1 relative bg-brand-ink/20">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={currentAspect}
            onCropChange={setCrop}
            onCropComplete={onCropCompleteEvent}
            onMediaLoaded={onMediaLoaded}
            onZoomChange={setZoom}
          />
        </div>

        {/* Controls: Aspect Ratio */}
        <div className="p-3 border-t border-brand-ink/20 bg-brand-canvas flex justify-center gap-2 overflow-x-auto">
          {[
            { label: 'الأصلي', value: undefined, icon: Maximize },
            { label: '3:4', value: 3 / 4, icon: Smartphone },
            { label: '1:1', value: 1, icon: Square },
            { label: '16:9', value: 16 / 9, icon: Monitor }
          ].map((ratio) => {
            const Icon = ratio.icon;
            const active = aspect === ratio.value;
            return (
              <button
                key={ratio.label}
                type="button"
                onClick={() => setAspect(ratio.value)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                  active
                    ? 'bg-brand-ink text-brand-on-ink'
                    : 'bg-brand-elevated text-brand-ink border border-brand-ink/25 hover:border-brand-ink'
                }`}
              >
                <Icon size={14} />
                <span>{ratio.label}</span>
              </button>
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="p-4 border-t border-brand-ink/20 bg-brand-elevated flex flex-col sm:flex-row items-center gap-4">
          <div className="flex-1 w-full relative flex items-center gap-3">
            <span className="text-xs font-bold text-brand-ink shrink-0">التقريب</span>
            <input
              type="range"
              value={zoom}
              min={1}
              max={3}
              step={0.1}
              aria-label="التقريب"
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full h-1.5 bg-brand-ink/25 rounded-lg appearance-none cursor-pointer"
            />
          </div>
          <button
            type="button"
            onClick={handleDone}
            className="lux-button-solid py-3 px-6 text-xs flex items-center gap-2 rounded-xl w-full sm:w-auto justify-center"
          >
            <Check size={15} />
            <span>اعتماد القص</span>
          </button>
        </div>
      </div>
    </div>
  );
}
