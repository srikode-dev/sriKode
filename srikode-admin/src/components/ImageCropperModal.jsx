import { useState, useRef, useCallback } from "react";
import ReactCrop, { centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { 
  X, 
  Check, 
  Crop as CropIcon, 
  Maximize2, 
  Square, 
  RectangleHorizontal,
  Loader
} from "lucide-react";
import { toast } from "sonner";

/**
 * Generates an initial centered crop box based on image dimensions and aspect ratio
 */
function getInitialCrop(mediaWidth, mediaHeight, aspect) {
  if (!aspect) {
    return centerCrop(
      {
        unit: "%",
        width: 90,
        height: 90,
      },
      mediaWidth,
      mediaHeight
    );
  }

  return centerCrop(
    makeAspectCrop(
      {
        unit: "%",
        width: 90,
      },
      aspect,
      mediaWidth,
      mediaHeight
    ),
    mediaWidth,
    mediaHeight
  );
}

// The cropped image is only an intermediate: the backend does the real WebP compression (sharp).
// Keep it near-lossless but small enough for the 4MB upload limit.
const MAX_SOURCE_WIDTH = 2400;
const MAX_UPLOAD_BYTES = 3.8 * 1024 * 1024;
const EXPORT_QUALITIES = [0.95, 0.9, 0.85, 0.8];

const canvasToBlob = (canvas, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));

/**
 * Crops an HTMLImageElement region into a high-quality intermediate WebP File for server-side conversion
 */
