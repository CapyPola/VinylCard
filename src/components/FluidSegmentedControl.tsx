import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface FluidSegmentOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

interface FluidSegmentedControlProps<T extends string> {
  value: T | null;
  options: ReadonlyArray<FluidSegmentOption<T>>;
  onChange: (value: T) => void;
  shape?: "pill" | "rounded";
  layout?: "equal" | "auto";
  expandOnMobile?: boolean;
  size?: "xs" | "sm" | "md" | "tall";
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

interface SegmentRect {
  left: number;
  width: number;
  height: number;
}

export function FluidSegmentedControl<T extends string>({
  value,
  options,
  onChange,
  shape = "pill",
  layout = "equal",
  expandOnMobile = false,
  size = "md",
  disabled = false,
  ariaLabel,
  className = "",
}: FluidSegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [rects, setRects] = useState<SegmentRect[]>([]);
  const [visualValue, setVisualValue] = useState<T | null>(value);
  const prevVisualRef = useRef<T | null>(value);

  // Sync visualValue if parent prop changes externally (e.g. preset load, slider scrub)
  useEffect(() => {
    setVisualValue((prev) => (prev === value ? prev : value));
    prevVisualRef.current = value;
  }, [value]);

  const activeIndex =
    visualValue === null ? -1 : options.findIndex((opt) => opt.value === visualValue);

  const measure = () => {
    const trackEl = trackRef.current;
    if (!trackEl) return;
    const next: SegmentRect[] = options.map((_, idx) => {
      const btn = buttonRefs.current[idx];
      if (!btn) return { left: 0, width: 0, height: 0 };
      return {
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
      };
    });
    setRects((prev) => {
      if (
        prev.length === next.length &&
        prev.every(
          (r, i) =>
            Math.abs(r.left - next[i].left) < 0.5 &&
            Math.abs(r.width - next[i].width) < 0.5 &&
            Math.abs(r.height - next[i].height) < 0.5
        )
      ) {
        return prev;
      }
      return next;
    });
  };

  useLayoutEffect(() => {
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.length, size, layout, shape]);

  useEffect(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(trackEl);
    buttonRefs.current.forEach((btn) => {
      if (btn) ro.observe(btn);
    });
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.length]);

  const outerRadiusClass = shape === "rounded" ? "rounded-xl" : "rounded-full";
  const innerRadiusClass = shape === "rounded" ? "rounded-[9px]" : "rounded-full";

  const heightClass =
    size === "xs"
      ? "h-7"
      : size === "sm"
        ? "h-8"
        : size === "tall"
          ? "min-h-[46px]"
          : "h-9";

  const hasOnlyIcons = options.every(
    (opt) => opt.icon && (opt.label === null || opt.label === undefined || opt.label === "")
  );

  const buttonTextSizeClass = hasOnlyIcons
    ? size === "xs"
      ? "px-2 text-[11px]"
      : "px-2.5 text-xs"
    : size === "xs"
      ? "px-2.5 text-[11px]"
      : size === "sm"
        ? "px-3 text-xs"
        : size === "tall"
          ? "px-1.5 py-1.5 text-xs"
          : layout === "equal"
            ? "px-2 text-xs"
            : "px-3 text-xs";

  const activeRect = activeIndex >= 0 ? rects[activeIndex] : undefined;
  const fallbackRect = rects[0];
  const hasMeasured = Boolean(fallbackRect && fallbackRect.width > 0);
  const targetRect = activeRect ?? fallbackRect;
  const showIndicator = Boolean(hasMeasured && activeRect && activeRect.width > 0);

  const useGridOnDesktop = layout === "equal";
  const useMobileGrid = !useGridOnDesktop && expandOnMobile;

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`relative ${
        useGridOnDesktop
          ? "grid w-full"
          : useMobileGrid
            ? "grid w-full sm:inline-flex sm:w-auto sm:items-center"
            : "inline-flex items-center"
      } ${heightClass} ${outerRadiusClass} bg-black/[0.05] p-[3px] dark:bg-white/[0.08] ${className}`}
      style={
        useGridOnDesktop || useMobileGrid
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      <div
        ref={trackRef}
        className={`relative ${
          useGridOnDesktop
            ? "col-span-full grid h-full w-full"
            : useMobileGrid
              ? "col-span-full grid h-full w-full sm:flex sm:w-auto sm:items-center"
              : "flex h-full items-center"
        }`}
        style={
          useGridOnDesktop || useMobileGrid
            ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
            : undefined
        }
      >
        {hasMeasured && targetRect && (
          <div
            aria-hidden="true"
            style={{
              width: `${targetRect.width}px`,
              transform: `translate3d(${targetRect.left}px, 0, 0)`,
              opacity: showIndicator ? 1 : 0,
              willChange: "transform, width",
              transition:
                "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease-out",
            }}
            className={`pointer-events-none absolute top-0 bottom-0 left-0 z-[1] ${innerRadiusClass} bg-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.16)] dark:bg-[#F5F5F7] dark:shadow-[0_1px_4px_rgba(0,0,0,0.3)]`}
          />
        )}

        {options.map((opt, idx) => {
          const isActive = visualValue !== null && opt.value === visualValue;
          const isOptDisabled = disabled || Boolean(opt.disabled);
          const hasLabel =
            opt.label !== null && opt.label !== undefined && opt.label !== "";
          return (
            <button
              key={opt.value}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={opt.ariaLabel ?? opt.title}
              disabled={isOptDisabled}
              title={opt.title}
              onClick={() => {
                if (!isOptDisabled && opt.value !== visualValue) {
                  prevVisualRef.current = opt.value;
                  setVisualValue(opt.value);
                  onChange(opt.value);
                }
              }}
              className={`relative z-10 flex h-full ${
                useMobileGrid ? "w-full min-w-0 sm:w-auto" : ""
              } items-center justify-center ${
                hasLabel ? "gap-1.5" : ""
              } ${innerRadiusClass} ${buttonTextSizeClass} leading-none whitespace-nowrap transition-colors duration-200 ${
                isOptDisabled ? "cursor-not-allowed" : "cursor-pointer"
              } ${
                !hasMeasured && isActive
                  ? "bg-[#1D1D1F] font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F]"
                  : isActive
                    ? "font-semibold text-white dark:text-[#1D1D1F]"
                    : "font-medium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98989D] dark:hover:text-[#F5F5F7]"
              }`}
            >
              {opt.icon}
              {hasLabel ? opt.label : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
