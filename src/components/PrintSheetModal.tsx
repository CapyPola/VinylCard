import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftRight,
  Copy,
  Download,
  FileText,
  GripHorizontal,
  Loader2,
  Printer,
  Ruler,
  X,
} from "lucide-react";
import { PRINT_SIZE_OPTIONS, type VinylCardData } from "../types/card";
import { resolveDisplayCoverUrl, VinylCard } from "./VinylCard";

interface PrintSheetModalProps {
  open: boolean;
  onClose: () => void;
  card: VinylCardData;
  savedCards: VinylCardData[];
  isTwoUp: boolean;
  onIsTwoUpChange: (enabled: boolean) => void;
  slotIds: [string, string];
  onAssignSlotCard: (slotIndex: 0 | 1, cardId: string) => void;
  onSwapSlots: () => void;
  onDuplicateCurrentToBoth: () => void;
  includePurchaseInfo: boolean;
  onIncludePurchaseInfoChange: (enabled: boolean) => void;
  includeRulers: boolean;
  onIncludeRulersChange: (val: boolean) => void;
  exportWidth: number;
  onExportWidthChange: (width: number) => void;
  onExportPng: () => Promise<void>;
  onExportPdf: () => Promise<void>;
  onTriggerPrint: () => void;
}

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const SHEET_PX_PER_MM = 2; // A4 210x297mm -> 420x594px canvas

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  icon?: React.ReactNode;
}> = ({ checked, onChange, label, description, icon }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-4 rounded-md border border-[#DFD9CE] bg-white px-4 py-3 text-left transition-colors hover:border-[#BDB6A9]"
  >
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1.5 text-sm font-medium text-[#171513]">
        {icon}
        <span>{label}</span>
      </div>
      {description && (
        <div className="mt-0.5 text-xs text-[#6B655B] tabular-nums">
          {description}
        </div>
      )}
    </div>

    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked ? "bg-[#9E2A2B]" : "bg-[#D4CEC2]"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </span>
  </button>
);

const SheetRulerTop: React.FC<{ totalMm: number }> = ({ totalMm }) => {
  const ticks = useMemo(() => {
    const arr: Array<{ mm: number; isCm: boolean; isHalf: boolean }> = [];
    for (let m = 0; m <= Math.floor(totalMm); m += 2) {
      arr.push({ mm: m, isCm: m % 10 === 0, isHalf: m % 5 === 0 });
    }
    return arr;
  }, [totalMm]);

  return (
    <div
      className="relative h-6 border-b border-[#BDB6A9] bg-[#F2EFE8] select-none"
      style={{ width: `${totalMm * SHEET_PX_PER_MM}px` }}
    >
      {ticks.map((t) => (
        <div
          key={t.mm}
          className="absolute bottom-0 w-px bg-[#7A7368]"
          style={{
            left: `${t.mm * SHEET_PX_PER_MM}px`,
            height: t.isCm ? "11px" : t.isHalf ? "7px" : "4px",
            opacity: t.isCm ? 0.9 : 0.45,
          }}
        >
          {t.isCm && t.mm < totalMm - 4 && (
            <span className="absolute -top-3.5 left-1 font-mono text-[9px] leading-none text-[#59534A] tabular-nums">
              {t.mm / 10}
            </span>
          )}
        </div>
      ))}
      <span className="absolute top-0.5 right-1.5 font-mono text-[8.5px] text-[#7A7368]">
        cm
      </span>
    </div>
  );
};

const SheetRulerLeft: React.FC<{ totalMm: number }> = ({ totalMm }) => {
  const ticks = useMemo(() => {
    const arr: Array<{ mm: number; isCm: boolean; isHalf: boolean }> = [];
    for (let m = 0; m <= Math.floor(totalMm); m += 2) {
      arr.push({ mm: m, isCm: m % 10 === 0, isHalf: m % 5 === 0 });
    }
    return arr;
  }, [totalMm]);

  return (
    <div
      className="relative w-6 shrink-0 border-r border-[#BDB6A9] bg-[#F2EFE8] select-none"
      style={{ height: `${totalMm * SHEET_PX_PER_MM}px` }}
    >
      {ticks.map((t) => (
        <div
          key={t.mm}
          className="absolute right-0 h-px bg-[#7A7368]"
          style={{
            top: `${t.mm * SHEET_PX_PER_MM}px`,
            width: t.isCm ? "11px" : t.isHalf ? "7px" : "4px",
            opacity: t.isCm ? 0.9 : 0.45,
          }}
        >
          {t.isCm && t.mm > 0 && t.mm < totalMm - 4 && (
            <span className="absolute top-0.5 left-0.5 font-mono text-[9px] leading-none text-[#59534A] tabular-nums">
              {t.mm / 10}
            </span>
          )}
        </div>
      ))}
    </div>
  );
};

export const PrintSheetModal: React.FC<PrintSheetModalProps> = ({
  open,
  onClose,
  card,
  savedCards,
  isTwoUp,
  onIsTwoUpChange,
  slotIds,
  onAssignSlotCard,
  onSwapSlots,
  onDuplicateCurrentToBoth,
  includePurchaseInfo,
  onIncludePurchaseInfoChange,
  includeRulers,
  onIncludeRulersChange,
  exportWidth,
  onExportWidthChange,
  onExportPng,
  onExportPdf,
  onTriggerPrint,
}) => {
  const [exportingPng, setExportingPng] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [activeAssignSlot, setActiveAssignSlot] = useState<0 | 1>(1);
  const [draggingIndex, setDraggingIndex] = useState<0 | 1 | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<0 | 1 | null>(null);

  // Deduplicated pool: active edited card first + remaining archive cards
  const cardPool = useMemo(() => {
    const map = new Map<string, VinylCardData>();
    map.set(card.id, card);
    savedCards.forEach((c) => {
      if (!map.has(c.id)) {
        map.set(c.id, c);
      }
    });
    return Array.from(map.values());
  }, [card, savedCards]);

  const sizeSpec =
    PRINT_SIZE_OPTIONS[card.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];

  // Resolve active ordered cards (all unified to primary printSize, showCropMarks & global includePurchaseInfo)
  const resolvedCards: VinylCardData[] = (isTwoUp ? slotIds : [slotIds[0]]).map(
    (id) => {
      const found = cardPool.find((c) => c.id === id) ?? card;
      return {
        ...found,
        printSize: card.printSize,
        showCropMarks: card.showCropMarks,
        showPurchaseFlap: includePurchaseInfo,
      };
    }
  );

  const widthCm = (sizeSpec.widthMm / 10).toFixed(1);
  const frontCm = (sizeSpec.frontHeightMm / 10).toFixed(1);
  const backCm = (sizeSpec.backHeightMm / 10).toFixed(1);
  const cardTotalHeightMm = includePurchaseInfo
    ? sizeSpec.backHeightMm + sizeSpec.frontHeightMm
    : sizeSpec.frontHeightMm;
  const cardTotalCm = (cardTotalHeightMm / 10).toFixed(1);

  const gapMm = 14;
  const count = resolvedCards.length;
  const topMarginMm = Math.max(12, (A4_HEIGHT_MM - cardTotalHeightMm) / 2);
  const leftMarginMm =
    (A4_WIDTH_MM - (sizeSpec.widthMm * count + gapMm * (count - 1))) / 2;
  const scaleFactor =
    (sizeSpec.widthMm * SHEET_PX_PER_MM) / sizeSpec.widthPxPreview;

  const verticalPadCm = ((A4_HEIGHT_MM - cardTotalHeightMm) / 20).toFixed(2);
  const sidePadCm = (leftMarginMm / 10).toFixed(2);

  const handlePngClick = async () => {
    setExportingPng(true);
    try {
      await onExportPng();
    } finally {
      setExportingPng(false);
    }
  };

  const handlePdfClick = async () => {
    setExportingPdf(true);
    try {
      await onExportPdf();
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePickCardFromPool = (pickedId: string) => {
    if (!isTwoUp) {
      onAssignSlotCard(0, pickedId);
      return;
    }
    onAssignSlotCard(activeAssignSlot, pickedId);
    setActiveAssignSlot((prev) => (prev === 0 ? 1 : 0));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="print-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <motion.div
            key="print-sheet-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#D4CEC2] bg-[#F7F4EE] shadow-2xl"
          >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DFD9CE] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#171513]">
              A4 排版、标尺与无损导出工作台
            </h2>
            <p className="mt-0.5 text-xs text-[#6B655B] tabular-nums">
              标准 A4 纸张（21.0 × 29.7 cm）· 统一尺寸：
              {includePurchaseInfo
                ? `正背一体 ${widthCm} × ${cardTotalCm} cm（正面 ${frontCm} + 背面 ${backCm} cm）`
                : `仅主体 ${widthCm} × ${frontCm} cm`}
              · 上下各留白 {verticalPadCm} cm / 左右各留白 {sidePadCm} cm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭排版导出弹窗"
            className="rounded-md p-1.5 text-[#6B655B] hover:bg-[#EAE5DB] hover:text-[#171513]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-6">
          {/* Switch Controls Grid (Global Purchase Info, Two-Up Mode, Rulers) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <ToggleSwitch
              checked={includePurchaseInfo}
              onChange={onIncludePurchaseInfoChange}
              label="包含背面购买信息"
              description={`作用于所有卡片 · ${
                includePurchaseInfo
                  ? `${widthCm} × ${cardTotalCm} cm 对折`
                  : `仅主体 ${widthCm} × ${frontCm} cm`
              }`}
            />

            <ToggleSwitch
              checked={isTwoUp}
              onChange={onIsTwoUpChange}
              label="A4 双卡并排拼版"
              description={
                isTwoUp
                  ? "已开启：A4 并排两张（间距 1.4 cm）"
                  : "已关闭：A4 单卡居中排版"
              }
            />

            <ToggleSwitch
              checked={includeRulers}
              onChange={onIncludeRulersChange}
              icon={<Ruler className="h-3.5 w-3.5 text-[#666056]" />}
              label="标尺与厘米尺寸"
              description="显示物理刻度与 cm 标注，导出同步"
            />
          </div>

          {/* Free Card Selection Strip (No <select>, free click selection into slots) */}
          <div className="rounded-md border border-[#DFD9CE] bg-white p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#171513]">
                  {isTwoUp ? "自由选择排版卡片" : "选择当前排版卡片"}
                </span>

                {isTwoUp && (
                  <div className="flex items-center gap-1.5">
                    {([0, 1] as const).map((slotIdx) => {
                      const slotCard = resolvedCards[slotIdx];
                      const isActiveTarget = activeAssignSlot === slotIdx;
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => setActiveAssignSlot(slotIdx)}
                          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            isActiveTarget
                              ? "border-[#9E2A2B] bg-[#FAF0F0] text-[#9E2A2B]"
                              : "border-[#D4CEC2] bg-[#FAF8F3] text-[#4F4A41] hover:border-[#A8A093]"
                          }`}
                        >
                          <span>卡位 {slotIdx + 1}：</span>
                          <span className="max-w-[110px] truncate">
                            {slotCard?.title || "未命名"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {isTwoUp && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onSwapSlots}
                    className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#171513] transition-colors hover:bg-[#EFECE5]"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>互换左右</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDuplicateCurrentToBoth}
                    className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#171513] transition-colors hover:bg-[#EFECE5]"
                  >
                    <Copy className="h-3 w-3" />
                    <span>双份当前卡</span>
                  </button>
                </div>
              )}
            </div>

            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {cardPool.map((item) => {
                const isSlot1 = slotIds[0] === item.id;
                const isSlot2 = isTwoUp && slotIds[1] === item.id;
                const isSelected = isSlot1 || isSlot2;
                const thumbUrl = resolveDisplayCoverUrl(item.coverUrl);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePickCardFromPool(item.id)}
                    className={`flex shrink-0 items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? "border-[#9E2A2B] bg-[#FAF6F5]"
                        : "border-[#DFD9CE] bg-[#FAF8F3] hover:border-[#ADA598] hover:bg-white"
                    }`}
                  >
                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xs border border-[#D4CEC2] bg-[#EAE5DC]">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 max-w-[150px]">
                      <div className="truncate text-xs font-medium text-[#171513]">
                        {item.title || "未命名专辑"}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#6B655B] tabular-nums">
                        <span>{item.originalYear || "年份未知"}</span>
                        {item.id === card.id && (
                          <span className="rounded-xs bg-[#EAE5DC] px-1 py-0.5 text-[9px] text-[#3D3932]">
                            当前编辑
                          </span>
                        )}
                        {isSlot1 && (
                          <span className="rounded-xs bg-[#9E2A2B] px-1 py-0.5 text-[9px] text-white">
                            位1
                          </span>
                        )}
                        {isSlot2 && (
                          <span className="rounded-xs bg-[#171513] px-1 py-0.5 text-[9px] text-white">
                            位2
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {isTwoUp && (
              <p className="mt-2 text-[11px] text-[#6B655B]">
                提示：先点击上方「卡位 1」或「卡位 2」再点选卡片即可自由替换；也可以直接在下方 A4 预览纸面上左右拖动卡片调整顺序。
              </p>
            )}
          </div>

          {/* Live A4 Sheet Preview with Top/Left cm Rulers & Drag-to-Reorder */}
          <div className="no-scrollbar flex justify-center overflow-auto rounded-md border border-[#D4CEC2] bg-[#DDD7CB] p-6">
            <div className="inline-flex flex-col shadow-lg">
              {includeRulers && (
                <div className="flex">
                  <div className="h-6 w-6 shrink-0 border-r border-b border-[#BDB6A9] bg-[#EAE5DC]" />
                  <SheetRulerTop totalMm={A4_WIDTH_MM} />
                </div>
              )}

              <div className="flex">
                {includeRulers && <SheetRulerLeft totalMm={A4_HEIGHT_MM} />}

                {/* Exact A4 Paper (210 × 297 mm) */}
                <div
                  className="relative shrink-0 bg-white"
                  style={{
                    width: `${A4_WIDTH_MM * SHEET_PX_PER_MM}px`,
                    height: `${A4_HEIGHT_MM * SHEET_PX_PER_MM}px`,
                  }}
                >
                  <div
                    className="absolute flex items-start"
                    style={{
                      left: `${leftMarginMm * SHEET_PX_PER_MM}px`,
                      top: `${topMarginMm * SHEET_PX_PER_MM}px`,
                      gap: `${gapMm * SHEET_PX_PER_MM}px`,
                    }}
                  >
                    {resolvedCards.map((slotCard, index) => {
                      const slotIdx = index as 0 | 1;
                      const isDragTarget =
                        isTwoUp &&
                        dragOverIndex === slotIdx &&
                        draggingIndex !== null &&
                        draggingIndex !== slotIdx;
                      const isBeingDragged = isTwoUp && draggingIndex === slotIdx;

                      return (
                        <div
                          key={`${slotIdx}-${slotCard.id}`}
                          draggable={isTwoUp}
                          onDragStart={(e) => {
                            if (!isTwoUp) return;
                            setDraggingIndex(slotIdx);
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", String(slotIdx));
                          }}
                          onDragOver={(e) => {
                            if (!isTwoUp) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (dragOverIndex !== slotIdx) {
                              setDragOverIndex(slotIdx);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverIndex === slotIdx) {
                              setDragOverIndex(null);
                            }
                          }}
                          onDrop={(e) => {
                            if (!isTwoUp) return;
                            e.preventDefault();
                            const from =
                              draggingIndex ??
                              (Number(e.dataTransfer.getData("text/plain")) as 0 | 1);
                            if (from !== slotIdx) {
                              onSwapSlots();
                            }
                            setDraggingIndex(null);
                            setDragOverIndex(null);
                          }}
                          onDragEnd={() => {
                            setDraggingIndex(null);
                            setDragOverIndex(null);
                          }}
                          className={`group relative flex flex-col transition-opacity ${
                            isTwoUp ? "cursor-grab active:cursor-grabbing" : ""
                          } ${isBeingDragged ? "opacity-55" : "opacity-100"}`}
                        >
                          {includeRulers && (
                            <div className="absolute -top-4 left-0 flex items-center gap-1 font-mono text-[9.5px] whitespace-nowrap text-[#59534A] tabular-nums">
                              {isTwoUp && (
                                <GripHorizontal className="h-3 w-3 text-[#7A7368]" />
                              )}
                              <span>
                                {isTwoUp ? `卡位 ${slotIdx + 1} · ` : ""}
                                {widthCm} × {cardTotalCm} cm
                              </span>
                            </div>
                          )}

                          {!includeRulers && isTwoUp && (
                            <div className="absolute -top-4 left-0 flex items-center gap-1 text-[9.5px] whitespace-nowrap text-[#6B655B] opacity-80 group-hover:opacity-100">
                              <GripHorizontal className="h-3 w-3" />
                              <span>拖动调序 · 卡位 {slotIdx + 1}</span>
                            </div>
                          )}

                          <div
                            className={`transition-shadow ${
                              isDragTarget
                                ? "ring-2 ring-dashed ring-[#9E2A2B] ring-offset-2"
                                : "ring-1 ring-[#CFC8BB]"
                            }`}
                            style={{
                              width: `${sizeSpec.widthMm * SHEET_PX_PER_MM}px`,
                              height: `${cardTotalHeightMm * SHEET_PX_PER_MM}px`,
                            }}
                          >
                            <div
                              style={{
                                transform: `scale(${scaleFactor})`,
                                transformOrigin: "top left",
                              }}
                            >
                              <VinylCard
                                card={slotCard}
                                viewMode="unfolded"
                                forcePurchaseFlap={includePurchaseInfo}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#DFD9CE] bg-[#EFECE5] px-4 py-2.5 text-xs leading-relaxed text-[#4F4A41]">
            <strong>所见即所得输出保障：</strong>导出的无损 PNG 与可编辑 PDF 均与上方 A4 预览保持 100% 一致的卡片顺序、购买信息开关状态、折线位置及物理尺寸；打印时请在系统弹窗选择 <strong>A4 纵向 · 100%（实际大小）</strong>。
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DFD9CE] bg-[#F2EFE8] px-6 py-4">
          <div className="flex items-center gap-2 text-xs text-[#59534A]">
            <span>PNG 清晰度</span>
            <select
              aria-label="无损 PNG 分辨率"
              value={exportWidth}
              onChange={(e) => onExportWidthChange(Number(e.target.value))}
              className="rounded border border-[#CFC8BB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171513] tabular-nums focus:outline-none"
            >
              <option value={2480}>2480px（300 DPI 印刷级无损）</option>
              <option value={3000}>3000px（超清母版无压缩）</option>
              <option value={4200}>4200px（500 DPI 极清母版）</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">


            <button
              type="button"
              disabled={exportingPng || exportingPdf}
              onClick={handlePngClick}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#171513] bg-white px-4 py-2 text-xs font-medium text-[#171513] transition-colors hover:bg-[#EFECE5] disabled:opacity-50 whitespace-nowrap"
            >
              {exportingPng ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{exportingPng ? "生成 PNG 中..." : "导出无损 PNG"}</span>
            </button>

            <button
              type="button"
              disabled={exportingPng || exportingPdf}
              onClick={handlePdfClick}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#9E2A2B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#822021] disabled:opacity-50 whitespace-nowrap"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>{exportingPdf ? "生成可编辑 PDF 中..." : "导出可编辑 PDF"}</span>
            </button>

            <button
              type="button"
              onClick={onTriggerPrint}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#171513] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2C2824] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>调起系统打印</span>
            </button>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
