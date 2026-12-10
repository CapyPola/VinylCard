import React from "react";
import { Disc3, FilePlus2, FolderOpen, Trash2 } from "lucide-react";
import { type VinylCardData } from "../types/card";
import { resolveDisplayCoverUrl } from "./VinylCard";

interface SavedArchivePanelProps {
  savedCards: VinylCardData[];
  activeCardId: string;
  onLoadCard: (card: VinylCardData) => void;
  onDeleteCard: (id: string) => void;
  onLoadPreset: (preset: "blowin" | "wynton" | "blank") => void;
}

export const SavedArchivePanel: React.FC<SavedArchivePanelProps> = ({
  savedCards,
  activeCardId,
  onLoadCard,
  onDeleteCard,
  onLoadPreset,
}) => {
  return (
    <div className="space-y-6">
      {/* Curated Starter Presets */}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-[#171513]">
          快速模板与示例卡片
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onLoadPreset("blowin")}
            className="rounded-md border border-[#CFC8BB] bg-white px-3 py-2.5 text-left transition-colors hover:border-[#9E2A2B]"
          >
            <div className="text-xs font-semibold text-[#171513]">
              Blowin' the Blues Away
            </div>
            <div className="mt-0.5 text-[11px] text-[#6B655B]">
              Horace Silver · Blue Note
            </div>
          </button>

          <button
            type="button"
            onClick={() => onLoadPreset("wynton")}
            className="rounded-md border border-[#CFC8BB] bg-white px-3 py-2.5 text-left transition-colors hover:border-[#9E2A2B]"
          >
            <div className="text-xs font-semibold text-[#171513]">
              Kelly Blue
            </div>
            <div className="mt-0.5 text-[11px] text-[#6B655B]">
              Wynton Kelly · Riverside
            </div>
          </button>

          <button
            type="button"
            onClick={() => onLoadPreset("blank")}
            className="flex items-center gap-2 rounded-md border border-dashed border-[#BFB7A8] bg-[#FAF8F3] px-3 py-2.5 text-left transition-colors hover:border-[#171513]"
          >
            <FilePlus2 className="h-4 w-4 shrink-0 text-[#6B655B]" />
            <div>
              <div className="text-xs font-semibold text-[#171513]">
                空白档案卡
              </div>
              <div className="text-[11px] text-[#6B655B]">从零手动录入</div>
            </div>
          </button>
        </div>
      </div>

      {/* Saved Local Archive */}
      <div className="border-t border-[#DFD9CE] pt-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[#171513]">
            本地档案库（{savedCards.length}）
          </h3>
          <span className="text-xs text-[#6B655B]">
            保存在当前浏览器本地，可用于 A4 拼版打印
          </span>
        </div>

        {savedCards.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#D4CEC2] bg-white py-10 text-center text-sm text-[#6B655B]">
            暂无已保存的唱片卡片。点击右上舞台栏「保存至档案库」即可归档。
          </div>
        ) : (
          <div className="divide-y divide-[#E4DFD4] border-t border-[#E4DFD4]">
            {savedCards.map((c) => {
              const isCurrent = c.id === activeCardId;
              const metaLine = [
                c.genre,
                c.originalLabel,
                c.originalYear,
                c.catalogNumber,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <div
                  key={c.id}
                  className={`flex items-center gap-3 py-3 ${
                    isCurrent ? "bg-[#EFECE5]/60 px-2 -mx-2 rounded" : ""
                  }`}
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden bg-[#E5E0D5]">
                    {c.coverUrl ? (
                      <img
                        src={resolveDisplayCoverUrl(c.coverUrl)}
                        alt={c.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#8B8477]">
                        <Disc3 className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-[#171513]">
                      {c.title || "未命名专辑"}
                    </div>
                    <div className="truncate text-[11px] text-[#6B655B] tabular-nums">
                      {metaLine || "无元数据"}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLoadCard(c)}
                      className="inline-flex items-center gap-1 rounded border border-[#CFC8BB] bg-white px-2.5 py-1 text-xs font-medium text-[#171513] hover:bg-[#EFECE5] whitespace-nowrap"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>载入</span>
                    </button>
                    <button
                      type="button"
                      aria-label="删除档案"
                      onClick={() => onDeleteCard(c.id)}
                      className="rounded border border-[#CFC8BB] bg-white p-1.5 text-[#7A7368] hover:text-[#9E2A2B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
