import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookmarkPlus,
  Box,
  Check,
  FilePlus2,
  Maximize2,
  Printer,
  X,
  ZoomIn,
} from "lucide-react";
import {
  BLANK_CARD,
  BLOWIN_PRESET,
  PAPER_STOCK_OPTIONS,
  PRINT_SIZE_OPTIONS,
  WYNTON_PRESET,
  type PaperStock,
  type VinylCardData,
} from "./types/card";
import { VinylCard } from "./components/VinylCard";
import { VinylCard3DViewer } from "./components/VinylCard3DViewer";
import { CoverUploadPanel } from "./components/CoverUploadPanel";
import { CardEditorPanel } from "./components/CardEditorPanel";
import { SavedArchivePanel } from "./components/SavedArchivePanel";
import { PrintSheetModal } from "./components/PrintSheetModal";
import {
  exportA4SheetToLosslessPng,
  triggerBlobDownload,
} from "./utils/cardExporter";
import { exportCardToEditablePdf } from "./utils/pdfExporter";

type StudioTab = "edit" | "cover" | "archive";

const STORAGE_ARCHIVE_KEY = "sleevenote_saved_cards_v1";

interface ResolvedLinkPayload {
  source?: string;
  title?: string;
  artist?: string;
  genre?: string;
  personnel?: string;
  originalLabel?: string;
  originalYear?: string;
  originalRegion?: string;
  reissueLabel?: string;
  reissueYear?: string;
  reissueRegion?: string;
  catalogNumber?: string;
  format?: string;
  notes?: string;
  coverArtCredit?: string;
  coverUrl?: string;
  tracklist?: string[];
}

