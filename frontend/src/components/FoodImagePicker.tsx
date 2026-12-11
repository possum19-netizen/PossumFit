import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, X } from 'lucide-react';

interface Props {
  file: File | null;
  onChange: (file: File | null) => void;
  onError?: (message: string) => void;
}

const isTouchDevice = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * Lets the user pick a food photo from the gallery or take one with the camera.
 * On phones/tablets the native camera app is opened (input capture attribute);
 * on desktop a live webcam preview is shown via getUserMedia.
 */
export const FoodImagePicker: React.FC<Props> = ({ file, onChange, onError }) => {
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const stopWebcam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setWebcamOpen(false);
  };

  useEffect(() => stopWebcam, []);

  useEffect(() => {
    if (webcamOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => undefined);
    }
  }, [webcamOpen]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.files?.[0] || null);
    e.target.value = '';
  };

  const openCamera = async () => {
    if (isTouchDevice() || !navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setWebcamOpen(true);
    } catch {
      // No webcam or permission denied: fall back to the file input.
      onError?.('ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้องหรือเลือกรูปจากเครื่องแทน');
      cameraInputRef.current?.click();
    }
  };

  const takeSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onChange(new File([blob], `food-${Date.now()}.jpg`, { type: 'image/jpeg' }));
        stopWebcam();
      },
      'image/jpeg',
      0.9,
    );
  };

  return (
    <div className="space-y-3">
      <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleInput} className="hidden" />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleInput}
        className="hidden"
      />

      {webcamOpen ? (
        <div className="space-y-2">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full max-h-72 rounded-xl bg-black object-contain"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={takeSnapshot}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold"
            >
              <Camera className="w-4 h-4" /> ถ่ายรูป
            </button>
            <button
              type="button"
              onClick={stopWebcam}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ) : previewUrl ? (
        <div className="relative">
          <img src={previewUrl} alt="รูปอาหาร" className="w-full max-h-72 rounded-xl object-contain bg-slate-100 dark:bg-slate-800" />
          <div className="absolute top-2 right-2 flex gap-1">
            <button
              type="button"
              onClick={openCamera}
              title="ถ่ายใหม่"
              className="p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 shadow"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              title="ลบรูป"
              className="p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 shadow"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={openCamera}
            className="flex flex-col items-center gap-1 py-4 rounded-xl border-2 border-dashed border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 text-sm font-semibold"
          >
            <Camera className="w-6 h-6" />
            ถ่ายรูป
          </button>
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="flex flex-col items-center gap-1 py-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold"
          >
            <ImagePlus className="w-6 h-6" />
            เลือกจากคลังรูป
          </button>
        </div>
      )}
    </div>
  );
};
