import React, { useRef, useState } from "react";
import { Link2, Trash2, Upload } from "lucide-react";
import { resolveDisplayCoverUrl } from "./VinylCard";

interface CoverUploadPanelProps {
  currentCoverUrl: string;
  onSelectCover: (url: string) => void;
}

export const CoverUploadPanel: React.FC<CoverUploadPanelProps> = ({
  currentCoverUrl,
  onSelectCover,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("请选择 PNG、JPG 或 WebP 格式的图片文件");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (result) {
        onSelectCover(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setError("请输入以 http:// 或 https:// 开头的完整图片链接");
      return;
    }
    setError(null);
    onSelectCover(trimmed);
  };

  return (
    <div className="space-y-6">
      {/* Local Upload Dropzone */}
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[#171513]">本地上传唱片封面</h3>
          <span className="text-xs text-[#6B655B]">自动居中裁切为 1:1 方形封套</span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? "border-[#9E2A2B] bg-[#F7EAEA]"
              : "border-[#C7C0B3] bg-white hover:border-[#8D8577]"
          }`}
        >
          <Upload className="mb-2 h-6 w-6 text-[#6B655B]" />
          <div className="text-sm font-medium text-[#171513]">
            拖拽封面图片到此，或点击选择文件
          </div>
          <div className="mt-1 text-xs text-[#787166]">
            支持 JPG / PNG / WebP，保留原图清晰度用于无损导出
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </div>
      </div>

      {/* Paste Direct Image URL */}
      <div className="border-t border-[#DFD9CE] pt-5">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[#171513]">指定网络图片直链</h3>
          <span className="text-xs text-[#6B655B]">服务端代理跨域，确保无损导出</span>
        </div>
        <form onSubmit={handleApplyUrl} className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7A7368]" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/album-cover.jpg"
              className="w-full rounded-md border border-[#D4CEC2] bg-white py-2 pr-3 pl-9 text-sm text-[#171513] placeholder:text-[#968F83] focus:border-[#9E2A2B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!urlInput.trim()}
            className="shrink-0 rounded-md border border-[#CFC8BB] bg-white px-4 py-2 text-xs font-medium text-[#171513] transition-colors hover:bg-[#F1EDE5] disabled:opacity-50 whitespace-nowrap"
          >
            应用图片
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-md border border-[#D8A2A2] bg-[#FAF0F0] px-3 py-2 text-xs text-[#8A2222]">
          {error}
        </div>
      )}

      {/* Current Cover Preview & Clear */}
      {currentCoverUrl && (
        <div className="border-t border-[#DFD9CE] pt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#171513]">当前封面预览</span>
            <button
              type="button"
              onClick={() => onSelectCover("")}
              className="inline-flex items-center gap-1 text-xs text-[#7A7368] hover:text-[#9E2A2B]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>清除当前封面</span>
            </button>
          </div>
          <div className="h-32 w-32 overflow-hidden border border-[#D4CEC2] bg-[#E5E0D5]">
            <img
              src={resolveDisplayCoverUrl(currentCoverUrl)}
              alt="Current cover preview"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      )}
    </div>
  );
};