function normalizeCard(c: VinylCardData): VinylCardData {
  return {
    ...c,
    originalRegion: c.originalRegion ?? "",
    purchaseChannel: c.purchaseChannel ?? "",
    purchaseDate: c.purchaseDate ?? "",
    purchasePrice: c.purchasePrice ?? "",
    showPurchaseFlap: c.showPurchaseFlap ?? true,
    coverShadow: c.coverShadow ?? "none",
    tracklist: Array.isArray(c.tracklist) ? c.tracklist : [],
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>("edit");
  const [card, setCard] = useState<VinylCardData>(WYNTON_PRESET);
  const [savedCards, setSavedCards] = useState<VinylCardData[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ARCHIVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as VinylCardData[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(normalizeCard);
        }
      }
    } catch {
      // ignore storage errors
    }
    return [WYNTON_PRESET, BLOWIN_PRESET];
  });

  const [exportWidth, setExportWidth] = useState<number>(3000);

  const [notice, setNotice] = useState<{
    type: "info" | "error" | "success";
    message: string;
  } | null>(null);

  const [printOpen, setPrintOpen] = useState(false);
  const [isTwoUp, setIsTwoUp] = useState(false);
  const [includePurchaseInfo, setIncludePurchaseInfo] = useState(true);
  const [includeRulers, setIncludeRulers] = useState(true);
  const [slotIds, setSlotIds] = useState<[string, string]>([
    WYNTON_PRESET.id,
    BLOWIN_PRESET.id,
  ]);
  const [savedJustNow, setSavedJustNow] = useState(false);

  // Fixed preview fit scaling (editor preview ALWAYS shows Front + Flipped Back square side-by-side)
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState<number>(0.68);

  // Detail Zoom Modal with Gaussian-blurred background, stepless wheel zoom & drag pan
  const zoomOverlayRef = useRef<HTMLDivElement | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomMode, setZoomMode] = useState<"2d" | "3d">("2d");
  const [zoomScale, setZoomScale] = useState<number>(0.9);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingZoom, setIsDraggingZoom] = useState(false);
  const zoomDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    startedOnCard: boolean;
  } | null>(null);

  const sizeSpec =
    PRINT_SIZE_OPTIONS[card.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];
  const previewGapPx = 28;
  const totalStageWidthPx = sizeSpec.widthPxPreview * 2 + previewGapPx;
  const totalStageHeightPx = sizeSpec.frontHeightPxPreview + 32;

  const widthCm = (sizeSpec.widthMm / 10).toFixed(1);
  const frontHeightCm = (sizeSpec.frontHeightMm / 10).toFixed(1);
  const backHeightCm = (sizeSpec.backHeightMm / 10).toFixed(1);
  const fullUnfoldedMm = sizeSpec.backHeightMm + sizeSpec.frontHeightMm;
  const fullUnfoldedCm = (fullUnfoldedMm / 10).toFixed(1);
  const fullA4VerticalWhitespaceCm = ((297 - fullUnfoldedMm) / 10).toFixed(1);

  const activeSheetHeightMm = includePurchaseInfo
    ? sizeSpec.backHeightMm + sizeSpec.frontHeightMm
    : sizeSpec.frontHeightMm;
  const activeSheetHeightCm = (activeSheetHeightMm / 10).toFixed(1);

  useEffect(() => {
    const el = previewStageRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(260, rect.width - 48);
      const availH = Math.max(320, rect.height - 56);
      const scaleW = availW / totalStageWidthPx;
      const scaleH = availH / totalStageHeightPx;
      const next = Math.min(1, scaleW, scaleH);
      setPreviewScale(Math.max(0.3, Number(next.toFixed(3))));
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    window.addEventListener("resize", updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, [totalStageWidthPx, totalStageHeightPx]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomOpen(false);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      const st = zoomDragRef.current;
      if (!st || !st.active) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (!st.moved && Math.hypot(dx, dy) > 4) {
        st.moved = true;
      }
      if (st.moved) {
        setPanOffset({ x: st.originX + dx, y: st.originY + dy });
      }
    };
    const onPointerUp = () => {
      const st = zoomDragRef.current;
      if (!st) return;
      zoomDragRef.current = null;
      setIsDraggingZoom(false);
      if (!st.moved && !st.startedOnCard) {
        setZoomOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    const overlayEl = zoomOverlayRef.current;
    const onWheelNative = (e: WheelEvent) => {
      if (zoomMode !== "2d") return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0014);
      setZoomScale((prev) => Math.min(4.0, Math.max(0.35, prev * factor)));
    };
    overlayEl?.addEventListener("wheel", onWheelNative, { passive: false });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      overlayEl?.removeEventListener("wheel", onWheelNative);
    };
  }, [zoomOpen, zoomMode]);

  const openZoomModal = () => {
    setZoomScale(0.85);
    setPanOffset({ x: 0, y: 0 });
    setZoomOpen(true);
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ARCHIVE_KEY, JSON.stringify(savedCards));
    } catch {
      // ignore quota error
    }
  }, [savedCards]);

  const showNotice = (
    type: "info" | "error" | "success",
    message: string
  ) => {
    setNotice({ type, message });
  };

  const handleResolveUrl = async (url: string) => {
    setNotice(null);
    const resp = await fetch("/api/resolve-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });

    const data = (await resp.json()) as ResolvedLinkPayload & { error?: string };
    if (!resp.ok) {
      throw new Error(data.error || "链接解析失败");
    }

    if (data.source === "image" && data.coverUrl) {
      setCard((prev) => ({
        ...prev,
        coverUrl: data.coverUrl!,
        updatedAt: Date.now(),
      }));
      showNotice("success", "已载入图片链接作为专辑封面");
      return;
    }

    setCard((prev) => ({
      ...prev,
      id: `card-${Date.now()}`,
      genre: data.genre || prev.genre || "Music / Album",
      title: data.title || prev.title,
      coverUrl: data.coverUrl || prev.coverUrl,
      personnel: data.personnel || data.artist || "",
      originalLabel: data.originalLabel || "",
      originalYear: data.originalYear || "",
      originalRegion: data.originalRegion || "",
      reissueLabel: data.reissueLabel || "",
      reissueYear: data.reissueYear || "",
      reissueRegion: data.reissueRegion || "",
      catalogNumber: data.catalogNumber || "",
      purchaseChannel: "",
      purchaseDate: "",
      purchasePrice: "",
      showPurchaseFlap: prev.showPurchaseFlap,
      tagline: "",
      editionInfo: data.notes
        ? data.notes.slice(0, 240)
        : data.format
          ? `来源平台：${data.format}`
          : "",
      awardsAndReviews: [],
      tracklist: Array.isArray(data.tracklist) ? data.tracklist : [],
      musicalCharacteristics: [],
      coverArtCredit: data.coverArtCredit || "",
      coverArtNote: "",
      updatedAt: Date.now(),
    }));

    const trackNote =
      Array.isArray(data.tracklist) && data.tracklist.length > 0
        ? `（含 ${data.tracklist.length} 首曲目）`
        : "";
    showNotice(
      "success",
      `已解析并导入《${data.title || "专辑"}》基础信息与封面${trackNote}，可继续手动完善卡片文字`
    );
  };

  const cardPoolMap = new Map<string, VinylCardData>();
  cardPoolMap.set(card.id, card);
  savedCards.forEach((c) => {
    if (!cardPoolMap.has(c.id)) cardPoolMap.set(c.id, c);
  });

  const activeSheetCards: VinylCardData[] = (isTwoUp ? slotIds : [slotIds[0]]).map(
    (id) => {
      const base = cardPoolMap.get(id) ?? card;
      return {
        ...base,
        printSize: card.printSize,
        showCropMarks: card.showCropMarks,
        showPurchaseFlap: includePurchaseInfo,
      };
    }
  );

  const handleExportPng = async () => {
    setNotice(null);
    try {
      const blob = await exportA4SheetToLosslessPng(activeSheetCards, {
        targetWidthPx: exportWidth,
        includePurchaseInfo,
        includeRulers: false,
      });
      const safeTitle = (activeSheetCards[0]?.title || "vinyl-card")
        .replace(/[\\/:*?"<>|]/g, "-")
        .trim();
      triggerBlobDownload(
        blob,
        `${safeTitle}-A4-${isTwoUp ? "two-up" : "single"}-${exportWidth}px.png`
      );
      showNotice(
        "success",
        `已导出 A4 无损高清 PNG（与预览完全一致，宽 ${exportWidth}px，无标尺）`
      );
    } catch (err) {
      showNotice(
        "error",
        err instanceof Error ? err.message : "导出无损 PNG 失败"
      );
    }
  };

  const handleExportPdf = async () => {
    setNotice(null);
    try {
      const blob = await exportCardToEditablePdf(activeSheetCards, {
        includePurchaseInfo,
        includeRulers: false,
      });
      const safeTitle = (activeSheetCards[0]?.title || "vinyl-card")
        .replace(/[\\/:*?"<>|]/g, "-")
        .trim();
      triggerBlobDownload(
        blob,
        `${safeTitle}-A4-${isTwoUp ? "two-up" : "single"}.pdf`
      );
      showNotice(
        "success",
        "已生成 A4 无损超清 PDF（与预览完全一致，无标尺）"
      );
    } catch (err) {
      showNotice(
        "error",
        err instanceof Error ? err.message : "导出可编辑 PDF 失败"
      );
    }
  };

  const handleSaveToArchive = () => {
    const cleanId =
      card.id.startsWith("preset-") || card.id === "custom-blank"
        ? `card-${Date.now()}`
        : card.id;
    const toSave: VinylCardData = {
      ...card,
      id: cleanId,
      updatedAt: Date.now(),
    };
    setCard(toSave);
    setSavedCards((prev) => {
      const exists = prev.some((c) => c.id === cleanId);
      if (exists) {
        return prev.map((c) => (c.id === cleanId ? toSave : c));
      }
      return [toSave, ...prev];
    });
    setSavedJustNow(true);
    setTimeout(() => setSavedJustNow(false), 1800);
    showNotice("success", `《${toSave.title || "未命名卡片"}》已保存至本地档案库`);
  };

  const handleLoadPreset = (preset: "blowin" | "wynton" | "blank") => {
    if (preset === "blowin") {
      setCard({ ...BLOWIN_PRESET });
    } else if (preset === "wynton") {
      setCard({ ...WYNTON_PRESET });
    } else {
      setCard({ ...BLANK_CARD, id: `custom-${Date.now()}` });
    }
    setActiveTab("edit");
  };

  const openPrintAndExportModal = () => {
    setSlotIds((prev) => {
      const validIds = new Set([card.id, ...savedCards.map((c) => c.id)]);
      const firstValid = validIds.has(prev[0]) ? prev[0] : card.id;
      const secondValid = validIds.has(prev[1])
        ? prev[1]
        : savedCards.find((c) => c.id !== firstValid)?.id ?? firstValid;
      if (firstValid !== card.id && secondValid !== card.id) {
        return [card.id, firstValid];
      }
      return [firstValid, secondValid];
    });
    setPrintOpen(true);
  };

  const printTopMarginMm = Math.max(12, (297 - activeSheetHeightMm) / 2);

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#171513] lg:h-screen lg:overflow-hidden">
      {/* Studio UI (hidden when printing) */}
      <div className="no-print flex min-h-screen flex-col lg:h-full">
        {/* Top Bar Contract: 3 zones */}
        <header className="sticky top-0 z-30 flex shrink-0 items-center justify-between gap-8 border-b border-[#DED8CC] bg-[#F7F4EE]/95 px-6 py-3.5 backdrop-blur-sm">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("edit");
            }}
            style={{ fontFamily: "var(--font-display)" }}
            className="text-xl font-semibold tracking-tight text-[#171513] whitespace-nowrap shrink-0"
          >
            SleeveNote
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("edit")}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "edit"
                  ? "border-[#9E2A2B] text-[#171513]"
                  : "border-transparent text-[#666056] hover:text-[#171513]"
              }`}
            >
              信息录入
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("cover")}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "cover"
                  ? "border-[#9E2A2B] text-[#171513]"
                  : "border-transparent text-[#666056] hover:text-[#171513]"
              }`}
            >
              封面上传
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("archive")}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "archive"
                  ? "border-[#9E2A2B] text-[#171513]"
                  : "border-transparent text-[#666056] hover:text-[#171513]"
              }`}
            >
              已存卡片（{savedCards.length}）
            </button>
          </nav>

          <div className="hidden sm:block" />
        </header>

        {/* Mobile Tab Switcher */}
        <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#DED8CC] bg-[#EFECE5] px-4 py-2 md:hidden">
          {(
            [
              { id: "edit", label: "信息录入" },
              { id: "cover", label: "封面上传" },
              { id: "archive", label: `已存卡片 (${savedCards.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? "bg-white text-[#171513]"
                  : "text-[#666056]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Main Studio Split Workbench: Left scrolls independently, Right stays fixed */}
        <main className="flex w-full flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden">
          {/* Left Column: Independently scrollable settings & editing panel (scrollbar hidden) */}
          <section className="no-scrollbar w-full border-b border-[#DED8CC] px-6 py-6 lg:h-full lg:w-[540px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0 xl:w-[580px]">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#DFD9CE] pb-4">
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-[#171513]">
                  唱片档案卡编排台
                </h1>
                <p className="mt-0.5 text-xs text-[#6B655B]">
                  支持流媒体链接解析导入、本地封面上传与全手动精准排版
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleLoadPreset("blank")}
                className="inline-flex items-center gap-1.5 rounded border border-[#CFC8BB] bg-white px-3 py-1.5 text-xs font-medium text-[#171513] transition-colors hover:bg-[#EFECE5] whitespace-nowrap"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>新建空白卡</span>
              </button>
            </div>

            {notice && (
              <div
                className={`mb-5 flex items-center justify-between rounded-md border px-3.5 py-2.5 text-xs ${
                  notice.type === "error"
                    ? "border-[#D8A2A2] bg-[#FAF0F0] text-[#8A2222]"
                    : notice.type === "success"
                      ? "border-[#B8CEBF] bg-[#EEF5F0] text-[#1E4F2F]"
                      : "border-[#D4CEC2] bg-[#EFECE5] text-[#3D3932]"
                }`}
              >
                <span>{notice.message}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="ml-3 shrink-0 font-medium underline"
                >
                  关闭
                </button>
              </div>
            )}

            {activeTab === "edit" && (
              <CardEditorPanel
                card={card}
                onChange={setCard}
                onResolveUrl={handleResolveUrl}
              />
            )}

            {activeTab === "cover" && (
              <CoverUploadPanel
                currentCoverUrl={card.coverUrl}
                onSelectCover={(url) =>
                  setCard((prev) => ({
                    ...prev,
                    coverUrl: url,
                    updatedAt: Date.now(),
                  }))
                }
              />
            )}

            {activeTab === "archive" && (
              <SavedArchivePanel
                savedCards={savedCards}
                activeCardId={card.id}
                onLoadCard={(loaded) => {
                  setCard(normalizeCard({ ...loaded }));
                  setActiveTab("edit");
                  showNotice("info", `已载入《${loaded.title}》`);
                }}
                onDeleteCard={(id) =>
                  setSavedCards((prev) => prev.filter((c) => c.id !== id))
                }
                onLoadPreset={handleLoadPreset}
              />
            )}
          </section>

          {/* Right Column: Fixed Preview Stage (separated Front + Folded Back square + cm dimensions) */}
          <section className="flex flex-1 flex-col bg-[#EAE5DC] lg:h-full lg:overflow-hidden">
            <div className="no-scrollbar glass-toolbar flex shrink-0 items-center justify-between gap-2 overflow-x-auto px-4 py-2.5">
              <div className="flex shrink-0 items-center gap-3">
                <div className="hidden xl:flex items-center font-mono text-[11px] text-[#59534A] tabular-nums whitespace-nowrap">
                  正面 {widthCm}×{frontHeightCm} cm · 背面 {widthCm}×{backHeightCm} cm
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={openZoomModal}
                  className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171513] transition-colors hover:bg-[#FAF8F3] whitespace-nowrap shrink-0"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  <span>放大查看</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveToArchive}
                  className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171513] transition-colors hover:bg-[#FAF8F3] whitespace-nowrap shrink-0"
                >
                  {savedJustNow ? (
                    <Check className="h-3.5 w-3.5 text-[#1E4F2F]" />
                  ) : (
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  )}
                  <span>{savedJustNow ? "已保存" : "保存至档案库"}</span>
                </button>

                <button
                  type="button"
                  onClick={openPrintAndExportModal}
                  className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171513] transition-colors hover:bg-[#FAF8F3] whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>排版 / 导出</span>
                </button>
              </div>
            </div>

            {/* Fixed Auto-Fit Side-by-Side Post-Fold Preview Stage */}
            <div
              ref={previewStageRef}
              className="relative flex flex-1 items-center justify-center overflow-hidden px-6 py-5"
            >
              <div
                className="relative shrink-0"
                style={{
                  width: `${totalStageWidthPx * previewScale}px`,
                  height: `${totalStageHeightPx * previewScale}px`,
                }}
              >
                <div
                  className="flex items-start"
                  style={{
                    width: `${totalStageWidthPx}px`,
                    height: `${totalStageHeightPx}px`,
                    gap: `${previewGapPx}px`,
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                  }}
                >
                  {/* Front Face */}
                  <div className="flex shrink-0 flex-col">
                    <div className="mb-2 flex items-center justify-between font-mono text-[13px] font-medium text-[#544E45] tabular-nums">
                      <span>卡片正面</span>
                      <span>
                        {widthCm} × {frontHeightCm} cm
                      </span>
                    </div>
                    <div className="shadow-[0_14px_38px_rgba(23,21,19,0.14)] ring-1 ring-black/5">
                      <VinylCard card={card} viewMode="front" />
                    </div>
                  </div>

                  {/* Separated Flipped Back Face (Always visible in editor preview) */}
                  <div className="flex shrink-0 flex-col">
                    <div className="mb-2 flex items-center justify-between font-mono text-[13px] font-medium text-[#544E45] tabular-nums">
                      <span>背面折页（对折后效果）</span>
                      <span>
                        {widthCm} × {backHeightCm} cm
                      </span>
                    </div>
                    <div className="shadow-[0_14px_38px_rgba(23,21,19,0.14)] ring-1 ring-black/5">
                      <VinylCard card={card} viewMode="back" />
                    </div>
                    <div className="mt-4 border-t border-[#C9C2B6] pt-2.5 text-[12px] leading-relaxed text-[#5D574D] tabular-nums">
                      <div>
                        A4 一体打印尺寸：{widthCm} × {fullUnfoldedCm} cm
                      </div>
                      <div className="mt-0.5 opacity-80">
                        A4 纸总高 29.7 cm，上下合计预留 {fullA4VerticalWhitespaceCm} cm 裁切余白
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* Zoom & 3D Physical Folded Model Lightbox */}
      <AnimatePresence>
        {zoomOpen && (
          <motion.div
            ref={zoomOverlayRef}
            key="zoom-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className={`no-print fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none ${
              zoomMode === "3d"
                ? "bg-[#E7E2D8]"
                : isDraggingZoom
                  ? "cursor-grabbing"
                  : "cursor-grab"
            }`}
            role="dialog"
            aria-modal="true"
            aria-label="卡片细节放大与 3D 实体预览"
            onDragStart={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (zoomMode !== "2d" || e.button !== 0) return;
              const target = e.target as HTMLElement;
              if (target.closest("[data-zoom-toolbar]")) return;
              zoomDragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                originX: panOffset.x,
                originY: panOffset.y,
                moved: false,
                startedOnCard: Boolean(target.closest("[data-zoom-card]")),
              };
              setIsDraggingZoom(true);
            }}
          >
            {/* Full-screen Gaussian Blur in 2D mode only (solid background in 3D WebGL mode) */}
            {zoomMode === "2d" && (
              <div className="pointer-events-none absolute inset-0 bg-[#E5E0D5]/45 backdrop-blur-xl" />
            )}

            {/* Top/Bottom Controls for 2D mode */}
            {zoomMode === "2d" && (
              <div
                data-zoom-toolbar
                className="absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-[#CFC8BB] bg-[#FAF8F3] px-4 py-2.5 shadow-xl"
              >
                <div className="flex items-center gap-1 rounded border border-[#D4CEC2] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setZoomMode("2d")}
                    className="rounded bg-[#171513] px-3 py-1 text-xs font-medium text-white"
                  >
                    平面高清
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomMode("3d")}
                    className="rounded px-3 py-1 text-xs font-medium text-[#59534A] hover:text-[#171513]"
                  >
                    3D 实体
                  </button>
                </div>

                <div className="h-4 w-px bg-[#DFD9CE]" />

                <span className="font-mono text-xs text-[#6B655B]">
                  鼠标滚轮缩放 · 拖拽平移
                </span>

                <div className="h-4 w-px bg-[#DFD9CE]" />

                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-white px-3 py-1 text-xs font-medium text-[#171513] hover:bg-[#EFECE5]"
                >
                  <X className="h-3 w-3" />
                  <span>退出</span>
                </button>
              </div>
            )}

            {zoomMode === "2d" ? (
              <motion.div
                key="zoom-2d-stage"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 flex items-center justify-center"
              >
                <div
                  data-zoom-card
                  className="flex shrink-0 items-start gap-8"
                  style={{
                    transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoomScale})`,
                    transformOrigin: "center center",
                    transition: isDraggingZoom
                      ? "none"
                      : "transform 90ms cubic-bezier(0.16, 1, 0.3, 1)",
                  }}
                >
                  <div className="shadow-[0_24px_64px_rgba(20,18,15,0.28)] ring-1 ring-black/10">
                    <VinylCard card={card} viewMode="front" disableSelectionAndDrag />
                  </div>
                  <div className="shadow-[0_24px_64px_rgba(20,18,15,0.28)] ring-1 ring-black/10">
                    <VinylCard card={card} viewMode="back" disableSelectionAndDrag />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="zoom-3d-stage"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 h-full w-full"
              >
                <VinylCard3DViewer
                  card={card}
                  zoomMode={zoomMode}
                  onZoomModeChange={setZoomMode}
                  onClose={() => setZoomOpen(false)}
                />
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unified A4 Layout, Rulers & Export Modal */}
      <PrintSheetModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        card={card}
        savedCards={savedCards}
        isTwoUp={isTwoUp}
        onIsTwoUpChange={setIsTwoUp}
        slotIds={slotIds}
        onAssignSlotCard={(slotIndex, cardId) =>
          setSlotIds((prev) =>
            slotIndex === 0 ? [cardId, prev[1]] : [prev[0], cardId]
          )
        }
        onSwapSlots={() => setSlotIds((prev) => [prev[1], prev[0]])}
        onDuplicateCurrentToBoth={() => setSlotIds([card.id, card.id])}
        includePurchaseInfo={includePurchaseInfo}
        onIncludePurchaseInfoChange={setIncludePurchaseInfo}
        includeRulers={includeRulers}
        onIncludeRulersChange={setIncludeRulers}
        exportWidth={exportWidth}
        onExportWidthChange={setExportWidth}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
        onTriggerPrint={() => {
          setPrintOpen(false);
          setTimeout(() => window.print(), 120);
        }}
      />

      {/* Print-Only Exact A4 Sheet Root (210 × 297 mm, unified foldable card(s) with cutting margins) */}
      <div
        className="print-only-root hidden"
        style={{ paddingTop: `${printTopMarginMm}mm` }}
      >
        {includeRulers && (
          <div className="mx-auto mb-[2mm] flex w-fit items-center gap-[6mm] font-mono text-[7.5pt] text-neutral-600 tabular-nums">
            <span>
              A4 21.0 × 29.7 cm · {includePurchaseInfo ? "一体折叠卡" : "主体卡"}{" "}
              {widthCm} × {activeSheetHeightCm} cm
            </span>
          </div>
        )}

        <div
          className="mx-auto flex w-fit items-start justify-center"
          style={{ gap: isTwoUp ? "14mm" : "0mm" }}
        >
          {activeSheetCards.map((slotCard, idx) => (
            <VinylCard
              key={`print-${idx}-${slotCard.id}`}
              card={slotCard}
              viewMode="unfolded"
              forcePurchaseFlap={includePurchaseInfo}
              printMode
            />
          ))}
        </div>
      </div>
    </div>
  );
}
