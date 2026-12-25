import { useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2, Loader } from "lucide-react";
import { toast } from "sonner";
import useBlogStore from "../../store/blogStore.js";
import ImageCropperModal from "../ImageCropperModal.jsx";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif";

/**
 * Photo upload box: pick or drop a picture, crop it, and it is saved as WebP in the cloud.
 * onChange gets the uploaded link ("" when removed). Nothing is typed by hand.
 */
export default function ImageUpload({
  value,
  onChange,
  label = "Photo",
  hint = "PNG, JPG or WebP. You can crop it before it uploads.",
  aspect = 1,
  recommended = "400 × 400 px (square)",
  round = true,
  fallback = null
}) {
  const uploadImage = useBlogStore((s) => s.uploadImage);
  const fileRef = useRef(null);
  const [picked, setPicked] = useState(null); // { src, name }
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [dragging, setDragging] = useState(false);

  const choose = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose a picture file.");
    setPicked({ src: URL.createObjectURL(file), name: file.name });
  };

  const close = () => {
    if (picked) URL.revokeObjectURL(picked.src);
    setPicked(null);
    setProgress(null);
  };

  const upload = async (file) => {
    setUploading(true);
    setProgress({ stage: "uploading", percent: 0 });
    const res = await uploadImage(file, setProgress);
    setUploading(false);
    if (res.success) {
      onChange(res.url);
      close();
      toast.success("Photo uploaded. Remember to save.");
    } else {
      toast.error(res.message || "The photo didn't upload. Please try again.");
    }
  };

  const shape = round ? "rounded-full" : "rounded-2xl";

  return (
    <div>
      <p className="text-xs font-bold text-slate-700">{label}</p>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files?.[0]); }}
        className={`mt-1.5 flex flex-col gap-4 rounded-2xl border-2 border-dashed p-4 transition sm:flex-row sm:items-center ${
          dragging ? "border-blue-400 bg-blue-50/60" : "border-slate-200 bg-slate-50/50"
        }`}
      >
        <div className={`relative h-20 w-20 shrink-0 overflow-hidden ${shape} bg-white ring-4 ring-white shadow-md`}>
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            fallback || <div className="flex h-full w-full items-center justify-center text-slate-300"><ImagePlus className="h-7 w-7" /></div>
          )}
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40"><Loader className="h-5 w-5 animate-spin text-white" /></div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-700">{value ? "Looking good." : "Drop a picture here, or choose one."}</p>
          <p className="text-[11px] text-slate-500">{hint}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 rounded-xl bg-linear-to-r from-blue-600 to-indigo-500 px-3.5 py-2 text-xs font-bold text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {value ? <RefreshCw className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />}
              {value ? "Change photo" : "Upload photo"}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                disabled={uploading}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            )}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }}
        />
      </div>

      <ImageCropperModal
        isOpen={!!picked}
        imageSrc={picked?.src}
        fileName={picked?.name}
        defaultAspect={aspect}
        recommendedDimensions={recommended}
        onClose={close}
        onCropComplete={upload}
        isUploading={uploading}
        uploadProgress={progress}
      />
    </div>
  );
}
