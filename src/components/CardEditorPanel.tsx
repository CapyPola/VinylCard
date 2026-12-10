import React, { useState } from "react";
import { Link2, Loader2, Plus, Trash2 } from "lucide-react";
import {
  COVER_SHADOW_OPTIONS,
  PAPER_STOCK_OPTIONS,
  PRINT_SIZE_OPTIONS,
  type CoverShadowStyle,
  type PaperStock,
  type PrintSize,
  type VinylCardData,
} from "../types/card";

interface CardEditorPanelProps {
  card: VinylCardData;
  onChange: (updater: (prev: VinylCardData) => VinylCardData) => void;
  onResolveUrl: (url: string) => Promise<void>;
}

export const CardEditorPanel: React.FC<CardEditorPanelProps> = ({
  card,
  onChange,
  onResolveUrl,
}) => {
  const [linkUrl, setLinkUrl] = useState("");
  const [resolving, setResolving] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [bulkTracksMode, setBulkTracksMode] = useState(false);

  const setField = <K extends keyof VinylCardData>(key: K, value: VinylCardData[K]) => {
    onChange((prev) => ({
      ...prev,
      [key]: value,
      updatedAt: Date.now(),
    }));
  };

  const handleParseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    setResolving(true);
    setLinkError(null);
    try {
      await onResolveUrl(trimmed);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "链接解析失败，请检查链接格式");
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Streaming / Discogs Link Parser Bar */}
      <div className="rounded-md border border-[#D8D1C5] bg-[#EFECE5] p-3.5">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1">
          <h3 className="text-xs font-semibold text-[#171513]">
            流媒体 / 唱片链接解析导入
          </h3>
          <span className="text-[11px] text-[#666056]">
            Apple Music · Spotify · Deezer · Bandcamp · MusicBrainz · Discogs
          </span>
        </div>

        <form onSubmit={handleParseSubmit} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7A7368]" />
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="粘贴专辑链接（如 https://music.apple.com/... 或 open.spotify.com/album/...）"
              className="w-full rounded-md border border-[#CFC8BB] bg-white py-2 pr-3 pl-9 text-xs text-[#171513] placeholder:text-[#968F83] focus:border-[#9E2A2B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={resolving || !linkUrl.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#171513] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2C2824] disabled:opacity-50 whitespace-nowrap"
          >
            {resolving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{resolving ? "解析中..." : "解析并填入"}</span>
          </button>
        </form>

        {linkError && (
          <div className="mt-2.5 rounded border border-[#D8A2A2] bg-[#FAF0F0] px-3 py-2 text-xs text-[#8A2222]">
            {linkError}
          </div>
        )}
      </div>

      {/* 1. Header & Title */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
          主视觉与标题
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              顶部流派 / 风格
            </span>
            <input
              type="text"
              value={card.genre}
              onChange={(e) => setField("genre", e.target.value)}
              placeholder="Jazz / Bop"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              专辑标题
            </span>
            <input
              type="text"
              value={card.title}
              onChange={(e) => setField("title", e.target.value)}
              placeholder="Blowin' the Blues Away"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* 2. Personnel & Pressing Info */}
      <div className="space-y-3 border-t border-[#DFD9CE] pt-5">
        <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
          阵容与版次信息
        </h3>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[#3D3932]">
            艺人 / 乐手阵容（可用 / 分隔或手动换行）
          </span>
          <textarea
            rows={2}
            value={card.personnel}
            onChange={(e) => setField("personnel", e.target.value)}
            placeholder="Horace Silver / Blue Mitchell / Junior Cook / Eugene Taylor / Louis Hayes"
            className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              首版厂牌 (首)
            </span>
            <input
              type="text"
              value={card.originalLabel}
              onChange={(e) => setField("originalLabel", e.target.value)}
              placeholder="Blue Note"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              首版年份
            </span>
            <input
              type="text"
              value={card.originalYear}
              onChange={(e) => setField("originalYear", e.target.value)}
              placeholder="1959"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] tabular-nums focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              发行地区
            </span>
            <input
              type="text"
              value={card.originalRegion ?? ""}
              onChange={(e) => setField("originalRegion", e.target.value)}
              placeholder="US / UK / JP"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              再版厂牌 (再)
            </span>
            <input
              type="text"
              value={card.reissueLabel}
              onChange={(e) => setField("reissueLabel", e.target.value)}
              placeholder="Blue Note"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              再版年份
            </span>
            <input
              type="text"
              value={card.reissueYear}
              onChange={(e) => setField("reissueYear", e.target.value)}
              placeholder="2022"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] tabular-nums focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              发行地区
            </span>
            <input
              type="text"
              value={card.reissueRegion}
              onChange={(e) => setField("reissueRegion", e.target.value)}
              placeholder="EU / US / JP"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[#3D3932]">
            唱片编号 (Catalog Number)
          </span>
          <input
            type="text"
            value={card.catalogNumber}
            onChange={(e) => setField("catalogNumber", e.target.value)}
            placeholder="ST-84017"
            className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-1.5 font-mono text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
          />
        </label>
      </div>

      {/* 2.5. Fold-Over Purchase Info */}
      <div className="space-y-3 border-t border-[#DFD9CE] pt-5">
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
            购入信息（顶部背面正方形折页）
          </h3>
          <p className="mt-0.5 text-[11px] text-[#787166]">
            背面尺寸固定与卡片等宽，右侧预览区实时展示对折后效果；可在「排版 / 导出」中开关打印输出是否附带背面
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              购买渠道
            </span>
            <input
              type="text"
              value={card.purchaseChannel ?? ""}
              onChange={(e) => setField("purchaseChannel", e.target.value)}
              placeholder="Discogs / 唱片店"
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-2.5 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>

          {/* Segmented Date Input with Built-in Year / Month / Day Divider Lines */}
          <div>
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              购买时间（年 / 月 / 日）
            </span>
            {(() => {
              const rawParts = (card.purchaseDate ?? "")
                .split(/[-/.\s]+/)
                .slice(0, 3);
              const yearVal = (rawParts[0] ?? "").replace(/\D/g, "").slice(0, 4);
              const monthVal = (rawParts[1] ?? "").replace(/\D/g, "").slice(0, 2);
              const dayVal = (rawParts[2] ?? "").replace(/\D/g, "").slice(0, 2);

              const updateDateSegments = (y: string, m: string, d: string) => {
                if (!y && !m && !d) {
                  setField("purchaseDate", "");
                  return;
                }
                setField("purchaseDate", `${y}-${m}-${d}`);
              };

              return (
                <div className="flex items-center rounded-md border border-[#D4CEC2] bg-white px-2 py-1.5 text-sm text-[#171513] tabular-nums focus-within:border-[#9E2A2B]">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="购买年份"
                    maxLength={4}
                    value={yearVal}
                    onChange={(e) => {
                      const nextY = e.target.value.replace(/\D/g, "").slice(0, 4);
                      updateDateSegments(nextY, monthVal, dayVal);
                      if (nextY.length === 4) {
                        const nextEl = e.currentTarget.parentElement?.querySelector<HTMLInputElement>(
                          '[data-date-seg="month"]'
                        );
                        nextEl?.focus();
                      }
                    }}
                    placeholder="YYYY"
                    className="w-[42px] bg-transparent text-center text-sm text-[#171513] placeholder:text-[#B0A99D] focus:outline-none"
                  />
                  <span className="px-0.5 text-xs font-medium text-[#9B9386] select-none">
                    /
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-date-seg="month"
                    aria-label="购买月份"
                    maxLength={2}
                    value={monthVal}
                    onChange={(e) => {
                      const nextM = e.target.value.replace(/\D/g, "").slice(0, 2);
                      updateDateSegments(yearVal, nextM, dayVal);
                      if (nextM.length === 2) {
                        const nextEl = e.currentTarget.parentElement?.querySelector<HTMLInputElement>(
                          '[data-date-seg="day"]'
                        );
                        nextEl?.focus();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !monthVal) {
                        const prevEl = e.currentTarget.parentElement?.querySelector<HTMLInputElement>(
                          '[aria-label="购买年份"]'
                        );
                        prevEl?.focus();
                      }
                    }}
                    placeholder="MM"
                    className="w-[26px] bg-transparent text-center text-sm text-[#171513] placeholder:text-[#B0A99D] focus:outline-none"
                  />
                  <span className="px-0.5 text-xs font-medium text-[#9B9386] select-none">
                    /
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-date-seg="day"
                    aria-label="购买日期"
                    maxLength={2}
                    value={dayVal}
                    onChange={(e) => {
                      const nextD = e.target.value.replace(/\D/g, "").slice(0, 2);
                      updateDateSegments(yearVal, monthVal, nextD);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !dayVal) {
                        const prevEl = e.currentTarget.parentElement?.querySelector<HTMLInputElement>(
                          '[data-date-seg="month"]'
                        );
                        prevEl?.focus();
                      }
                    }}
                    placeholder="DD"
                    className="w-[26px] bg-transparent text-center text-sm text-[#171513] placeholder:text-[#B0A99D] focus:outline-none"
                  />
                </div>
              );
            })()}
          </div>

          {/* Purchase Price Input with Built-in Permanent RMB ¥ Symbol */}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              购入金额
            </span>
            <div className="flex items-center overflow-hidden rounded-md border border-[#D4CEC2] bg-white focus-within:border-[#9E2A2B]">
              <span className="border-r border-[#E4DEC9] bg-[#F7F4EE] px-2.5 py-1.5 text-sm font-semibold text-[#4F4A41] select-none">
                ¥
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={(card.purchasePrice ?? "").replace(/^[¥￥\s]+/, "")}
                onChange={(e) => {
                  const raw = e.target.value.replace(/^[¥￥\s]+/, "");
                  setField("purchasePrice", raw ? `¥${raw}` : "");
                }}
                placeholder="285"
                className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-sm text-[#171513] tabular-nums focus:outline-none"
              />
            </div>
          </label>
        </div>
      </div>

      {/* 3. Tagline & Edition Info */}
      <div className="space-y-3 border-t border-[#DFD9CE] pt-5">
        <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
          导语与版本信息
        </h3>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[#3D3932]">
            加粗导语（一句话定调）
          </span>
          <input
            type="text"
            value={card.tagline}
            onChange={(e) => setField("tagline", e.target.value)}
            className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[#3D3932]">
            版本信息
          </span>
          <textarea
            rows={3}
            value={card.editionInfo}
            onChange={(e) => setField("editionInfo", e.target.value)}
            className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm leading-relaxed text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
          />
        </label>
      </div>

      {/* 4. Awards & Reviews */}
      <div className="space-y-2.5 border-t border-[#DFD9CE] pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
            奖项 / 评价
          </h3>
          <button
            type="button"
            onClick={() =>
              setField("awardsAndReviews", [...card.awardsAndReviews, ""])
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-[#9E2A2B] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>添加条目</span>
          </button>
        </div>
        <div className="space-y-2">
          {card.awardsAndReviews.map((item, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => {
                  const next = [...card.awardsAndReviews];
                  next[idx] = e.target.value;
                  setField("awardsAndReviews", next);
                }}
                placeholder="例如：AllMusic: 5星（评语）"
                className="flex-1 rounded-md border border-[#D4CEC2] bg-white px-3 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
              />
              <button
                type="button"
                aria-label="删除评价"
                onClick={() => {
                  const next = card.awardsAndReviews.filter((_, i) => i !== idx);
                  setField("awardsAndReviews", next);
                }}
                className="rounded-md border border-[#D4CEC2] bg-white px-2.5 text-[#7A7368] hover:text-[#9E2A2B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4.5. Tracklist */}
      <div className="space-y-2.5 border-t border-[#DFD9CE] pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
            曲目列表（6 首及以上自动双栏排版）
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setBulkTracksMode((v) => !v)}
              className="text-xs font-medium text-[#666056] underline hover:text-[#171513]"
            >
              {bulkTracksMode ? "逐条编辑" : "批量粘贴"}
            </button>
            {!bulkTracksMode && (
              <button
                type="button"
                onClick={() => {
                  const nextNum = (card.tracklist ?? []).length + 1;
                  setField("tracklist", [...(card.tracklist ?? []), `${nextNum}. `]);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#9E2A2B] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>添加曲目</span>
              </button>
            )}
          </div>
        </div>

        {bulkTracksMode ? (
          <label className="block">
            <span className="mb-1 block text-[11px] text-[#6B655B]">
              每行输入一首曲目（如 A1. Sister Sadie 或 1. Blowin' the Blues Away）
            </span>
            <textarea
              rows={6}
              value={(card.tracklist ?? []).join("\n")}
              onChange={(e) =>
                setField("tracklist", e.target.value.split(/\r?\n/))
              }
              placeholder={"1. Blowin' the Blues Away\n2. The St. Vitus Dance\n3. Break City"}
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 font-mono text-xs leading-relaxed text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            />
          </label>
        ) : (
          <div className="space-y-2">
            {(card.tracklist ?? []).length === 0 && (
              <div className="text-xs text-[#787166]">
                暂无曲目，可点击「添加曲目」、「批量粘贴」或通过上方流媒体链接自动导入。
              </div>
            )}
            {(card.tracklist ?? []).map((track, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={track}
                  onChange={(e) => {
                    const next = [...(card.tracklist ?? [])];
                    next[idx] = e.target.value;
                    setField("tracklist", next);
                  }}
                  placeholder={`例如：${idx + 1}. Track Name`}
                  className="flex-1 rounded-md border border-[#D4CEC2] bg-white px-3 py-1.5 text-sm text-[#171513] tabular-nums focus:border-[#9E2A2B] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="删除曲目"
                  onClick={() => {
                    const next = (card.tracklist ?? []).filter((_, i) => i !== idx);
                    setField("tracklist", next);
                  }}
                  className="rounded-md border border-[#D4CEC2] bg-white px-2.5 text-[#7A7368] hover:text-[#9E2A2B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Musical Characteristics */}
      <div className="space-y-2.5 border-t border-[#DFD9CE] pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
            音乐特性与创作背景
          </h3>
          <button
            type="button"
            onClick={() =>
              setField("musicalCharacteristics", [...card.musicalCharacteristics, ""])
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-[#9E2A2B] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增段落</span>
          </button>
        </div>
        <div className="space-y-2.5">
          {card.musicalCharacteristics.map((para, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <textarea
                rows={3}
                value={para}
                onChange={(e) => {
                  const next = [...card.musicalCharacteristics];
                  next[idx] = e.target.value;
                  setField("musicalCharacteristics", next);
                }}
                className="flex-1 rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm leading-relaxed text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
              />
              <button
                type="button"
                aria-label="删除段落"
                onClick={() => {
                  const next = card.musicalCharacteristics.filter((_, i) => i !== idx);
                  setField("musicalCharacteristics", next);
                }}
                className="mt-1 rounded-md border border-[#D4CEC2] bg-white p-2 text-[#7A7368] hover:text-[#9E2A2B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Cover Art Credits & Note */}
      <div className="space-y-3 border-t border-[#DFD9CE] pt-5">
        <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
          封面艺术注释
        </h3>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[#3D3932]">
            封面绘画 / 摄影 / 设计署名
          </span>
          <input
            type="text"
            value={card.coverArtCredit}
            onChange={(e) => setField("coverArtCredit", e.target.value)}
            placeholder="封面绘画: Paula Donohue   封面设计: Reid Miles"
            className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-1.5 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[#3D3932]">
            封面视觉故事说明
          </span>
          <textarea
            rows={3}
            value={card.coverArtNote}
            onChange={(e) => setField("coverArtNote", e.target.value)}
            className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm leading-relaxed text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
          />
        </label>
      </div>

      {/* 7. Appearance Settings & Print Options */}
      <div className="space-y-4 border-t border-[#DFD9CE] pt-5">
        <h3 className="text-xs font-semibold tracking-wider text-[#666056] uppercase">
          外观设置与印刷规格
        </h3>

        <div>
          <span className="mb-1.5 block text-xs font-medium text-[#3D3932]">
            封面四周阴影
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(COVER_SHADOW_OPTIONS) as CoverShadowStyle[]).map((styleKey) => {
              const active = (card.coverShadow ?? "none") === styleKey;
              return (
                <button
                  key={styleKey}
                  type="button"
                  onClick={() => setField("coverShadow", styleKey)}
                  className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "border-[#9E2A2B] bg-[#171513] text-white"
                      : "border-[#D4CEC2] bg-white text-[#3D3932] hover:bg-[#EFECE5]"
                  }`}
                >
                  {COVER_SHADOW_OPTIONS[styleKey].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              卡片纸色
            </span>
            <select
              value={card.paperStock}
              onChange={(e) => setField("paperStock", e.target.value as PaperStock)}
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            >
              {(Object.keys(PAPER_STOCK_OPTIONS) as PaperStock[]).map((k) => (
                <option key={k} value={k}>
                  {PAPER_STOCK_OPTIONS[k].label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#3D3932]">
              物理打印尺寸（固定高度）
            </span>
            <select
              value={card.printSize}
              onChange={(e) => setField("printSize", e.target.value as PrintSize)}
              className="w-full rounded-md border border-[#D4CEC2] bg-white px-3 py-2 text-sm text-[#171513] focus:border-[#9E2A2B] focus:outline-none"
            >
              {(Object.keys(PRINT_SIZE_OPTIONS) as PrintSize[]).map((k) => (
                <option key={k} value={k}>
                  {PRINT_SIZE_OPTIONS[k].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[#3D3932]">
          <input
            type="checkbox"
            checked={card.showCropMarks}
            onChange={(e) => setField("showCropMarks", e.target.checked)}
            className="h-4 w-4 accent-[#9E2A2B]"
          />
          <span>打印与预览时显示四角裁切线（方便使用裁纸刀手工修边）</span>
        </label>
      </div>
    </div>
  );
};