async function generateCroppedFile(image, crop, originalFileName) {
  const canvas = document.createElement("canvas");
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;

  // Real pixel values of cropped area
  const pixelX = Math.round(crop.x * scaleX);
  const pixelY = Math.round(crop.y * scaleY);
  const pixelWidth = Math.round(crop.width * scaleX);
  const pixelHeight = Math.round(crop.height * scaleY);

  // Downscale very large crops; the server caps output at 1920px anyway
  const outScale = Math.min(1, MAX_SOURCE_WIDTH / pixelWidth);
  canvas.width = Math.round(pixelWidth * outScale);
  canvas.height = Math.round(pixelHeight * outScale);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not initialize 2D canvas context");

  // High quality image smoothing
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    image,
    pixelX,
    pixelY,
    pixelWidth,
    pixelHeight,
    0,
    0,
    canvas.width,
    canvas.height
  );

  // Highest quality that fits the upload limit
  let blob = null;
  for (const quality of EXPORT_QUALITIES) {
    blob = await canvasToBlob(canvas, quality);
    if (blob && blob.size <= MAX_UPLOAD_BYTES) break;
  }
  if (!blob) throw new Error("Failed to export cropped image");
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error("Cropped image is too large to upload");

  const baseName = (originalFileName || "image").replace(/\.[^/.]+$/, "");
  const file = new File([blob], `${baseName}.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  });

  return { file, pixelWidth, pixelHeight, blobSize: blob.size };
}

const UPLOAD_STEPS = [
  { key: "preparing", label: "Preparing crop" },
  { key: "uploading", label: "Uploading image" },
  { key: "converting", label: "Converting to WebP & saving to cloud" },
];

export default function ImageCropperModal({
  isOpen,
  imageSrc,
  fileName = "image.png",
  defaultAspect = 16 / 9,
  recommendedDimensions = "1200 × 630 px",
  onClose,
  onCropComplete,
  isUploading = false,
  uploadProgress = null, // { stage: "uploading" | "converting", percent }
}) {
  const [crop, setCrop] = useState();
  const [completedCrop, setCompletedCrop] = useState(null);
  const [aspect, setAspect] = useState(defaultAspect);
  const [isProcessing, setIsProcessing] = useState(false);
  const imgRef = useRef(null);

  // Setup initial crop when the image finishes loading in the browser DOM
  const [imgSize, setImgSize] = useState(null); // natural vs displayed size, for the size badge

  const onImageLoad = useCallback((e) => {
    const { width, height, naturalWidth, naturalHeight } = e.currentTarget;
    setImgSize({ width, height, naturalWidth, naturalHeight });
    const initialCrop = getInitialCrop(width, height, aspect);
    setCrop(initialCrop);
    setCompletedCrop(initialCrop);
  }, [aspect]);

  // Handle changing aspect ratio presets
  const handleAspectChange = (newAspect) => {
    setAspect(newAspect);
    if (imgRef.current) {
      const { width, height } = imgRef.current;
      const updatedCrop = getInitialCrop(width, height, newAspect);
      setCrop(updatedCrop);
      setCompletedCrop(updatedCrop);
    }
  };

  // Compute live pixel dimensions for the size indicator
  let currentWidth = 0;
  let currentHeight = 0;
  if (imgSize && completedCrop?.width && completedCrop?.height) {
    const scaleX = imgSize.naturalWidth / imgSize.width;
    const scaleY = imgSize.naturalHeight / imgSize.height;
    currentWidth = Math.round(completedCrop.width * scaleX);
    currentHeight = Math.round(completedCrop.height * scaleY);
  }

  // Handle the save and upload process
  const handleSaveCrop = async () => {
    if (!imgRef.current || !completedCrop) return;

    try {
      setIsProcessing(true);
      const { file, pixelWidth, pixelHeight, blobSize } = await generateCroppedFile(
        imgRef.current,
        completedCrop,
        fileName
      );
      setIsProcessing(false);

      await onCropComplete(file, { pixelWidth, pixelHeight, blobSize });
    } catch (err) {
      console.error("Error cropping image:", err);
      toast.error(err.message || "Couldn't crop the image. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const busy = isProcessing || isUploading;
  const activeStage = isProcessing ? "preparing" : uploadProgress?.stage || "uploading";
  const activeIndex = UPLOAD_STEPS.findIndex((s) => s.key === activeStage);

  if (!isOpen || !imageSrc) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <CropIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Crop Image</h3>
              <p className="text-xs text-slate-500">
                Adjust the crop box to frame your image.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing || isUploading}
            className="rounded-xl p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition disabled:opacity-50"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toolbar: Aspect Ratios & Dimension Indicators */}
        <div className="px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Preset Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-slate-400 uppercase text-[10px] mr-1">Aspect:</span>
            <button
              type="button"
              onClick={() => handleAspectChange(16 / 9)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition ${
                aspect === 16 / 9
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <RectangleHorizontal className="h-3.5 w-3.5" />
              16:9 (Cover)
            </button>
            <button
              type="button"
              onClick={() => handleAspectChange(1)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition ${
                aspect === 1
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Square className="h-3.5 w-3.5" />
              1:1 (Square)
            </button>
            <button
              type="button"
              onClick={() => handleAspectChange(4 / 3)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition ${
                aspect === 4 / 3
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              4:3
            </button>
            <button
              type="button"
              onClick={() => handleAspectChange(undefined)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition ${
                aspect === undefined
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Free
            </button>
          </div>

          {/* Live Resolution Badges */}
          <div className="flex items-center gap-2 flex-wrap ml-auto">
            {recommendedDimensions && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 text-amber-700 font-semibold border border-amber-200/60">
                Recommended: <strong className="text-amber-900">{recommendedDimensions}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-bold border border-blue-200/70">
              Current: <strong className="text-blue-900 font-mono">{currentWidth && currentHeight ? `${currentWidth} × ${currentHeight} px` : "—"}</strong>
            </span>
          </div>
        </div>

        {/* Cropper Viewport */}
        <div className="relative flex-1 overflow-auto bg-slate-950/90 p-4 sm:p-6 flex items-center justify-center min-h-[300px] max-h-[55vh]">
          {/* Convert & upload progress overlay */}
          {busy && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl border border-slate-700/60 bg-slate-900/90 p-5 shadow-2xl">
                <div className="mb-4 flex items-center gap-2.5">
                  <Loader className="h-5 w-5 animate-spin text-blue-400" />
                  <p className="text-sm font-bold text-white">Converting &amp; uploading image…</p>
                </div>

                <ol className="space-y-2.5">
                  {UPLOAD_STEPS.map((step, i) => {
                    const done = i < activeIndex;
                    const active = i === activeIndex;
                    return (
                      <li key={step.key} className="flex items-center gap-2.5 text-xs">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            done
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : active
                              ? "border-blue-400 text-blue-400"
                              : "border-slate-600 text-slate-600"
                          }`}
                        >
                          {done ? (
                            <Check className="h-3 w-3" />
                          ) : active ? (
                            <Loader className="h-3 w-3 animate-spin" />
                          ) : (
                            i + 1
                          )}
                        </span>
                        <span className={done ? "text-slate-400" : active ? "font-semibold text-white" : "text-slate-500"}>
                          {step.label}
                          {active && step.key === "uploading" && uploadProgress?.percent != null && (
                            <span className="ml-1 font-mono text-blue-300">{uploadProgress.percent}%</span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {/* Progress bar: real % while uploading, indeterminate while the server converts */}
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-700/70">
                  {activeStage === "uploading" ? (
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-200"
                      style={{ width: `${uploadProgress?.percent || 0}%` }}
                    />
                  ) : (
                    <div className="h-full w-full animate-pulse rounded-full bg-linear-to-r from-blue-500 via-indigo-400 to-emerald-400" />
                  )}
                </div>
              </div>
            </div>
          )}
          <ReactCrop
            crop={crop}
            onChange={(_, percentCrop) => setCrop(percentCrop)}
            onComplete={(c) => setCompletedCrop(c)}
            aspect={aspect}
            className="max-h-[50vh] rounded-lg shadow-lg border border-slate-700/50"
          >
            <img
              ref={imgRef}
              alt="Crop target"
              src={imageSrc}
              onLoad={onImageLoad}
              className="max-h-[50vh] w-auto max-w-full object-contain select-none"
            />
          </ReactCrop>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-white border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing || isUploading}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveCrop}
            disabled={isProcessing || isUploading || !currentWidth}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white shadow-sm hover:shadow transition disabled:opacity-50 cursor-pointer"
          >
            {busy ? (
              <>
                <Loader className="h-4 w-4 animate-spin" />
                {activeStage === "converting" ? "Converting..." : activeStage === "uploading" ? "Uploading..." : "Processing..."}
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                Crop &amp; Upload
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
