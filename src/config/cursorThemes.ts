export type CursorSkinId = "christmas" | "default-dark" | "default-light";

export interface CursorAssetMap {
  arrow: string;
  hand: string;
  ibeam: string;
  no: string;
  sizeall: string;
  sizens: string;
  sizewe: string;
  sizenwse: string;
  sizenesw: string;
  crosshair: string;
  help: string;
  nwpen?: string;
  person?: string;
  pin?: string;
  uparrow?: string;
}

export interface HolidayCursorRule {
  id: Exclude<CursorSkinId, "default-dark" | "default-light">;
  label: string;
  /** Inclusive start date (month 1-12, day 1-31) */
  startMonth: number;
  startDay: number;
  /** Inclusive end date (month 1-12, day 1-31) */
  endMonth: number;
  endDay: number;
  /** Set to true once the holiday cursor files are uploaded under /public/assets/cursors/<id>/ */
  enabled: boolean;
}

/**
 * Holiday schedule rules.
 * Dates are matched against the visitor's local date (month/day, year-agnostic).
 * Christmas assets are currently awaiting upload, so `enabled` stays false until uploaded.
 */
export const HOLIDAY_CURSOR_RULES: HolidayCursorRule[] = [
  {
    id: "christmas",
    label: "圣诞限定",
    startMonth: 12,
    startDay: 23,
    endMonth: 12,
    endDay: 25,
    enabled: false,
  },
];

/**
 * Full cursor pack mappings.
 * Uses native 32x32 straight-alpha PNGs extracted losslessly from the uploaded cursor packs.
 * - Light mode uses `default-dark` (`/assets/cursors/default/dark/*.png`)
 * - Dark mode uses `default-light` (`/assets/cursors/default/light/*.png`)
 */
export const CURSOR_PACK_ASSETS: Record<
  "default-dark" | "default-light",
  CursorAssetMap
> = {
  "default-dark": {
    arrow: "/assets/cursors/default/dark/pointer.png?v=3",
    hand: "/assets/cursors/default/dark/link.png?v=3",
    ibeam: "/assets/cursors/default/dark/beam.png?v=3",
    no: "/assets/cursors/default/dark/unavailable.png?v=3",
    sizeall: "/assets/cursors/default/dark/move.png?v=3",
    sizens: "/assets/cursors/default/dark/vert.png?v=3",
    sizewe: "/assets/cursors/default/dark/horz.png?v=3",
    sizenwse: "/assets/cursors/default/dark/dgn1.png?v=3",
    sizenesw: "/assets/cursors/default/dark/dgn2.png?v=3",
    crosshair: "/assets/cursors/default/dark/precision.png?v=3",
    help: "/assets/cursors/default/dark/help.png?v=3",
    nwpen: "/assets/cursors/default/dark/handwriting.png?v=3",
    person: "/assets/cursors/default/dark/person.png?v=3",
    pin: "/assets/cursors/default/dark/pin.png?v=3",
    uparrow: "/assets/cursors/default/dark/alternate.png?v=3",
  },
  "default-light": {
    arrow: "/assets/cursors/default/light/pointer.png?v=3",
    hand: "/assets/cursors/default/light/link.png?v=3",
    ibeam: "/assets/cursors/default/light/beam.png?v=3",
    no: "/assets/cursors/default/light/unavailable.png?v=3",
    sizeall: "/assets/cursors/default/light/move.png?v=3",
    sizens: "/assets/cursors/default/light/vert.png?v=3",
    sizewe: "/assets/cursors/default/light/horz.png?v=3",
    sizenwse: "/assets/cursors/default/light/dgn1.png?v=3",
    sizenesw: "/assets/cursors/default/light/dgn2.png?v=3",
    crosshair: "/assets/cursors/default/light/precision.png?v=3",
    help: "/assets/cursors/default/light/help.png?v=3",
    nwpen: "/assets/cursors/default/light/handwriting.png?v=3",
    person: "/assets/cursors/default/light/person.png?v=3",
    pin: "/assets/cursors/default/light/pin.png?v=3",
    uparrow: "/assets/cursors/default/light/alternate.png?v=3",
  },
};

function isDateInRange(
  month: number,
  day: number,
  startMonth: number,
  startDay: number,
  endMonth: number,
  endDay: number
): boolean {
  const cur = month * 100 + day;
  const start = startMonth * 100 + startDay;
  const end = endMonth * 100 + endDay;
  if (start <= end) {
    return cur >= start && cur <= end;
  }
  return cur >= start || cur <= end;
}

export function resolveActiveHolidayCursorId(
  date: Date = new Date()
): Exclude<CursorSkinId, "default-dark" | "default-light"> | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  for (const rule of HOLIDAY_CURSOR_RULES) {
    if (!rule.enabled) continue;
    if (
      isDateInRange(
        month,
        day,
        rule.startMonth,
        rule.startDay,
        rule.endMonth,
        rule.endDay
      )
    ) {
      return rule.id;
    }
  }
  return null;
}

export function resolveActiveCursorSkinId(
  isDarkMode: boolean,
  date: Date = new Date()
): CursorSkinId {
  const holidayId = resolveActiveHolidayCursorId(date);
  if (holidayId) return holidayId;
  // Dark mode uses light series; light mode uses dark series
  return isDarkMode ? "default-light" : "default-dark";
}
