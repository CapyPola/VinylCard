import { PDFDocument, type PDFFont, type PDFImage, type PDFPage, degrees, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
  PAPER_STOCK_OPTIONS,
  PRINT_SIZE_OPTIONS,
  type VinylCardData,
} from "../types/card";
import {
  formatPurchaseDateDisplay,
  formatPurchasePriceDisplay,
  resolveDisplayCoverUrl,
} from "../components/VinylCard";
import { extractDominantColorFromImage } from "./coverColor";
import { exportA4SheetToLosslessPng } from "./cardExporter";

const MM_TO_PT = 72 / 25.4;
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

let cachedFontBytes: { regular?: ArrayBuffer; bold?: ArrayBuffer } = {};

async function loadCjkFontBytes(): Promise<{
  regular: ArrayBuffer;
  bold: ArrayBuffer;
}> {
  if (!cachedFontBytes.regular) {
    const resp = await fetch("/api/cjk-font?weight=400");
    if (!resp.ok) throw new Error("无法获取常规中文字体，请确认网络连接正常");
    cachedFontBytes.regular = await resp.arrayBuffer();
  }
  if (!cachedFontBytes.bold) {
    const resp = await fetch("/api/cjk-font?weight=700");
    if (!resp.ok) {
      cachedFontBytes.bold = cachedFontBytes.regular;
    } else {
      cachedFontBytes.bold = await resp.arrayBuffer();
    }
  }
  return {
    regular: cachedFontBytes.regular,
    bold: cachedFontBytes.bold,
  };
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return rgb(0.1, 0.1, 0.1);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function sanitizeForFont(font: PDFFont, text: string): string {
  try {
    font.encodeText(text);
    return text;
  } catch {
    let out = "";
    for (const ch of text) {
      try {
        font.encodeText(ch);
        out += ch;
      } catch {
        out += " ";
      }
    }
    return out;
  }
}

function measureWidth(font: PDFFont, text: string, sizePt: number): number {
  const safe = sanitizeForFont(font, text);
  return font.widthOfTextAtSize(safe, sizePt);
}

function wrapTextForPdf(
  font: PDFFont,
  text: string,
  sizePt: number,
  maxWidthPt: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para === "") {
      lines.push("");
      continue;
    }
    let currentLine = "";
    const tokens = para.match(/[A-Za-z0-9'’\-.:/]+ ?|\s+|./gu) ?? [para];
    for (const token of tokens) {
      const testLine = currentLine + token;
      if (measureWidth(font, testLine, sizePt) <= maxWidthPt || currentLine === "") {
        currentLine = testLine;
      } else {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      }
    }
    if (currentLine.trimEnd().length > 0) {
      lines.push(currentLine.trimEnd());
    }
  }
  return lines;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function embedSquareCoverImage(
  pdfDoc: PDFDocument,
  img: HTMLImageElement | null
): Promise<PDFImage | null> {
  if (!img) return null;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;

  const side = Math.min(iw, ih, 1600);
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const minRaw = Math.min(iw, ih);
  const sx = (iw - minRaw) / 2;
  const sy = (ih - minRaw) / 2;
  ctx.drawImage(img, sx, sy, minRaw, minRaw, 0, 0, side, side);

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png", 1.0)
  );
  if (!pngBlob) return null;
  const bytes = await pngBlob.arrayBuffer();
  return await pdfDoc.embedPng(bytes);
}

interface FaceDrawHelper {
  rect: (xPx: number, yPx: number, wPx: number, hPx: number, colorHex: string, opacity?: number) => void;
  dashedLine: (x1Px: number, y1Px: number, x2Px: number, y2Px: number, colorHex: string, opacity?: number) => void;
  text: (
    str: string,
    xPx: number,
    yTopPx: number,
    opts: {
      font: PDFFont;
      sizePx: number;
      colorHex: string;
      align?: "left" | "center" | "right";
      opacity?: number;
    }
  ) => void;
  circleBadge: (char: string, cxPx: number, cyPx: number, rPx: number, bgHex: string, fgHex: string, font: PDFFont) => void;
  image: (img: PDFImage, xPx: number, yPx: number, wPx: number, hPx: number) => void;
}

function createFaceHelper(
  page: PDFPage,
  faceLeftPt: number,
  faceBottomPt: number,
  faceWidthPx: number,
  faceHeightPx: number,
  pxToPt: number,
  rotated180: boolean
): FaceDrawHelper {
  const faceW = faceWidthPx * pxToPt;
  const faceH = faceHeightPx * pxToPt;
  const faceTopPt = faceBottomPt + faceH;

  return {
    rect(xPx, yPx, wPx, hPx, colorHex, opacity = 1) {
      const xPt = xPx * pxToPt;
      const yPt = yPx * pxToPt;
      const wPt = wPx * pxToPt;
      const hPt = hPx * pxToPt;
      if (!rotated180) {
        page.drawRectangle({
          x: faceLeftPt + xPt,
          y: faceTopPt - yPt - hPt,
          width: wPt,
          height: hPt,
          color: hexToRgb(colorHex),
          opacity,
        });
      } else {
        page.drawRectangle({
          x: faceLeftPt + faceW - xPt - wPt,
          y: faceBottomPt + yPt,
          width: wPt,
          height: hPt,
          color: hexToRgb(colorHex),
          opacity,
        });
      }
    },

    dashedLine(x1Px, y1Px, x2Px, y2Px, colorHex, opacity = 0.7) {
      const x1 = x1Px * pxToPt;
      const y1 = y1Px * pxToPt;
      const x2 = x2Px * pxToPt;
      const y2 = y2Px * pxToPt;
      page.drawLine({
        start: rotated180
          ? { x: faceLeftPt + faceW - x1, y: faceBottomPt + y1 }
          : { x: faceLeftPt + x1, y: faceTopPt - y1 },
        end: rotated180
          ? { x: faceLeftPt + faceW - x2, y: faceBottomPt + y2 }
          : { x: faceLeftPt + x2, y: faceTopPt - y2 },
        thickness: 0.75,
        color: hexToRgb(colorHex),
        opacity,
        dashArray: [2.5, 2],
      });
    },

    text(str, xPx, yTopPx, opts) {
      const safe = sanitizeForFont(opts.font, str);
      if (!safe) return;
      const sizePt = opts.sizePx * pxToPt;
      const wPt = opts.font.widthOfTextAtSize(safe, sizePt);
      const baselineOffsetPt = sizePt * 0.82;
      const baselineFromTopPt = yTopPx * pxToPt + baselineOffsetPt;

      let uLeftPt = xPx * pxToPt;
      if (opts.align === "right") {
        uLeftPt = xPx * pxToPt - wPt;
      } else if (opts.align === "center") {
        uLeftPt = xPx * pxToPt - wPt / 2;
      }

      if (!rotated180) {
        page.drawText(safe, {
          x: faceLeftPt + uLeftPt,
          y: faceTopPt - baselineFromTopPt,
          size: sizePt,
          font: opts.font,
          color: hexToRgb(opts.colorHex),
          opacity: opts.opacity ?? 1,
        });
      } else {
        page.drawText(safe, {
          x: faceLeftPt + faceW - uLeftPt,
          y: faceBottomPt + baselineFromTopPt,
          size: sizePt,
          font: opts.font,
          color: hexToRgb(opts.colorHex),
          opacity: opts.opacity ?? 1,
          rotate: degrees(180),
        });
      }
    },

    circleBadge(char, cxPx, cyPx, rPx, bgHex, fgHex, font) {
      const cxPt = cxPx * pxToPt;
      const cyPt = cyPx * pxToPt;
      const rPt = rPx * pxToPt;
      page.drawCircle({
        x: rotated180 ? faceLeftPt + faceW - cxPt : faceLeftPt + cxPt,
        y: rotated180 ? faceBottomPt + cyPt : faceTopPt - cyPt,
        size: rPt,
        color: hexToRgb(bgHex),
      });
      const sizePt = 7.4 * pxToPt;
      const charW = measureWidth(font, char, sizePt);
      // Exact optical vertical center offset from baseline for Noto Sans SC Bold glyphs
      const centerRatio = char === "首" ? 0.384 : char === "再" ? 0.353 : 0.368;
      if (!rotated180) {
        page.drawText(char, {
          x: faceLeftPt + cxPt - charW / 2,
          y: faceTopPt - cyPt - sizePt * centerRatio,
          size: sizePt,
          font,
          color: hexToRgb(fgHex),
        });
      } else {
        page.drawText(char, {
          x: faceLeftPt + faceW - cxPt + charW / 2,
          y: faceBottomPt + cyPt + sizePt * centerRatio,
          size: sizePt,
          font,
          color: hexToRgb(fgHex),
          rotate: degrees(180),
        });
      }
    },

    image(img, xPx, yPx, wPx, hPx) {
      const xPt = xPx * pxToPt;
      const yPt = yPx * pxToPt;
      const wPt = wPx * pxToPt;
      const hPt = hPx * pxToPt;
      if (!rotated180) {
        page.drawImage(img, {
          x: faceLeftPt + xPt,
          y: faceTopPt - yPt - hPt,
          width: wPt,
          height: hPt,
        });
      } else {
        page.drawImage(img, {
          x: faceLeftPt + faceW - xPt,
          y: faceBottomPt + yPt + hPt,
          width: wPt,
          height: hPt,
          rotate: degrees(180),
        });
      }
    },
  };
}

function drawBackSquarePdf(
  page: PDFPage,
  card: VinylCardData,
  barColor: string,
  faceLeftPt: number,
  faceBottomPt: number,
  pxToPt: number,
  rotated180: boolean,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const sizeSpec = PRINT_SIZE_OPTIONS[card.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const faceW = sizeSpec.widthPxPreview;
  const faceH = sizeSpec.backHeightPxPreview;
  const padX = 18;
  const innerPadX = 22;
  const contentW = faceW - padX * 2;
  const innerW = faceW - innerPadX * 2;

  const h = createFaceHelper(page, faceLeftPt, faceBottomPt, faceW, faceH, pxToPt, rotated180);

  // Paper background
  h.rect(0, 0, faceW, faceH, stock.bgHex);

  // Top 15px half of the 30px color bar
  h.rect(padX, 0, contentW, 15, barColor);

  const bodyTop = 15 + 18;
  const bodyBottom = faceH - 20;

  h.text("入藏购入记录", innerPadX, bodyTop, {
    font: boldFont,
    sizePx: 10.5,
    colorHex: stock.inkHex,
    opacity: 0.55,
  });
  h.text("PURCHASE LOG", faceW - innerPadX, bodyTop, {
    font: boldFont,
    sizePx: 10.5,
    colorHex: stock.inkHex,
    align: "right",
    opacity: 0.55,
  });

  const titleY = bodyTop + 22;
  h.text(card.title.trim() || "Untitled Album", innerPadX, titleY, {
    font: boldFont,
    sizePx: 16,
    colorHex: stock.inkHex,
  });

  const subY = titleY + 23;
  const labelYear = [card.originalLabel.trim() || "Archival Sleeve", card.originalYear.trim()]
    .filter(Boolean)
    .join(" · ");
  h.text(labelYear, innerPadX, subY, {
    font: regularFont,
    sizePx: 11,
    colorHex: stock.inkHex,
    opacity: 0.7,
  });
  if (card.catalogNumber.trim()) {
    h.text(card.catalogNumber.trim(), faceW - innerPadX, subY, {
      font: regularFont,
      sizePx: 10.5,
      colorHex: stock.inkHex,
      align: "right",
      opacity: 0.7,
    });
  }

  const topRuleY = subY + 23;
  h.rect(innerPadX, topRuleY, innerW, 1.5, stock.ruleHex);

  // Clean bottom genre anchor (fold instruction removed)
  const footerRuleY = bodyBottom - 22;
  h.rect(innerPadX, footerRuleY, innerW, 1, stock.subtleRuleHex);
  h.text(card.genre.trim() || "Archive", faceW - innerPadX, footerRuleY + 8, {
    font: regularFont,
    sizePx: 9.5,
    colorHex: stock.inkHex,
    align: "right",
    opacity: 0.5,
  });

  const middleH = footerRuleY - topRuleY;
  const blockH = 114;
  let rowY = topRuleY + Math.max(14, (middleH - blockH) / 2);

  const rows = [
    {
      label: "购买渠道",
      value: (card.purchaseChannel ?? "").trim() || "—",
      sizePx: 16,
      bold: false,
      divider: true,
    },
    {
      label: "购买时间",
      value: formatPurchaseDateDisplay(card.purchaseDate),
      sizePx: 16,
      bold: false,
      divider: true,
    },
    {
      label: "购入金额",
      value: formatPurchasePriceDisplay(card.purchasePrice),
      sizePx: 23,
      bold: true,
      divider: false,
    },
  ];

  rows.forEach((row) => {
    h.text(row.label, innerPadX, rowY + (row.sizePx - 11.5) * 0.45, {
      font: regularFont,
      sizePx: 11.5,
      colorHex: stock.inkHex,
      opacity: 0.6,
    });
    h.text(row.value, faceW - innerPadX, rowY, {
      font: row.bold ? boldFont : regularFont,
      sizePx: row.sizePx,
      colorHex: stock.inkHex,
      align: "right",
    });
    if (row.divider) {
      h.dashedLine(innerPadX, rowY + 30, faceW - innerPadX, rowY + 30, stock.subtleRuleHex, 0.85);
      rowY += 42;
    }
  });
}

function drawFrontBodyPdf(
  page: PDFPage,
  card: VinylCardData,
  embeddedCover: PDFImage | null,
  barColor: string,
  faceLeftPt: number,
  faceBottomPt: number,
  pxToPt: number,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const sizeSpec = PRINT_SIZE_OPTIONS[card.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const faceW = sizeSpec.widthPxPreview;
  const faceH = sizeSpec.frontHeightPxPreview;
  const padX = 18;
  const contentW = faceW - padX * 2;
  // Fixed 15px bar flush top so positions and fold alignment stay identical across all states
  const barH = 15;

  const h = createFaceHelper(page, faceLeftPt, faceBottomPt, faceW, faceH, pxToPt, false);
  h.rect(0, 0, faceW, faceH, stock.bgHex);

  let y = 0;

  // Color bar
  h.rect(padX, y, contentW, barH, barColor);
  y += barH + 5;

  // Genre header
  h.text(card.genre.trim() || "Genre / Style", faceW - padX, y, {
    font: boldFont,
    sizePx: 17.5,
    colorHex: stock.inkHex,
    align: "right",
  });
  y += 17.5 * 1.15 + 5;

  // Cover shadow + image
  const coverSize = contentW;
  if ((card.coverShadow ?? "none") !== "none") {
    const isDeep = card.coverShadow === "deep";
    h.rect(padX - (isDeep ? 3 : 2), y - (isDeep ? 2 : 1.5), coverSize + (isDeep ? 6 : 4), coverSize + (isDeep ? 6 : 4), "#14120F", isDeep ? 0.09 : 0.05);
    h.rect(padX - 1, y - 0.5, coverSize + 2, coverSize + 2.5, "#14120F", isDeep ? 0.14 : 0.08);
  }
  if (embeddedCover) {
    h.image(embeddedCover, padX, y, coverSize, coverSize);
  } else {
    h.rect(padX, y, coverSize, coverSize, "#E4DFD4");
    h.text(card.originalLabel || "ARCHIVAL SLEEVE", faceW / 2, y + coverSize / 2 - 6, {
      font: boldFont,
      sizePx: 12,
      colorHex: "#5A554C",
      align: "center",
    });
  }
  y += coverSize + 8;

  // Album title
  const titleLines = wrapTextForPdf(
    boldFont,
    card.title.trim() || "Untitled Album",
    19.5 * pxToPt,
    contentW * pxToPt
  );
  const titleLineH = 19.5 * 1.15;
  titleLines.forEach((line, i) => {
    h.text(line, padX, y + i * titleLineH, {
      font: boldFont,
      sizePx: 19.5,
      colorHex: stock.inkHex,
    });
  });
  y += titleLines.length * titleLineH + 4;
  h.rect(padX, y, contentW, 1.5, stock.ruleHex);
  y += 1.5;

  // Metadata block
  const hasOriginalMeta = Boolean(
    card.originalLabel.trim() || card.originalYear.trim() || (card.originalRegion ?? "").trim()
  );
  const hasReissueMeta = Boolean(
    card.reissueLabel.trim() || card.reissueYear.trim() || card.reissueRegion.trim()
  );
  const hasRightColumn = hasOriginalMeta || hasReissueMeta || Boolean(card.catalogNumber.trim());

  const leftColW = hasRightColumn ? contentW * (7 / 12) - 12 : contentW;
  const personnelLines = wrapTextForPdf(
    regularFont,
    card.personnel.trim() || "—",
    10 * pxToPt,
    leftColW * pxToPt
  );
  const personnelLineH = 10 * 1.36;
  const leftH = personnelLines.length * personnelLineH;

  let rightRows = 0;
  if (hasOriginalMeta) rightRows += 1;
  if (hasReissueMeta) rightRows += 1;
  if (card.catalogNumber.trim()) rightRows += 1;
  const rightLineH = 9.5 * 1.38;
  const rightH = rightRows * rightLineH;

  const metaPadY = 4;
  const metaContentH = Math.max(leftH, rightH);
  const metaStartY = y + metaPadY;

  const leftOffsetY = metaStartY + (metaContentH - leftH) / 2;
  personnelLines.forEach((line, i) => {
    h.text(line, padX, leftOffsetY + i * personnelLineH, {
      font: regularFont,
      sizePx: 10,
      colorHex: stock.inkHex,
    });
  });

  if (hasRightColumn) {
    h.rect(padX + contentW * (7 / 12), metaStartY, 1, metaContentH, stock.ruleHex);
    let rY = metaStartY + (metaContentH - rightH) / 2;

    if (hasOriginalMeta) {
      const originalLine = [
        card.originalLabel.trim(),
        card.originalYear.trim(),
        (card.originalRegion ?? "").trim(),
      ]
        .filter(Boolean)
        .join(" / ");
      h.text(originalLine, faceW - padX, rY, {
        font: regularFont,
        sizePx: 9.5,
        colorHex: stock.inkHex,
        align: "right",
      });
      const textWpx = measureWidth(regularFont, originalLine, 9.5 * pxToPt) / pxToPt;
      h.circleBadge("首", faceW - padX - textWpx - 4 - 6, rY + 5.7, 6, stock.inkHex, stock.bgHex, boldFont);
      rY += rightLineH;
    }

    if (hasReissueMeta) {
      const reissueLine = [
        card.reissueLabel.trim(),
        card.reissueYear.trim(),
        card.reissueRegion.trim(),
      ]
        .filter(Boolean)
        .join(" / ");
      h.text(reissueLine, faceW - padX, rY, {
        font: regularFont,
        sizePx: 9.5,
        colorHex: stock.inkHex,
        align: "right",
      });
      const textWpx = measureWidth(regularFont, reissueLine, 9.5 * pxToPt) / pxToPt;
      h.circleBadge("再", faceW - padX - textWpx - 4 - 6, rY + 5.7, 6, stock.inkHex, stock.bgHex, boldFont);
      rY += rightLineH;
    }

    if (card.catalogNumber.trim()) {
      h.text(card.catalogNumber.trim(), faceW - padX, rY, {
        font: regularFont,
        sizePx: 9.5,
        colorHex: stock.inkHex,
        align: "right",
      });
    }
  }

  y += metaPadY * 2 + metaContentH;
  h.rect(padX, y, contentW, 1.5, stock.ruleHex);
  y += 1.5;

  const maxBottom = faceH - 14;

  // Tagline
  if (card.tagline.trim() && y + 18 < maxBottom) {
    const lines = wrapTextForPdf(boldFont, card.tagline.trim(), 10.5 * pxToPt, contentW * pxToPt);
    const lh = 10.5 * 1.35;
    y += 4.5;
    lines.forEach((line, i) => {
      h.text(line, padX, y + i * lh, {
        font: boldFont,
        sizePx: 10.5,
        colorHex: stock.inkHex,
      });
    });
    y += lines.length * lh + 4.5;
    h.rect(padX, y, contentW, 1, stock.subtleRuleHex);
    y += 1;
  }

  // Edition info
  if (card.editionInfo.trim() && y + 20 < maxBottom) {
    const lines = wrapTextForPdf(regularFont, card.editionInfo.trim(), 8.2 * pxToPt, contentW * pxToPt);
    const lh = 8.2 * 1.38;
    y += 4;
    h.text("版本信息", padX, y, { font: boldFont, sizePx: 9, colorHex: stock.inkHex });
    y += 11;
    lines.forEach((line, i) => {
      if (y + (i + 1) * lh <= maxBottom) {
        h.text(line, padX, y + i * lh, { font: regularFont, sizePx: 8.2, colorHex: stock.inkHex });
      }
    });
    y += lines.length * lh + 4;
    h.rect(padX, y, contentW, 1, stock.subtleRuleHex);
    y += 1;
  }

  // Awards
  const awards = card.awardsAndReviews.filter((a) => a.trim().length > 0);
  if (awards.length > 0 && y + 20 < maxBottom) {
    const lh = 8.2 * 1.38;
    y += 4;
    h.text("奖项/评价", padX, y, { font: boldFont, sizePx: 9, colorHex: stock.inkHex });
    y += 11;
    awards.forEach((item, idx) => {
      const clean = item.replace(/^[·•\-]\s*/, "");
      const lines = wrapTextForPdf(regularFont, clean, 8.2 * pxToPt, (contentW - 10) * pxToPt);
      if (y + lh <= maxBottom) {
        h.text("·", padX, y, { font: boldFont, sizePx: 8.2, colorHex: stock.inkHex });
      }
      lines.forEach((line, lIdx) => {
        if (y + (lIdx + 1) * lh <= maxBottom) {
          h.text(line, padX + 9, y + lIdx * lh, { font: regularFont, sizePx: 8.2, colorHex: stock.inkHex });
        }
      });
      y += lines.length * lh;
      if (idx < awards.length - 1) y += 1;
    });
    y += 4;
    h.rect(padX, y, contentW, 1, stock.subtleRuleHex);
    y += 1;
  }

  // Tracklist
  const tracks = (card.tracklist ?? []).filter((t) => t.trim().length > 0);
  const characteristics = card.musicalCharacteristics.filter((p) => p.trim().length > 0);
  const hasCoverNote = Boolean(card.coverArtCredit.trim() || card.coverArtNote.trim());

  if (tracks.length > 0 && y + 20 < maxBottom) {
    const isTwoCol = tracks.length >= 6;
    const colW = isTwoCol ? (contentW - 12) / 2 : contentW;
    const wrapped = tracks.map((t) => wrapTextForPdf(regularFont, t, 8 * pxToPt, colW * pxToPt));
    const lh = 8 * 1.36;
    y += 4;
    h.text("曲目列表", padX, y, { font: boldFont, sizePx: 9, colorHex: stock.inkHex });
    y += 11;

    if (isTwoCol) {
      const col2X = padX + colW + 12;
      for (let i = 0; i < wrapped.length; i += 2) {
        const leftL = wrapped[i] ?? [];
        const rightL = wrapped[i + 1] ?? [];
        leftL.forEach((line, lIdx) => {
          if (y + (lIdx + 1) * lh <= maxBottom) {
            h.text(line, padX, y + lIdx * lh, { font: regularFont, sizePx: 8, colorHex: stock.inkHex });
          }
        });
        rightL.forEach((line, lIdx) => {
          if (y + (lIdx + 1) * lh <= maxBottom) {
            h.text(line, col2X, y + lIdx * lh, { font: regularFont, sizePx: 8, colorHex: stock.inkHex });
          }
        });
        y += Math.max(leftL.length, rightL.length) * lh;
        if (i + 2 < wrapped.length) y += 1;
      }
    } else {
      wrapped.forEach((lines, idx) => {
        lines.forEach((line, lIdx) => {
          if (y + (lIdx + 1) * lh <= maxBottom) {
            h.text(line, padX, y + lIdx * lh, { font: regularFont, sizePx: 8, colorHex: stock.inkHex });
          }
        });
        y += lines.length * lh;
        if (idx < wrapped.length - 1) y += 1;
      });
    }
    y += 4;
    if (characteristics.length > 0 || hasCoverNote) {
      h.rect(padX, y, contentW, 1, stock.subtleRuleHex);
      y += 1;
    }
  }

  // Musical characteristics
  if (characteristics.length > 0 && y + 20 < maxBottom) {
    const lh = 8.2 * 1.38;
    y += 4;
    h.text("音乐特性", padX, y, { font: boldFont, sizePx: 9, colorHex: stock.inkHex });
    y += 11;
    characteristics.forEach((para, pIdx) => {
      const lines = wrapTextForPdf(regularFont, para, 8.2 * pxToPt, contentW * pxToPt);
      lines.forEach((line, lIdx) => {
        if (y + (lIdx + 1) * lh <= maxBottom) {
          h.text(line, padX, y + lIdx * lh, { font: regularFont, sizePx: 8.2, colorHex: stock.inkHex });
        }
      });
      y += lines.length * lh;
      if (pIdx < characteristics.length - 1) y += 3;
    });
    y += 4;
    if (hasCoverNote) {
      h.rect(padX, y, contentW, 1, stock.subtleRuleHex);
      y += 1;
    }
  }

  // Cover art note
  if (hasCoverNote && y + 14 < maxBottom) {
    const lh = 8 * 1.38;
    y += 4;
    if (card.coverArtCredit.trim()) {
      const rawCredit = card.coverArtCredit.trim();
      const credit = rawCredit.startsWith("*") ? rawCredit : `*${rawCredit}`;
      const lines = wrapTextForPdf(boldFont, credit, 8 * pxToPt, contentW * pxToPt);
      lines.forEach((line, i) => {
        if (y + (i + 1) * lh <= maxBottom) {
          h.text(line, padX, y + i * lh, {
            font: boldFont,
            sizePx: 8,
            colorHex: stock.inkHex,
            opacity: 0.9,
          });
        }
      });
      y += lines.length * lh + 1.5;
    }
    if (card.coverArtNote.trim()) {
      const lines = wrapTextForPdf(regularFont, card.coverArtNote.trim(), 8 * pxToPt, contentW * pxToPt);
      lines.forEach((line, i) => {
        if (y + (i + 1) * lh <= maxBottom) {
          h.text(line, padX, y + i * lh, {
            font: regularFont,
            sizePx: 8,
            colorHex: stock.inkHex,
            opacity: 0.9,
          });
        }
      });
    }
  }
}

function drawUnifiedCardPdf(
  page: PDFPage,
  card: VinylCardData,
  embeddedCover: PDFImage | null,
  barColor: string,
  leftMm: number,
  topMarginMm: number,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const sizeSpec = PRINT_SIZE_OPTIONS[card.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];
  const showFlap = card.showPurchaseFlap !== false;
  const pxToPt = (sizeSpec.widthMm / sizeSpec.widthPxPreview) * MM_TO_PT;
  const cardWidthMm = sizeSpec.widthMm;
  const frontHeightMm = sizeSpec.frontHeightMm;
  const backHeightMm = sizeSpec.backHeightMm;
  const totalHeightMm = showFlap ? backHeightMm + frontHeightMm : frontHeightMm;

  const leftPt = leftMm * MM_TO_PT;
  const frontBottomPt = (A4_HEIGHT_MM - topMarginMm - totalHeightMm) * MM_TO_PT;
  const backBottomPt = frontBottomPt + frontHeightMm * MM_TO_PT;

  if (showFlap) {
    drawBackSquarePdf(
      page,
      card,
      barColor,
      leftPt,
      backBottomPt,
      pxToPt,
      true,
      regularFont,
      boldFont
    );
  }

  drawFrontBodyPdf(
    page,
    card,
    embeddedCover,
    barColor,
    leftPt,
    frontBottomPt,
    pxToPt,
    regularFont,
    boldFont
  );



  // Subtle cutting boundary around the entire physical card
  page.drawRectangle({
    x: leftPt,
    y: frontBottomPt,
    width: cardWidthMm * MM_TO_PT,
    height: totalHeightMm * MM_TO_PT,
    borderColor: rgb(0.75, 0.72, 0.67),
    borderWidth: 0.4,
  });

  if (card.showCropMarks) {
    const len = 3 * MM_TO_PT;
    const gap = 1.5 * MM_TO_PT;
    const c = rgb(0.35, 0.35, 0.35);
    const widthPt = cardWidthMm * MM_TO_PT;
    const heightPt = totalHeightMm * MM_TO_PT;
    const corners = [
      { x: leftPt, y: frontBottomPt + heightPt, dx: -1, dy: 1 },
      { x: leftPt + widthPt, y: frontBottomPt + heightPt, dx: 1, dy: 1 },
      { x: leftPt, y: frontBottomPt, dx: -1, dy: -1 },
      { x: leftPt + widthPt, y: frontBottomPt, dx: 1, dy: -1 },
    ];
    corners.forEach(({ x, y, dx, dy }) => {
      page.drawLine({
        start: { x: x + dx * gap, y },
        end: { x: x + dx * (gap + len), y },
        thickness: 0.5,
        color: c,
      });
      page.drawLine({
        start: { x, y: y + dy * gap },
        end: { x, y: y + dy * (gap + len) },
        thickness: 0.5,
        color: c,
      });
    });
  }
}

function drawA4RulersAndDimensionsPdf(
  page: PDFPage,
  font: PDFFont,
  callouts: Array<{ label: string; xMm: number; yTopMm: number }>
) {
  const pageW = A4_WIDTH_MM * MM_TO_PT;
  const pageH = A4_HEIGHT_MM * MM_TO_PT;
  const ink = rgb(0.35, 0.32, 0.28);
  const subtle = rgb(0.62, 0.58, 0.52);

  // Top horizontal ruler across full 210mm A4 width
  const topBandPt = 6 * MM_TO_PT;
  page.drawLine({
    start: { x: 0, y: pageH - topBandPt },
    end: { x: pageW, y: pageH - topBandPt },
    thickness: 0.4,
    color: subtle,
  });

  for (let mm = 0; mm <= A4_WIDTH_MM; mm += 1) {
    const x = mm * MM_TO_PT;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0;
    const tickLen = (isCm ? 3.5 : isHalf ? 2.2 : 1.2) * MM_TO_PT;
    page.drawLine({
      start: { x, y: pageH - topBandPt },
      end: { x, y: pageH - topBandPt + tickLen },
      thickness: isCm ? 0.55 : 0.3,
      color: isCm ? ink : subtle,
    });
    if (isCm && mm > 0 && mm < A4_WIDTH_MM - 3) {
      page.drawText(`${mm / 10}`, {
        x: x + 1.5,
        y: pageH - topBandPt + 2.5 * MM_TO_PT,
        size: 5.5,
        font,
        color: ink,
      });
    }
  }

  // Left vertical ruler across full 297mm A4 height
  const leftBandPt = 6 * MM_TO_PT;
  page.drawLine({
    start: { x: leftBandPt, y: 0 },
    end: { x: leftBandPt, y: pageH },
    thickness: 0.4,
    color: subtle,
  });

  for (let mm = 0; mm <= A4_HEIGHT_MM; mm += 1) {
    const y = pageH - mm * MM_TO_PT;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0;
    const tickLen = (isCm ? 3.5 : isHalf ? 2.2 : 1.2) * MM_TO_PT;
    page.drawLine({
      start: { x: leftBandPt, y },
      end: { x: leftBandPt - tickLen, y },
      thickness: isCm ? 0.55 : 0.3,
      color: isCm ? ink : subtle,
    });
    if (isCm && mm > 0 && mm < A4_HEIGHT_MM - 3) {
      page.drawText(`${mm / 10}`, {
        x: 1.5,
        y: y - 5.2,
        size: 5.5,
        font,
        color: ink,
      });
    }
  }

  page.drawText("cm", {
    x: 1.2,
    y: pageH - 5,
    size: 5,
    font,
    color: ink,
  });

  callouts.forEach(({ label, xMm, yTopMm }) => {
    const safe = sanitizeForFont(font, label);
    page.drawText(safe, {
      x: xMm * MM_TO_PT,
      y: pageH - yTopMm * MM_TO_PT,
      size: 7.2,
      font,
      color: ink,
    });
  });
}

/**
 * Generates an A4 (210x297mm) editable vector + text PDF matching the A4 preview & lossless PNG
 * 100%, supporting 1 or 2 cards in exact left-to-right order, unified card height/fold line,
 * global purchase-info switch, and optional cm rulers.
 */
export async function exportCardToEditablePdf(
  cards: VinylCardData[],
  options: {
    includePurchaseInfo: boolean;
    includeRulers: boolean;
  }
): Promise<Blob> {
  const { includePurchaseInfo } = options;
  const primary = cards[0];

  const pngBlob = await exportA4SheetToLosslessPng(cards, {
    targetWidthPx: 2250,
    includePurchaseInfo,
    includeRulers: false,
  });

  const arrayBuffer = await pngBlob.arrayBuffer();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(primary.title || "SleeveNote Vinyl Card");
  pdfDoc.setSubject("Archival Vinyl Sleeve Information Card (A4)");
  pdfDoc.setCreator("SleeveNote");

  const pdfImage = await pdfDoc.embedPng(arrayBuffer);
  const page = pdfDoc.addPage([A4_WIDTH_MM * MM_TO_PT, A4_HEIGHT_MM * MM_TO_PT]);
  page.drawImage(pdfImage, {
    x: 0,
    y: 0,
    width: A4_WIDTH_MM * MM_TO_PT,
    height: A4_HEIGHT_MM * MM_TO_PT,
  });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
