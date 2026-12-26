import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { normalizeGenreKey, parseGenreTokens } from "../types/card";

interface GenreTagInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
}

const TAG_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 34,
  mass: 0.62,
};

export const GenreTagInput: React.FC<GenreTagInputProps> = ({
  value,
  onChange,
  placeholder = "Jazz / Bop",
}) => {
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const composingRef = useRef(false);

  const tags = useMemo(() => parseGenreTokens(value), [value]);

  // Keep textarea height synced to its wrapped content (starts at chip height 28px)
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(28, el.scrollHeight)}px`;
  }, [draft, tags.length]);

  const commitDraft = (rawDraft: string) => {
    const incoming = parseGenreTokens(rawDraft);
    if (incoming.length === 0) {
      setDraft("");
      return;
    }
    const existingKeys = new Set(tags.map(normalizeGenreKey));
    const merged = [...tags];
    let changed = false;
    for (const tok of incoming) {
      const key = normalizeGenreKey(tok);
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      merged.push(tok);
      changed = true;
    }
    setDraft("");
    if (changed) {
      onChange(merged.join(" / "));
    }
  };

  const removeTagAt = (index: number) => {
    const next = tags.filter((_, i) => i !== index);
    onChange(next.join(" / "));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || composingRef.current) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (draft.trim()) {
        commitDraft(draft);
      }
      return;
    }
    if (e.key === "Backspace" && draft.length === 0 && tags.length > 0) {
      e.preventDefault();
      removeTagAt(tags.length - 1);
    }
  };

  return (
    <div
      onClick={() => textareaRef.current?.focus()}
      className="am-glass-input relative flex min-h-[39px] w-full cursor-text flex-wrap items-center gap-[5px] rounded-xl p-[5px]"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {tags.map((tag, idx) => (
          <motion.span
            key={normalizeGenreKey(tag)}
            layout="position"
            initial={{ opacity: 0, scale: 0.84 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{
              layout: TAG_SPRING,
              opacity: { duration: 0.16, ease: "easeOut" },
              scale: TAG_SPRING,
            }}
            className="inline-flex h-7 max-w-full items-center gap-1 rounded-[7px] bg-black/[0.07] py-[3px] pl-2.5 pr-[3px] text-[12.5px] font-medium text-[#1D1D1F] dark:bg-white/[0.14] dark:text-[#F5F5F7]"
          >
            <span className="truncate leading-5">{tag}</span>
            <button
              type="button"
              aria-label={`移除风格 ${tag}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                removeTagAt(idx);
              }}
              className="inline-flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#6E6E73] transition-[background-color,color,transform] duration-150 ease-out hover:bg-black/[0.09] hover:text-[#1D1D1F] active:scale-90 dark:text-[#AEAEB2] dark:hover:bg-white/[0.16] dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </motion.span>
        ))}
      </AnimatePresence>
      <textarea
        ref={textareaRef}
        rows={1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onBlur={() => {
          if (draft.trim()) {
            commitDraft(draft);
          }
        }}
        placeholder={tags.length === 0 ? placeholder : "输入后按回车添加..."}
        className="min-w-[84px] flex-1 resize-none overflow-hidden bg-transparent px-[5px] py-1 text-sm leading-5 text-[#1D1D1F] placeholder:text-[#8E8E93] focus:outline-none dark:text-[#F5F5F7] dark:placeholder:text-[#636366]"
      />
    </div>
  );
};
