import {
  getCoverShadowSpec,
  getEffectiveCardDimensions,
  PAPER_STOCK_OPTIONS,
  PRINT_SIZE_OPTIONS,
  resolveCoverArtCreditDisplay,
  resolveModuleFontFamily,
  type VinylCardData,
} from "../types/card";
import {
  formatBackArtistDisplay,
  formatPurchaseDateDisplay,
  formatPurchasePriceDisplay,
  resolveDisplayCoverUrl,
} from "../components/VinylCard";
import { extractDominantColorFromImage } from "./coverColor";
import { packCardsOnSheet, type SheetOrientation } from "./sheetLayout";

const FONT_FAMILY =
  '"Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const MONO_FONT_FAMILY =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

function setCtxLetterSpacing(ctx: CanvasRenderingContext2D, px: number) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ("letterSpacing" in c) {
    c.letterSpacing = `${px}px`;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapMixedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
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
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
        continue;
      }
      if (currentLine !== "") {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      } else {
        currentLine = token;
      }
      // Break overly long single token char-by-char (matches CSS break-words)
      if (ctx.measureText(currentLine).width > maxWidth) {
        let partial = "";
        for (const ch of currentLine) {
          if (ctx.measureText(partial + ch).width <= maxWidth || partial === "") {
            partial += ch;
          } else {
            lines.push(partial);
            partial = ch;
          }
        }
        currentLine = partial;
      }
    }
    if (currentLine.trimEnd().length > 0) {
      lines.push(currentLine.trimEnd());
    }
  }
  return lines;
}

function truncateTextWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = "…";
  const ellW = ctx.measureText(ellipsis).width;
  if (ellW >= maxWidth) return "";
  let out = "";
  for (const ch of text) {
    if (ctx.measureText(out + ch).width + ellW > maxWidth) break;
    out += ch;
  }
  return out + ellipsis;
}

function drawBadgeChar(
  ctx: CanvasRenderingContext2D,
  char: string,
  centerX: number,
  centerY: number,
  radius: number,
  bgColor: string,
  fgColor: string,
  scale: number
) {
  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fgColor;
  ctx.font = `700 ${7.5 * scale}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(char, centerX, centerY);
  ctx.restore();
}

function renderBackSquareFace(
  ctx: CanvasRenderingContext2D,
  card: VinylCardData,
  barColor: string,
  originX: number,
  originY: number,
  faceW: number,
  faceH: number,
  scale: number,
  rotated180: boolean
) {
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const padX = 18 * scale;
  const contentW = faceW - padX * 2;

  ctx.save();
  if (rotated180) {
    ctx.translate(originX + faceW / 2, originY + faceH / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-(originX + faceW / 2), -(originY + faceH / 2));
  }

  // Top 15px half of the 30px color bar
  const halfBarH = 15 * scale;
  ctx.fillStyle = barColor;
  ctx.fillRect(originX + padX, originY, contentW, halfBarH);

  const bodyTop = originY + halfBarH + 18 * scale;
  const bodyBottom = originY + faceH - 20 * scale;

  const backFont = resolveModuleFontFamily(card, "backPurchase");
  const backCustomFont = Boolean(
    card.moduleFonts?.backPurchase && card.moduleFonts.backPurchase !== "default"
  );

  // Header row (14px line box, tracking-[0.08em])
  const headerLineH = 14 * scale;
  ctx.fillStyle = stock.inkHex;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 ${10.5 * scale}px ${backFont}`;
  setCtxLetterSpacing(ctx, 10.5 * 0.08 * scale);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("购入记录", originX + padX, bodyTop + headerLineH / 2);
  ctx.textAlign = "right";
  ctx.fillText("PURCHASE LOG", originX + faceW - padX, bodyTop + headerLineH / 2);
  setCtxLetterSpacing(ctx, 0);
  ctx.globalAlpha = 1;

  // Title (mt-[10px], 19px line box, tracking-[-0.015em])
  const titleY = bodyTop + headerLineH + 10 * scale;
  const titleLineH = 19 * scale;
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${16 * scale}px ${backFont}`;
  setCtxLetterSpacing(ctx, 16 * -0.015 * scale);
  ctx.textAlign = "left";
  const titleDisplay = truncateTextWithEllipsis(
    ctx,
    card.title.trim() || "Untitled Album",
    contentW
  );
  ctx.fillText(titleDisplay, originX + padX, titleY + titleLineH / 2);
  setCtxLetterSpacing(ctx, 0);

  // Subtitle: Artist · Year (left) + Catalog Number (right), mt-[4px], 15px line box
  const subY = titleY + titleLineH + 4 * scale;
  const subLineH = 15 * scale;
  ctx.globalAlpha = 0.7;
  ctx.textBaseline = "middle";

  const catalogText = card.catalogNumber.trim();
  let catalogW = 0;
  if (catalogText) {
    ctx.font = `500 ${10.5 * scale}px ${backCustomFont ? backFont : MONO_FONT_FAMILY}`;
    catalogW = ctx.measureText(catalogText).width;
    ctx.textAlign = "right";
    ctx.fillText(catalogText, originX + faceW - padX, subY + subLineH / 2);
  }

  const backArtistText = formatBackArtistDisplay(card.personnel);
  const backYearText = card.originalYear.trim();
  const backLeftLabel = backArtistText || (backYearText ? "" : "Archival Sleeve");
  const yearSuffix = backYearText ? (backLeftLabel ? `  · ${backYearText}` : backYearText) : "";

  ctx.font = `500 ${11 * scale}px ${backFont}`;
  const availLeftW = contentW - (catalogW > 0 ? catalogW + 8 * scale : 0);
  const yearW = yearSuffix ? ctx.measureText(yearSuffix).width : 0;
  const artistMaxW = Math.max(0, availLeftW - yearW);
  const artistClipped = backLeftLabel
    ? truncateTextWithEllipsis(ctx, backLeftLabel, artistMaxW)
    : "";

  ctx.textAlign = "left";
  let curLeftX = originX + padX;
  if (artistClipped) {
    ctx.fillText(artistClipped, curLeftX, subY + subLineH / 2);
    curLeftX += ctx.measureText(artistClipped).width;
  }
  if (yearSuffix) {
    ctx.fillText(yearSuffix, curLeftX, subY + subLineH / 2);
  }
  ctx.globalAlpha = 1;

  // pb-[10px] + 1.5px borderBottom
  const topRuleY = subY + subLineH + 10 * scale;
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, topRuleY, contentW, 1.5 * scale);
  const middleTop = topRuleY + 1.5 * scale;

  // Footer: pt-[10px] + 13px line box + 1px borderTop
  const footerLineH = 13 * scale;
  const footerRuleY = bodyBottom - footerLineH - 10 * scale - 1 * scale;
  ctx.fillStyle = stock.subtleRuleHex;
  ctx.fillRect(originX + padX, footerRuleY, contentW, 1 * scale);

  ctx.fillStyle = stock.inkHex;
  ctx.globalAlpha = 0.5;
  ctx.font = `400 ${9.5 * scale}px ${backFont}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const genreDisplay = truncateTextWithEllipsis(
    ctx,
    card.genre.trim() || "Archive",
    contentW
  );
  ctx.fillText(
    genreDisplay,
    originX + faceW - padX,
    footerRuleY + 1 * scale + 10 * scale + footerLineH / 2
  );
  ctx.globalAlpha = 1;

  // Middle purchase details block (exact match to flex items-baseline + space-y-[16px] + pb-[10px])
  const middleH = footerRuleY - middleTop;
  const row1H = 20 * scale + 10 * scale + 1 * scale; // 31
  const row2H = 20 * scale + 10 * scale + 1 * scale; // 31
  const row3H = 25 * scale;
  const blockH = row1H + 16 * scale + row2H + 16 * scale + row3H; // 119
  let rowY = middleTop + Math.max(8 * scale, (middleH - blockH) / 2);

  const drawFieldRow = (
    label: string,
    value: string,
    valueSize: number,
    valueLineH: number,
    isBold: boolean,
    withBottomDivider: boolean
  ) => {
    const lineCenterY = rowY + (valueLineH * scale) / 2;
    ctx.fillStyle = stock.inkHex;
    ctx.globalAlpha = 0.6;
    ctx.font = `500 ${11.5 * scale}px ${backFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, originX + padX, lineCenterY);
    const labelW = ctx.measureText(label).width;

    ctx.globalAlpha = 1;
    ctx.font = `${isBold ? 700 : 600} ${valueSize * scale}px ${backFont}`;
    if (isBold) setCtxLetterSpacing(ctx, valueSize * -0.01 * scale);
    ctx.textAlign = "right";
    const maxValW = Math.max(0, contentW - labelW - 16 * scale);
    const valClipped = truncateTextWithEllipsis(ctx, value, maxValW);
    ctx.fillText(valClipped, originX + faceW - padX, lineCenterY);
    if (isBold) setCtxLetterSpacing(ctx, 0);

    if (withBottomDivider) {
      const divY = rowY + valueLineH * scale + 10 * scale;
      ctx.save();
      ctx.strokeStyle = stock.subtleRuleHex;
      ctx.lineWidth = 1 * scale;
      ctx.setLineDash([3 * scale, 2.5 * scale]);
      ctx.beginPath();
      ctx.moveTo(originX + padX, divY);
      ctx.lineTo(originX + faceW - padX, divY);
      ctx.stroke();
      ctx.restore();
      rowY = divY + 1 * scale + 16 * scale;
    }
  };

  drawFieldRow("购买渠道", (card.purchaseChannel ?? "").trim() || "—", 16, 20, false, true);
  drawFieldRow("购买时间", formatPurchaseDateDisplay(card.purchaseDate), 16, 20, false, true);
  drawFieldRow("购入金额", formatPurchasePriceDisplay(card.purchasePrice), 23, 25, true, false);

  ctx.restore();
}

function renderFrontBodyFace(
  ctx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  card: VinylCardData,
  coverImg: HTMLImageElement | null,
  barColor: string,
  originX: number,
  originY: number,
  faceW: number,
  faceH: number,
  scale: number
) {
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const padX = 18 * scale;
  const contentW = faceW - padX * 2;
  const barH = 15 * scale;

  const hasOriginalMeta = Boolean(
    card.originalLabel.trim() ||
      card.originalYear.trim() ||
      (card.originalRegion ?? "").trim()
  );
  const hasReissueMeta = Boolean(
    card.reissueLabel.trim() || card.reissueYear.trim() || card.reissueRegion.trim()
  );
  const hasRightColumn = hasOriginalMeta || hasReissueMeta || Boolean(card.catalogNumber.trim());

  const originalLine = [
    card.originalLabel.trim(),
    card.originalYear.trim(),
    (card.originalRegion ?? "").trim(),
  ]
    .filter(Boolean)
    .join(" / ");
  const reissueLine = [
    card.reissueLabel.trim(),
    card.reissueYear.trim(),
    card.reissueRegion.trim(),
  ]
    .filter(Boolean)
    .join(" / ");

  const awards = card.awardsAndReviews.filter((a) => a.trim().length > 0);
  const tracks = (card.tracklist ?? []).filter((t) => t.trim().length > 0);
  const characteristics = card.musicalCharacteristics.filter((p) => p.trim().length > 0);
  const resolvedCredit = resolveCoverArtCreditDisplay(card);
  const hasCoverNote = Boolean(resolvedCredit || card.coverArtNote.trim());

  const genreFont = resolveModuleFontFamily(card, "genre");
  const titleFont = resolveModuleFontFamily(card, "title");
  const personnelFont = resolveModuleFontFamily(card, "personnel");
  const editionMetaFont = resolveModuleFontFamily(card, "editionMeta");
  const taglineFont = resolveModuleFontFamily(card, "tagline");
  const editionInfoFont = resolveModuleFontFamily(card, "editionInfo");
  const awardsFont = resolveModuleFontFamily(card, "awards");
  const tracksFont = resolveModuleFontFamily(card, "tracks");
  const characteristicsFont = resolveModuleFontFamily(card, "characteristics");
  const coverCreditFont = resolveModuleFontFamily(card, "coverCredit");

  let y = originY;

  const barY = y;
  y += barH + 5 * scale;

  const genreSize = 20 * scale;
  const genreLineH = 23 * scale;
  const genreY = y;
  mCtx.font = `700 ${genreSize}px ${genreFont}`;
  setCtxLetterSpacing(mCtx, genreSize * -0.015);
  const genreLines = wrapMixedText(mCtx, card.genre.trim() || "Genre / Style", contentW);
  setCtxLetterSpacing(mCtx, 0);
  y += genreLines.length * genreLineH + 10 * scale;

  const coverSize = contentW;
  const coverY = y;
  y += coverSize + 8 * scale;

  const titleSize = 20 * scale;
  const titleLineH = 23 * scale;
  mCtx.font = `700 ${titleSize}px ${titleFont}`;
  setCtxLetterSpacing(mCtx, titleSize * -0.02);
  const titleLines = wrapMixedText(mCtx, card.title.trim() || "Untitled Album", contentW);
  setCtxLetterSpacing(mCtx, 0);
  const titleY = y;
  y += titleLines.length * titleLineH + 4 * scale;
  const titleRuleY = y;
  y += 1.5 * scale;

  const leftColW = hasRightColumn ? contentW * 0.56 - 12 * scale : contentW;
  const dividerOffsetX = contentW * 0.56;
  const rightColW = hasRightColumn ? contentW - dividerOffsetX - 1 * scale - 12 * scale : 0;

  mCtx.font = `500 ${10 * scale}px ${personnelFont}`;
  const personnelLines = wrapMixedText(mCtx, card.personnel.trim() || "—", leftColW);
  const personnelLineH = 14 * scale;
  const leftH = personnelLines.length * personnelLineH;

  mCtx.font = `500 ${9.5 * scale}px ${editionMetaFont}`;
  const badgeGap = 4 * scale;
  const badgeRadius = 6 * scale;
  const badgeIndent = badgeRadius * 2 + badgeGap;

  const originalLines = hasOriginalMeta
    ? wrapMixedText(mCtx, originalLine, rightColW - badgeIndent)
    : [];
  const reissueLines = hasReissueMeta
    ? wrapMixedText(mCtx, reissueLine, rightColW - badgeIndent)
    : [];
  const catalogLines = card.catalogNumber.trim()
    ? (() => {
        setCtxLetterSpacing(mCtx, 9.5 * 0.01 * scale);
        const lines = wrapMixedText(mCtx, card.catalogNumber.trim(), rightColW);
        setCtxLetterSpacing(mCtx, 0);
        return lines;
      })()
    : [];

  const rightLineH = 13 * scale;
  let rightH = 0;
  if (originalLines.length > 0) {
    rightH += originalLines.length * rightLineH;
  }
  if (reissueLines.length > 0) {
    rightH += reissueLines.length * rightLineH + (originalLines.length > 0 ? 2 * scale : 0);
  }
  if (catalogLines.length > 0) {
    rightH +=
      catalogLines.length * rightLineH +
      (originalLines.length > 0 || reissueLines.length > 0 ? 2 * scale : 0);
  }

  const metaPadY = 4 * scale;
  const metaContentH = Math.max(leftH, rightH);
  const metaStartY = y + metaPadY;
  y += metaPadY * 2 + metaContentH;
  const metaBottomRuleY = y;
  y += 1.5 * scale;

  mCtx.font = `700 ${10.5 * scale}px ${taglineFont}`;
  const taglineLines = card.tagline.trim()
    ? wrapMixedText(mCtx, card.tagline.trim(), contentW)
    : [];
  const taglineLineH = 14 * scale;
  const taglineY = y;
  if (taglineLines.length > 0) {
    y += 4.5 * scale + taglineLines.length * taglineLineH + 4.5 * scale + 1 * scale;
  }

  const subheadingLineH = 12 * scale;
  const subheadingGap = 4 * scale;
  const subheadingTotalH = subheadingLineH + subheadingGap; // 16px, matches leading-[12px] + mb-[4px]

  mCtx.font = `400 ${8.2 * scale}px ${editionInfoFont}`;
  const editionLines = card.editionInfo.trim()
    ? wrapMixedText(mCtx, card.editionInfo.trim(), contentW)
    : [];
  const bodyLineH = 11.5 * scale;
  const editionY = y;
  if (editionLines.length > 0) {
    y += 4 * scale + subheadingTotalH + editionLines.length * bodyLineH + 4 * scale + 1 * scale;
  }

  mCtx.font = `400 ${8.2 * scale}px ${awardsFont}`;
  const awardWrapped = awards.map((item) => {
    const clean = item.trim().replace(/^[·•\-]\s*/, "");
    return wrapMixedText(mCtx, clean, contentW - 9 * scale);
  });
  const awardsY = y;
  const awardLineH = 11.5 * scale;
  if (awardWrapped.length > 0) {
    const totalAwardLines = awardWrapped.reduce((acc, l) => acc + l.length, 0);
    y +=
      4 * scale +
      subheadingTotalH +
      totalAwardLines * awardLineH +
      Math.max(0, awardWrapped.length - 1) * 3 * scale +
      4 * scale +
      1 * scale;
  }

  const isTwoColTracks = tracks.length >= 6;
  const trackColW = isTwoColTracks ? (contentW - 12 * scale) / 2 : contentW;
  mCtx.font = `400 ${8 * scale}px ${tracksFont}`;
  const trackWrapped = tracks.map((t) => wrapMixedText(mCtx, t, trackColW));
  const trackLineH = 11 * scale;
  const tracksY = y;
  if (trackWrapped.length > 0) {
    let tracksBodyH = 0;
    if (isTwoColTracks) {
      for (let i = 0; i < trackWrapped.length; i += 2) {
        const leftL = trackWrapped[i]?.length ?? 0;
        const rightL = trackWrapped[i + 1]?.length ?? 0;
        tracksBodyH += Math.max(leftL, rightL) * trackLineH;
        if (i + 2 < trackWrapped.length) tracksBodyH += 1 * scale;
      }
    } else {
      trackWrapped.forEach((lines, idx) => {
        tracksBodyH += lines.length * trackLineH;
        if (idx < trackWrapped.length - 1) tracksBodyH += 1 * scale;
      });
    }
    y += 4 * scale + subheadingTotalH + tracksBodyH + 4 * scale;
    if (characteristics.length > 0 || hasCoverNote) y += 1 * scale;
  }

  mCtx.font = `400 ${8.2 * scale}px ${characteristicsFont}`;
  const charWrapped = characteristics.map((p) => {
    const clean = p.trim().replace(/^[·•\-]\s*/, "");
    return wrapMixedText(mCtx, clean, contentW - 9 * scale);
  });
  const charLineH = 11.5 * scale;
  const charY = y;
  if (charWrapped.length > 0) {
    const totalCharLines = charWrapped.reduce((acc, l) => acc + l.length, 0);
    y +=
      4 * scale +
      subheadingTotalH +
      totalCharLines * charLineH +
      Math.max(0, charWrapped.length - 1) * 3 * scale +
      4 * scale;
    if (hasCoverNote) y += 1 * scale;
  }

  mCtx.font = `500 ${8 * scale}px ${coverCreditFont}`;
  const creditStr = resolvedCredit
    ? resolvedCredit.startsWith("*")
      ? resolvedCredit
      : `*${resolvedCredit}`
    : "";
  const creditLines = creditStr ? wrapMixedText(mCtx, creditStr, contentW) : [];
  mCtx.font = `400 ${8 * scale}px ${coverCreditFont}`;
  const noteLines = card.coverArtNote.trim()
    ? wrapMixedText(mCtx, card.coverArtNote.trim(), contentW)
    : [];
  const noteLineH = 11 * scale;
  const coverNoteY = y;
  const maxContentBottom = originY + faceH - 14 * scale;

  // Draw color bar
  ctx.fillStyle = barColor;
  ctx.fillRect(originX + padX, barY, contentW, barH);

  // Genre Header
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${genreSize}px ${genreFont}`;
  setCtxLetterSpacing(ctx, genreSize * -0.015);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  genreLines.forEach((line, i) => {
    ctx.fillText(line, originX + faceW - padX, genreY + i * genreLineH + genreLineH / 2);
  });
  setCtxLetterSpacing(ctx, 0);

  // Stepless dual-layer cover shadow matching CSS boxShadow
  const shadowSpec = getCoverShadowSpec(card.coverShadow);
  if (shadowSpec.strength > 0) {
    ctx.save();
    ctx.shadowColor = `rgba(20, 18, 15, ${shadowSpec.alpha1})`;
    ctx.shadowBlur = shadowSpec.blur1 * scale;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = stock.bgHex;
    ctx.fillRect(originX + padX, coverY, coverSize, coverSize);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = `rgba(20, 18, 15, ${shadowSpec.alpha2})`;
    ctx.shadowBlur = shadowSpec.blur2 * scale;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = shadowSpec.offsetY2 * scale;
    ctx.fillStyle = stock.bgHex;
    ctx.fillRect(originX + padX, coverY, coverSize, coverSize);
    ctx.restore();
  }

  if (coverImg) {
    const iw = coverImg.naturalWidth || coverImg.width;
    const ih = coverImg.naturalHeight || coverImg.height;
    const minSide = Math.min(iw, ih);
    const sx = (iw - minSide) / 2;
    const sy = (ih - minSide) / 2;
    ctx.drawImage(coverImg, sx, sy, minSide, minSide, originX + padX, coverY, coverSize, coverSize);
  } else {
    ctx.fillStyle = "#E4DFD4";
    ctx.fillRect(originX + padX, coverY, coverSize, coverSize);
    ctx.fillStyle = "#5A554C";
    ctx.font = `600 ${12 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      card.originalLabel || "ARCHIVAL SLEEVE",
      originX + padX + coverSize / 2,
      coverY + coverSize / 2
    );
  }

  // Album Title
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${titleSize}px ${titleFont}`;
  setCtxLetterSpacing(ctx, titleSize * -0.02);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  titleLines.forEach((line, i) => {
    ctx.fillText(line, originX + padX, titleY + i * titleLineH + titleLineH / 2);
  });
  setCtxLetterSpacing(ctx, 0);
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, titleRuleY, contentW, 1.5 * scale);

  // Personnel + Metadata
  ctx.fillStyle = stock.inkHex;
  ctx.font = `500 ${10 * scale}px ${personnelFont}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const leftOffsetY = metaStartY + (metaContentH - leftH) / 2;
  personnelLines.forEach((line, i) => {
    ctx.fillText(line, originX + padX, leftOffsetY + i * personnelLineH + personnelLineH / 2);
  });

  if (hasRightColumn) {
    const dividerX = originX + padX + dividerOffsetX;
    ctx.fillStyle = stock.ruleHex;
    ctx.fillRect(dividerX, metaStartY + 1 * scale, 1 * scale, Math.max(0, metaContentH - 2 * scale));

    let rY = metaStartY + (metaContentH - rightH) / 2;
    ctx.font = `500 ${9.5 * scale}px ${editionMetaFont}`;
    ctx.textAlign = "right";

    if (originalLines.length > 0) {
      const origMaxW = Math.max(...originalLines.map((l) => ctx.measureText(l).width));
      const origGroupCenterY = rY + (originalLines.length * rightLineH) / 2;
      originalLines.forEach((line) => {
        const lineCenterY = rY + rightLineH / 2;
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, lineCenterY);
        rY += rightLineH;
      });
      drawBadgeChar(
        ctx,
        "首",
        originX + faceW - padX - origMaxW - badgeGap - badgeRadius,
        origGroupCenterY,
        badgeRadius,
        stock.inkHex,
        stock.bgHex,
        scale
      );
      rY += 2 * scale;
    }

    if (reissueLines.length > 0) {
      const reisMaxW = Math.max(...reissueLines.map((l) => ctx.measureText(l).width));
      const reisGroupCenterY = rY + (reissueLines.length * rightLineH) / 2;
      reissueLines.forEach((line) => {
        const lineCenterY = rY + rightLineH / 2;
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, lineCenterY);
        rY += rightLineH;
      });
      drawBadgeChar(
        ctx,
        "再",
        originX + faceW - padX - reisMaxW - badgeGap - badgeRadius,
        reisGroupCenterY,
        badgeRadius,
        stock.inkHex,
        stock.bgHex,
        scale
      );
      rY += 2 * scale;
    }

    if (catalogLines.length > 0) {
      setCtxLetterSpacing(ctx, 9.5 * 0.01 * scale);
      catalogLines.forEach((line) => {
        const lineCenterY = rY + rightLineH / 2;
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, lineCenterY);
        rY += rightLineH;
      });
      setCtxLetterSpacing(ctx, 0);
    }
  }

  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, metaBottomRuleY, contentW, 1.5 * scale);

  // Clipped body
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    originX + padX,
    metaBottomRuleY + 1.5 * scale,
    contentW,
    Math.max(0, maxContentBottom - (metaBottomRuleY + 1.5 * scale))
  );
  ctx.clip();

  if (taglineLines.length > 0) {
    let tY = taglineY + 4.5 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${10.5 * scale}px ${taglineFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    taglineLines.forEach((line, i) => {
      ctx.fillText(line, originX + padX, tY + i * taglineLineH + taglineLineH / 2);
    });
    tY += taglineLines.length * taglineLineH + 4.5 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, tY, contentW, 1 * scale);
  }

  if (editionLines.length > 0) {
    let eY = editionY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${editionInfoFont}`;
    setCtxLetterSpacing(ctx, 9 * 0.02 * scale);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("版本信息", originX + padX, eY + subheadingLineH / 2);
    setCtxLetterSpacing(ctx, 0);
    eY += subheadingTotalH;

    ctx.font = `400 ${8.2 * scale}px ${editionInfoFont}`;
    editionLines.forEach((line, i) => {
      ctx.fillText(line, originX + padX, eY + i * bodyLineH + bodyLineH / 2);
    });
    eY += editionLines.length * bodyLineH + 4 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, eY, contentW, 1 * scale);
  }

  if (awardWrapped.length > 0) {
    let aY = awardsY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${awardsFont}`;
    setCtxLetterSpacing(ctx, 9 * 0.02 * scale);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("奖项/评价", originX + padX, aY + subheadingLineH / 2);
    setCtxLetterSpacing(ctx, 0);
    aY += subheadingTotalH;

    awardWrapped.forEach((lines, idx) => {
      ctx.font = `700 ${8.2 * scale}px ${awardsFont}`;
      ctx.fillText("·", originX + padX, aY + awardLineH / 2);
      ctx.font = `400 ${8.2 * scale}px ${awardsFont}`;
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, originX + padX + 9 * scale, aY + lIdx * awardLineH + awardLineH / 2);
      });
      aY += lines.length * awardLineH;
      if (idx < awardWrapped.length - 1) aY += 3 * scale;
    });
    aY += 4 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, aY, contentW, 1 * scale);
  }

  if (trackWrapped.length > 0) {
    let trY = tracksY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${tracksFont}`;
    setCtxLetterSpacing(ctx, 9 * 0.02 * scale);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("曲目列表", originX + padX, trY + subheadingLineH / 2);
    setCtxLetterSpacing(ctx, 0);
    trY += subheadingTotalH;

    ctx.font = `400 ${8 * scale}px ${tracksFont}`;
    if (isTwoColTracks) {
      const col2X = originX + padX + trackColW + 12 * scale;
      for (let i = 0; i < trackWrapped.length; i += 2) {
        const leftLines = trackWrapped[i] ?? [];
        const rightLines = trackWrapped[i + 1] ?? [];
        leftLines.forEach((line, lIdx) => {
          ctx.fillText(line, originX + padX, trY + lIdx * trackLineH + trackLineH / 2);
        });
        rightLines.forEach((line, lIdx) => {
          ctx.fillText(line, col2X, trY + lIdx * trackLineH + trackLineH / 2);
        });
        trY += Math.max(leftLines.length, rightLines.length) * trackLineH;
        if (i + 2 < trackWrapped.length) trY += 1 * scale;
      }
    } else {
      trackWrapped.forEach((lines, idx) => {
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, originX + padX, trY + lIdx * trackLineH + trackLineH / 2);
        });
        trY += lines.length * trackLineH;
        if (idx < trackWrapped.length - 1) trY += 1 * scale;
      });
    }
    trY += 4 * scale;
    if (characteristics.length > 0 || hasCoverNote) {
      ctx.fillStyle = stock.subtleRuleHex;
      ctx.fillRect(originX + padX, trY, contentW, 1 * scale);
    }
  }

  if (charWrapped.length > 0) {
    let cY = charY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${characteristicsFont}`;
    setCtxLetterSpacing(ctx, 9 * 0.02 * scale);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("音乐特性", originX + padX, cY + subheadingLineH / 2);
    setCtxLetterSpacing(ctx, 0);
    cY += subheadingTotalH;

    charWrapped.forEach((lines, pIdx) => {
      ctx.font = `700 ${8.2 * scale}px ${characteristicsFont}`;
      ctx.fillText("·", originX + padX, cY + charLineH / 2);
      ctx.font = `400 ${8.2 * scale}px ${characteristicsFont}`;
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, originX + padX + 9 * scale, cY + lIdx * charLineH + charLineH / 2);
      });
      cY += lines.length * charLineH;
      if (pIdx < charWrapped.length - 1) cY += 3 * scale;
    });
    cY += 4 * scale;
    if (hasCoverNote) {
      ctx.fillStyle = stock.subtleRuleHex;
      ctx.fillRect(originX + padX, cY, contentW, 1 * scale);
    }
  }

  if (hasCoverNote) {
    let nY = coverNoteY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.globalAlpha = 0.9;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    if (creditLines.length > 0) {
      ctx.font = `500 ${8 * scale}px ${coverCreditFont}`;
      creditLines.forEach((line, i) => {
        ctx.fillText(line, originX + padX, nY + i * noteLineH + noteLineH / 2);
      });
      nY += creditLines.length * noteLineH + 4 * scale;
    }

    if (noteLines.length > 0) {
      ctx.font = `400 ${8 * scale}px ${coverCreditFont}`;
      noteLines.forEach((line, i) => {
        ctx.fillText(line, originX + padX, nY + i * noteLineH + noteLineH / 2);
      });
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function renderCdBackSquareFace(
  ctx: CanvasRenderingContext2D,
  card: VinylCardData,
  barColor: string,
  originX: number,
  originY: number,
  faceW: number,
  faceH: number,
  scale: number,
  rotated180: boolean
) {
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const padX = 12 * scale;
  const contentW = faceW - padX * 2;

  ctx.save();
  if (rotated180) {
    ctx.translate(originX + faceW / 2, originY + faceH / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-(originX + faceW / 2), -(originY + faceH / 2));
  }

  const barH = 10 * scale;
  ctx.fillStyle = barColor;
  ctx.fillRect(originX + padX, originY, contentW, barH);

  const bodyTop = originY + barH + 10 * scale;
  const bodyBottom = originY + faceH - 11 * scale;

  const backFont = resolveModuleFontFamily(card, "backPurchase");
  const backCustomFont = Boolean(
    card.moduleFonts?.backPurchase && card.moduleFonts.backPurchase !== "default"
  );

  const headerLineH = 11 * scale;
  ctx.fillStyle = stock.inkHex;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 ${8 * scale}px ${backFont}`;
  setCtxLetterSpacing(ctx, 8 * 0.08 * scale);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("购入记录", originX + padX, bodyTop + headerLineH / 2);
  ctx.textAlign = "right";
  ctx.fillText("PURCHASE LOG", originX + faceW - padX, bodyTop + headerLineH / 2);
  setCtxLetterSpacing(ctx, 0);
  ctx.globalAlpha = 1;

  const titleY = bodyTop + headerLineH + 6 * scale;
  const titleLineH = 14.5 * scale;
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${12 * scale}px ${backFont}`;
  setCtxLetterSpacing(ctx, 12 * -0.015 * scale);
  ctx.textAlign = "left";
  const titleDisplay = truncateTextWithEllipsis(
    ctx,
    card.title.trim() || "Untitled Album",
    contentW
  );
  ctx.fillText(titleDisplay, originX + padX, titleY + titleLineH / 2);
  setCtxLetterSpacing(ctx, 0);

  const subY = titleY + titleLineH + 2 * scale;
  const subLineH = 11 * scale;
  ctx.globalAlpha = 0.7;
  ctx.textBaseline = "middle";

  const catalogText = card.catalogNumber.trim();
  let catalogW = 0;
  if (catalogText) {
    ctx.font = `500 ${8 * scale}px ${backCustomFont ? backFont : MONO_FONT_FAMILY}`;
    catalogW = ctx.measureText(catalogText).width;
    ctx.textAlign = "right";
    ctx.fillText(catalogText, originX + faceW - padX, subY + subLineH / 2);
  }

  const backArtistText = formatBackArtistDisplay(card.personnel);
  const backYearText = card.originalYear.trim();
  const backLeftLabel = backArtistText || (backYearText ? "" : "Archival Sleeve");
  const yearSuffix = backYearText ? (backLeftLabel ? ` · ${backYearText}` : backYearText) : "";

  ctx.font = `500 ${8.5 * scale}px ${backFont}`;
  const availLeftW = contentW - (catalogW > 0 ? catalogW + 6 * scale : 0);
  const yearW = yearSuffix ? ctx.measureText(yearSuffix).width : 0;
  const artistMaxW = Math.max(0, availLeftW - yearW);
  const artistClipped = backLeftLabel
    ? truncateTextWithEllipsis(ctx, backLeftLabel, artistMaxW)
    : "";

  ctx.textAlign = "left";
  let curLeftX = originX + padX;
  if (artistClipped) {
    ctx.fillText(artistClipped, curLeftX, subY + subLineH / 2);
    curLeftX += ctx.measureText(artistClipped).width;
  }
  if (yearSuffix) {
    ctx.fillText(yearSuffix, curLeftX, subY + subLineH / 2);
  }
  ctx.globalAlpha = 1;

  const topRuleY = subY + subLineH + 6 * scale;
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, topRuleY, contentW, 1.5 * scale);
  const middleTop = topRuleY + 1.5 * scale;

  const footerLineH = 10 * scale;
  const footerRuleY = bodyBottom - footerLineH - 6 * scale - 1 * scale;
  ctx.fillStyle = stock.subtleRuleHex;
  ctx.fillRect(originX + padX, footerRuleY, contentW, 1 * scale);

  ctx.fillStyle = stock.inkHex;
  ctx.globalAlpha = 0.5;
  ctx.font = `400 ${7.5 * scale}px ${backFont}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const genreDisplay = truncateTextWithEllipsis(
    ctx,
    card.genre.trim() || "CD Archive",
    contentW
  );
  ctx.fillText(
    genreDisplay,
    originX + faceW - padX,
    footerRuleY + 1 * scale + 6 * scale + footerLineH / 2
  );
  ctx.globalAlpha = 1;

  const middleH = footerRuleY - middleTop;
  const row1H = 14 * scale + 6 * scale + 1 * scale;
  const row2H = 14 * scale + 6 * scale + 1 * scale;
  const row3H = 18 * scale;
  const blockH = row1H + 8 * scale + row2H + 8 * scale + row3H;
  let rowY = middleTop + Math.max(4 * scale, (middleH - blockH) / 2);

  const drawFieldRow = (
    label: string,
    value: string,
    valueSize: number,
    valueLineH: number,
    isBold: boolean,
    withBottomDivider: boolean
  ) => {
    const lineCenterY = rowY + (valueLineH * scale) / 2;
    ctx.fillStyle = stock.inkHex;
    ctx.globalAlpha = 0.6;
    ctx.font = `500 ${8.5 * scale}px ${backFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, originX + padX, lineCenterY);
    const labelW = ctx.measureText(label).width;

    ctx.globalAlpha = 1;
    ctx.font = `${isBold ? 700 : 600} ${valueSize * scale}px ${backFont}`;
    if (isBold) setCtxLetterSpacing(ctx, valueSize * -0.01 * scale);
    ctx.textAlign = "right";
    const maxValW = Math.max(0, contentW - labelW - 8 * scale);
    const valClipped = truncateTextWithEllipsis(ctx, value, maxValW);
    ctx.fillText(valClipped, originX + faceW - padX, lineCenterY);
    if (isBold) setCtxLetterSpacing(ctx, 0);

    if (withBottomDivider) {
      const divY = rowY + valueLineH * scale + 6 * scale;
      ctx.save();
      ctx.strokeStyle = stock.subtleRuleHex;
      ctx.lineWidth = 1 * scale;
      ctx.setLineDash([2.5 * scale, 2 * scale]);
      ctx.beginPath();
      ctx.moveTo(originX + padX, divY);
      ctx.lineTo(originX + faceW - padX, divY);
      ctx.stroke();
      ctx.restore();
      rowY = divY + 1 * scale + 8 * scale;
    }
  };

  drawFieldRow("购买渠道", (card.purchaseChannel ?? "").trim() || "—", 11.5, 14, false, true);
  drawFieldRow("购买时间", formatPurchaseDateDisplay(card.purchaseDate), 11.5, 14, false, true);
  drawFieldRow("购入金额", formatPurchasePriceDisplay(card.purchasePrice), 16, 18, true, false);

  ctx.restore();
}

function renderCdSpineFace(
  ctx: CanvasRenderingContext2D,
  card: VinylCardData,
  barColor: string,
  originX: number,
  originY: number,
  faceW: number,
  faceH: number,
  spineMm: number,
  scale: number,
  rotated180: boolean
) {
  if (faceH <= 0) return;
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const padX = 12 * scale;
  const contentW = faceW - padX * 2;

  ctx.save();
  if (rotated180) {
    ctx.translate(originX + faceW / 2, originY + faceH / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-(originX + faceW / 2), -(originY + faceH / 2));
  }

  // Subtle dashed crease rules at top & bottom of spine
  ctx.save();
  ctx.strokeStyle = stock.subtleRuleHex;
  ctx.lineWidth = 1 * scale;
  ctx.setLineDash([2.5 * scale, 2 * scale]);
  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(originX + faceW, originY);
  ctx.moveTo(originX, originY + faceH);
  ctx.lineTo(originX + faceW, originY + faceH);
  ctx.stroke();
  ctx.restore();

  // Accent bars on left/right edges
  const pillW = 3 * scale;
  const pillH = faceH * 0.55;
  const pillY = originY + (faceH - pillH) / 2;
  ctx.fillStyle = barColor;
  ctx.fillRect(originX + padX, pillY, pillW, pillH);
  ctx.fillRect(originX + faceW - padX - pillW, pillY, pillW, pillH);

  const textMaxW = Math.max(20, contentW - pillW * 2 - 16 * scale);
  const centerX = originX + faceW / 2;
  const centerY = originY + faceH / 2;
  const cat = card.catalogNumber.trim();
  const artist = formatBackArtistDisplay(card.personnel);
  const subParts = [artist, cat].filter(Boolean).join(" · ");
  const titleStr = card.title.trim() || "CD Album";

  ctx.fillStyle = stock.inkHex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (spineMm < 8) {
    ctx.font = `700 ${8 * scale}px ${FONT_FAMILY}`;
    const single = truncateTextWithEllipsis(
      ctx,
      titleStr + (subParts ? ` · ${subParts}` : ""),
      textMaxW
    );
    ctx.fillText(single, centerX, centerY);
  } else {
    ctx.font = `700 ${9 * scale}px ${FONT_FAMILY}`;
    const line1 = truncateTextWithEllipsis(ctx, titleStr, textMaxW);
    if (subParts) {
      ctx.fillText(line1, centerX, centerY - 6 * scale);
      ctx.globalAlpha = 0.65;
      ctx.font = `500 ${7.5 * scale}px ${FONT_FAMILY}`;
      const line2 = truncateTextWithEllipsis(ctx, subParts, textMaxW);
      ctx.fillText(line2, centerX, centerY + 6 * scale);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillText(line1, centerX, centerY);
    }
  }

  ctx.restore();
}

function renderCdFrontBodyFace(
  ctx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  card: VinylCardData,
  coverImg: HTMLImageElement | null,
  barColor: string,
  originX: number,
  originY: number,
  faceW: number,
  faceH: number,
  scale: number
) {
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const padX = 12 * scale;
  const contentW = faceW - padX * 2;
  const barH = 10 * scale;

  const hasOriginalMeta = Boolean(
    card.originalLabel.trim() ||
      card.originalYear.trim() ||
      (card.originalRegion ?? "").trim()
  );
  const hasReissueMeta = Boolean(
    card.reissueLabel.trim() || card.reissueYear.trim() || card.reissueRegion.trim()
  );
  const hasRightColumn = hasOriginalMeta || hasReissueMeta || Boolean(card.catalogNumber.trim());

  const originalLine = [
    card.originalLabel.trim(),
    card.originalYear.trim(),
    (card.originalRegion ?? "").trim(),
  ]
    .filter(Boolean)
    .join(" / ");
  const reissueLine = [
    card.reissueLabel.trim(),
    card.reissueYear.trim(),
    card.reissueRegion.trim(),
  ]
    .filter(Boolean)
    .join(" / ");

  const awards = card.awardsAndReviews.filter((a) => a.trim().length > 0);
  const tracks = (card.tracklist ?? []).filter((t) => t.trim().length > 0);

  const genreFont = resolveModuleFontFamily(card, "genre");
  const titleFont = resolveModuleFontFamily(card, "title");
  const personnelFont = resolveModuleFontFamily(card, "personnel");
  const editionMetaFont = resolveModuleFontFamily(card, "editionMeta");
  const taglineFont = resolveModuleFontFamily(card, "tagline");
  const editionInfoFont = resolveModuleFontFamily(card, "editionInfo");
  const awardsFont = resolveModuleFontFamily(card, "awards");
  const tracksFont = resolveModuleFontFamily(card, "tracks");

  let y = originY;
  const barY = y;
  y += barH + 4 * scale;

  const genreSize = 13.5 * scale;
  const genreLineH = 16 * scale;
  const genreY = y;
  mCtx.font = `700 ${genreSize}px ${genreFont}`;
  setCtxLetterSpacing(mCtx, genreSize * -0.015);
  const genreLines = wrapMixedText(mCtx, card.genre.trim() || "Genre / Style", contentW);
  setCtxLetterSpacing(mCtx, 0);
  y += genreLines.length * genreLineH + 6 * scale;

  const coverSize = contentW;
  const coverY = y;
  y += coverSize + 6 * scale;

  const titleSize = 15 * scale;
  const titleLineH = 17.5 * scale;
  mCtx.font = `700 ${titleSize}px ${titleFont}`;
  setCtxLetterSpacing(mCtx, titleSize * -0.02);
  const titleLines = wrapMixedText(mCtx, card.title.trim() || "Untitled Album", contentW);
  setCtxLetterSpacing(mCtx, 0);
  const titleY = y;
  y += titleLines.length * titleLineH + 3 * scale;
  const titleRuleY = y;
  y += 1.5 * scale;

  const leftColW = hasRightColumn ? contentW * 0.54 - 8 * scale : contentW;
  const dividerOffsetX = contentW * 0.54;
  const rightColW = hasRightColumn ? contentW - dividerOffsetX - 1 * scale - 8 * scale : 0;

  mCtx.font = `500 ${8.5 * scale}px ${personnelFont}`;
  const personnelLines = wrapMixedText(mCtx, card.personnel.trim() || "—", leftColW);
  const personnelLineH = 11.5 * scale;
  const leftH = personnelLines.length * personnelLineH;

  mCtx.font = `500 ${8 * scale}px ${editionMetaFont}`;
  const badgeGap = 3 * scale;
  const badgeRadius = 5 * scale;
  const badgeIndent = badgeRadius * 2 + badgeGap;

  const originalLines = hasOriginalMeta
    ? wrapMixedText(mCtx, originalLine, rightColW - badgeIndent)
    : [];
  const reissueLines = hasReissueMeta
    ? wrapMixedText(mCtx, reissueLine, rightColW - badgeIndent)
    : [];
  const catalogLines = card.catalogNumber.trim()
    ? wrapMixedText(mCtx, card.catalogNumber.trim(), rightColW)
    : [];

  const rightLineH = 10.5 * scale;
  let rightH = 0;
  if (originalLines.length > 0) rightH += originalLines.length * rightLineH;
  if (reissueLines.length > 0) {
    rightH += reissueLines.length * rightLineH + (originalLines.length > 0 ? 1.5 * scale : 0);
  }
  if (catalogLines.length > 0) {
    rightH +=
      catalogLines.length * rightLineH +
      (originalLines.length > 0 || reissueLines.length > 0 ? 1.5 * scale : 0);
  }

  const metaPadY = 3 * scale;
  const metaContentH = Math.max(leftH, rightH);
  const metaStartY = y + metaPadY;
  y += metaPadY * 2 + metaContentH;
  const metaBottomRuleY = y;
  y += 1.5 * scale;

  mCtx.font = `700 ${8.5 * scale}px ${taglineFont}`;
  const taglineLines = card.tagline.trim()
    ? wrapMixedText(mCtx, card.tagline.trim(), contentW)
    : [];
  const taglineLineH = 11.5 * scale;
  const taglineY = y;
  if (taglineLines.length > 0) {
    y += 3 * scale + taglineLines.length * taglineLineH + 3 * scale + 1 * scale;
  }

  const subheadingLineH = 10 * scale;
  const subheadingTotalH = subheadingLineH + 2.5 * scale;

  mCtx.font = `400 ${7.2 * scale}px ${editionInfoFont}`;
  const editionLines = card.editionInfo.trim()
    ? wrapMixedText(mCtx, card.editionInfo.trim(), contentW)
    : [];
  const editionLineH = 10 * scale;
  const editionY = y;
  if (editionLines.length > 0) {
    y += 3 * scale + subheadingTotalH + editionLines.length * editionLineH + 3 * scale;
    if (tracks.length > 0 || awards.length > 0) y += 1 * scale;
  }

  const isTwoColTracks = tracks.length >= 4;
  const trackColW = isTwoColTracks ? (contentW - 8 * scale) / 2 : contentW;
  const trackLineH = 9.5 * scale;
  const tracksY = y;
  if (tracks.length > 0) {
    const rows = isTwoColTracks ? Math.ceil(tracks.length / 2) : tracks.length;
    const tracksBodyH = rows * trackLineH + Math.max(0, rows - 1) * 1 * scale;
    y += 3 * scale + subheadingTotalH + tracksBodyH + 3 * scale;
    if (awards.length > 0) y += 1 * scale;
  }

  mCtx.font = `400 ${7 * scale}px ${awardsFont}`;
  const awardWrapped = awards.map((item) => {
    const clean = item.trim().replace(/^[·•\-]\s*/, "");
    return wrapMixedText(mCtx, clean, contentW - 7 * scale);
  });
  const awardsY = y;
  const awardLineH = 9.5 * scale;

  const maxContentBottom = originY + faceH - 10 * scale;

  // Draw top bar
  ctx.fillStyle = barColor;
  ctx.fillRect(originX + padX, barY, contentW, barH);

  // Genre
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${genreSize}px ${genreFont}`;
  setCtxLetterSpacing(ctx, genreSize * -0.015);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  genreLines.forEach((line, i) => {
    ctx.fillText(line, originX + faceW - padX, genreY + i * genreLineH + genreLineH / 2);
  });
  setCtxLetterSpacing(ctx, 0);

  // Cover shadow + image
  const shadowSpec = getCoverShadowSpec(card.coverShadow);
  if (shadowSpec.strength > 0) {
    ctx.save();
    ctx.shadowColor = `rgba(20, 18, 15, ${shadowSpec.alpha1})`;
    ctx.shadowBlur = shadowSpec.blur1 * scale;
    ctx.fillStyle = stock.bgHex;
    ctx.fillRect(originX + padX, coverY, coverSize, coverSize);
    ctx.restore();
  }

  if (coverImg) {
    const iw = coverImg.naturalWidth || coverImg.width;
    const ih = coverImg.naturalHeight || coverImg.height;
    const minSide = Math.min(iw, ih);
    ctx.drawImage(
      coverImg,
      (iw - minSide) / 2,
      (ih - minSide) / 2,
      minSide,
      minSide,
      originX + padX,
      coverY,
      coverSize,
      coverSize
    );
  } else {
    ctx.fillStyle = "#E4DFD4";
    ctx.fillRect(originX + padX, coverY, coverSize, coverSize);
    ctx.fillStyle = "#5A554C";
    ctx.font = `600 ${10 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      card.originalLabel || "CD ARCHIVAL",
      originX + padX + coverSize / 2,
      coverY + coverSize / 2
    );
  }

  // Title
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${titleSize}px ${titleFont}`;
  setCtxLetterSpacing(ctx, titleSize * -0.02);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  titleLines.forEach((line, i) => {
    ctx.fillText(line, originX + padX, titleY + i * titleLineH + titleLineH / 2);
  });
  setCtxLetterSpacing(ctx, 0);
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, titleRuleY, contentW, 1.5 * scale);

  // Personnel & metadata
  ctx.fillStyle = stock.inkHex;
  ctx.font = `500 ${8.5 * scale}px ${personnelFont}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const leftOffsetY = metaStartY + (metaContentH - leftH) / 2;
  personnelLines.forEach((line, i) => {
    ctx.fillText(line, originX + padX, leftOffsetY + i * personnelLineH + personnelLineH / 2);
  });

  if (hasRightColumn) {
    const dividerX = originX + padX + dividerOffsetX;
    ctx.fillStyle = stock.ruleHex;
    ctx.fillRect(dividerX, metaStartY + 1 * scale, 1 * scale, Math.max(0, metaContentH - 2 * scale));

    let rY = metaStartY + (metaContentH - rightH) / 2;
    ctx.font = `500 ${8 * scale}px ${editionMetaFont}`;
    ctx.textAlign = "right";

    if (originalLines.length > 0) {
      const origMaxW = Math.max(...originalLines.map((l) => ctx.measureText(l).width));
      const origGroupCenterY = rY + (originalLines.length * rightLineH) / 2;
      originalLines.forEach((line) => {
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, rY + rightLineH / 2);
        rY += rightLineH;
      });
      drawBadgeChar(
        ctx,
        "首",
        originX + faceW - padX - origMaxW - badgeGap - badgeRadius,
        origGroupCenterY,
        badgeRadius,
        stock.inkHex,
        stock.bgHex,
        scale * 0.86
      );
      rY += 1.5 * scale;
    }

    if (reissueLines.length > 0) {
      const reisMaxW = Math.max(...reissueLines.map((l) => ctx.measureText(l).width));
      const reisGroupCenterY = rY + (reissueLines.length * rightLineH) / 2;
      reissueLines.forEach((line) => {
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, rY + rightLineH / 2);
        rY += rightLineH;
      });
      drawBadgeChar(
        ctx,
        "再",
        originX + faceW - padX - reisMaxW - badgeGap - badgeRadius,
        reisGroupCenterY,
        badgeRadius,
        stock.inkHex,
        stock.bgHex,
        scale * 0.86
      );
      rY += 1.5 * scale;
    }

    if (catalogLines.length > 0) {
      catalogLines.forEach((line) => {
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, rY + rightLineH / 2);
        rY += rightLineH;
      });
    }
  }

  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, metaBottomRuleY, contentW, 1.5 * scale);

  // Clipped body
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    originX + padX,
    metaBottomRuleY + 1.5 * scale,
    contentW,
    Math.max(0, maxContentBottom - (metaBottomRuleY + 1.5 * scale))
  );
  ctx.clip();

  if (taglineLines.length > 0) {
    let tY = taglineY + 3 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${8.5 * scale}px ${taglineFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    taglineLines.forEach((line, i) => {
      ctx.fillText(line, originX + padX, tY + i * taglineLineH + taglineLineH / 2);
    });
    tY += taglineLines.length * taglineLineH + 3 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, tY, contentW, 1 * scale);
  }

  if (editionLines.length > 0) {
    let eY = editionY + 3 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${7.5 * scale}px ${editionInfoFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("版本信息", originX + padX, eY + subheadingLineH / 2);
    eY += subheadingTotalH;

    ctx.font = `400 ${7.2 * scale}px ${editionInfoFont}`;
    editionLines.forEach((line, i) => {
      ctx.fillText(line, originX + padX, eY + i * editionLineH + editionLineH / 2);
    });
    eY += editionLines.length * editionLineH + 3 * scale;
    if (tracks.length > 0 || awards.length > 0) {
      ctx.fillStyle = stock.subtleRuleHex;
      ctx.fillRect(originX + padX, eY, contentW, 1 * scale);
    }
  }

  if (tracks.length > 0) {
    let trY = tracksY + 3 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${7.5 * scale}px ${tracksFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("曲目列表", originX + padX, trY + subheadingLineH / 2);
    trY += subheadingTotalH;

    ctx.font = `400 ${7 * scale}px ${tracksFont}`;
    if (isTwoColTracks) {
      const col2X = originX + padX + trackColW + 8 * scale;
      for (let i = 0; i < tracks.length; i += 2) {
        const leftText = truncateTextWithEllipsis(ctx, tracks[i], trackColW);
        ctx.fillText(leftText, originX + padX, trY + trackLineH / 2);
        if (tracks[i + 1]) {
          const rightText = truncateTextWithEllipsis(ctx, tracks[i + 1], trackColW);
          ctx.fillText(rightText, col2X, trY + trackLineH / 2);
        }
        trY += trackLineH + 1 * scale;
      }
    } else {
      tracks.forEach((t) => {
        const tClip = truncateTextWithEllipsis(ctx, t, contentW);
        ctx.fillText(tClip, originX + padX, trY + trackLineH / 2);
        trY += trackLineH + 1 * scale;
      });
    }
    trY += 2 * scale;
    if (awards.length > 0) {
      ctx.fillStyle = stock.subtleRuleHex;
      ctx.fillRect(originX + padX, trY, contentW, 1 * scale);
    }
  }

  if (awardWrapped.length > 0) {
    let aY = awardsY + 3 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${7.5 * scale}px ${awardsFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("奖项/评价", originX + padX, aY + subheadingLineH / 2);
    aY += subheadingTotalH;

    awardWrapped.forEach((lines, idx) => {
      ctx.font = `700 ${7 * scale}px ${awardsFont}`;
      ctx.fillText("·", originX + padX, aY + awardLineH / 2);
      ctx.font = `400 ${7 * scale}px ${awardsFont}`;
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, originX + padX + 7 * scale, aY + lIdx * awardLineH + awardLineH / 2);
      });
      aY += lines.length * awardLineH;
      if (idx < awardWrapped.length - 1) aY += 2 * scale;
    });
  }

  ctx.restore();
}

/**
 * Exports an exact A4 (210x297mm) lossless image/png matching the preview sheet,
 * supporting 1 or 2 cards in exact left-to-right order, unified card dimensions/fold line,
 * and global purchase-info toggle (never adds rulers).
 */
export async function exportA4SheetToLosslessPng(
  cards: VinylCardData[],
  options: {
    targetWidthPx?: number;
    orientation?: SheetOrientation;
    includePurchaseInfo?: boolean;
  } = {}
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { targetWidthPx = 3000, orientation = "portrait", includePurchaseInfo } = options;
  const sheetItems = cards.map((c, idx) => ({
    uid: `export-${idx}-${c.id}`,
    card: c,
    includePurchaseInfo: includePurchaseInfo ?? c.showPurchaseFlap !== false,
  }));

  const packResult = packCardsOnSheet(sheetItems, orientation);
  const pxPerMm = targetWidthPx / A4_WIDTH_MM;
  const sheetW = Math.round(packResult.sheetWidthMm * pxPerMm);
  const sheetH = Math.round(packResult.sheetHeightMm * pxPerMm);

  const canvas = document.createElement("canvas");
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to create 2D canvas context");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = 10;
  measureCanvas.height = 10;
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) throw new Error("Canvas 2D context unavailable");

  // Clean A4 paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, sheetW, sheetH);

  const coverImages = await Promise.all(
    packResult.placements.map((p) => loadImage(resolveDisplayCoverUrl(p.card.coverUrl)))
  );

  packResult.placements.forEach((placed, index) => {
    const slotCard: VinylCardData = {
      ...placed.card,
      showPurchaseFlap: placed.includePurchaseInfo,
    };
    const cardW = placed.rawWidthMm * pxPerMm;
    const backH = placed.backHeightMm * pxPerMm;
    const spineH = placed.spineHeightMm * pxPerMm;
    const frontH = placed.frontHeightMm * pxPerMm;
    const totalCardH = placed.rawHeightMm * pxPerMm;
    const scale = cardW / placed.widthPxPreview;

    const stock = PAPER_STOCK_OPTIONS[slotCard.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
    const coverImg = coverImages[index];
    const barColor =
      (slotCard.customBarColor ?? "").trim() || extractDominantColorFromImage(coverImg);

    const slotX = placed.xMm * pxPerMm;
    const slotY = placed.yMm * pxPerMm;

    ctx.save();
    if (placed.rotated) {
      ctx.translate(slotX + placed.widthMm * pxPerMm, slotY);
      ctx.rotate(Math.PI / 2);
    } else {
      ctx.translate(slotX, slotY);
    }

    ctx.fillStyle = stock.bgHex;
    ctx.fillRect(0, 0, cardW, totalCardH);

    if (placed.isCd) {
      if (placed.includePurchaseInfo) {
        renderCdBackSquareFace(ctx, slotCard, barColor, 0, 0, cardW, backH, scale, true);
        if (placed.isTrifold && spineH > 0) {
          renderCdSpineFace(
            ctx,
            slotCard,
            barColor,
            0,
            backH,
            cardW,
            spineH,
            placed.spineHeightMm,
            scale,
            true
          );
        }
        renderCdFrontBodyFace(
          ctx,
          mCtx,
          slotCard,
          coverImg,
          barColor,
          0,
          backH + spineH,
          cardW,
          frontH,
          scale
        );
      } else {
        renderCdFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, 0, 0, cardW, frontH, scale);
      }
    } else {
      if (placed.includePurchaseInfo) {
        renderBackSquareFace(ctx, slotCard, barColor, 0, 0, cardW, backH, scale, true);
        renderFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, 0, backH, cardW, frontH, scale);
      } else {
        renderFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, 0, 0, cardW, frontH, scale);
      }
    }

    // Subtle cutting trim border
    ctx.save();
    ctx.strokeStyle = "#CFC8BB";
    ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
    ctx.strokeRect(0, 0, cardW, totalCardH);
    ctx.restore();

    if (slotCard.showCropMarks) {
      const len = 2.0 * pxPerMm;
      const gap = 0.9 * pxPerMm;
      ctx.save();
      ctx.strokeStyle = "#595959";
      ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
      const corners = [
        { x: 0, y: 0, dx: -1, dy: -1 },
        { x: cardW, y: 0, dx: 1, dy: -1 },
        { x: 0, y: totalCardH, dx: -1, dy: 1 },
        { x: cardW, y: totalCardH, dx: 1, dy: 1 },
      ];
      corners.forEach(({ x, y, dx, dy }) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * gap, y);
        ctx.lineTo(x + dx * (gap + len), y);
        ctx.moveTo(x, y + dy * gap);
        ctx.lineTo(x, y + dy * (gap + len));
        ctx.stroke();
      });

      if (placed.isCd && placed.includePurchaseInfo && placed.isTrifold && spineH > 0) {
        [backH, backH + spineH].forEach((foldY) => {
          ctx.beginPath();
          ctx.moveTo(-gap, foldY);
          ctx.lineTo(-gap - len, foldY);
          ctx.moveTo(cardW + gap, foldY);
          ctx.lineTo(cardW + gap + len, foldY);
          ctx.stroke();
        });
      }
      ctx.restore();
    }

    ctx.restore();
  });

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("PNG encoding failed"));
          return;
        }
        resolve(blob);
      },
      "image/png",
      1.0
    );
  });
}

/**
 * Exports a single card at its exact physical dimensions without any A4 white paper margins.
 */
export async function exportSingleCardBorderlessPng(
  card: VinylCardData,
  options: {
    targetWidthPx?: number;
    includePurchaseInfo?: boolean;
  } = {}
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { targetWidthPx = 3000, includePurchaseInfo } = options;
  const dims = getEffectiveCardDimensions(card);
  const showBack = includePurchaseInfo ?? card.showPurchaseFlap !== false;
  const spineMm = showBack && dims.isTrifold ? dims.spineHeightMm : 0;
  const totalHeightMm = showBack
    ? dims.backHeightMm + spineMm + dims.frontHeightMm
    : dims.frontHeightMm;

  const pxPerMm = targetWidthPx / A4_WIDTH_MM;
  const cardW = Math.round(dims.widthMm * pxPerMm);
  const totalCardH = Math.round(totalHeightMm * pxPerMm);
  const backH = dims.backHeightMm * pxPerMm;
  const spineH = spineMm * pxPerMm;
  const frontH = totalCardH - (showBack ? backH + spineH : 0);
  const scale = cardW / dims.widthPxPreview;

  const canvas = document.createElement("canvas");
  canvas.width = cardW;
  canvas.height = totalCardH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to create 2D canvas context");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = 10;
  measureCanvas.height = 10;
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) throw new Error("Canvas 2D context unavailable");

  const slotCard: VinylCardData = {
    ...card,
    showPurchaseFlap: showBack,
  };
  const stock = PAPER_STOCK_OPTIONS[slotCard.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
  const coverImg = await loadImage(resolveDisplayCoverUrl(slotCard.coverUrl));
  const barColor =
    (slotCard.customBarColor ?? "").trim() || extractDominantColorFromImage(coverImg);

  ctx.fillStyle = stock.bgHex;
  ctx.fillRect(0, 0, cardW, totalCardH);

  if (dims.isCd) {
    if (showBack) {
      renderCdBackSquareFace(ctx, slotCard, barColor, 0, 0, cardW, backH, scale, true);
      if (dims.isTrifold && spineH > 0) {
        renderCdSpineFace(
          ctx,
          slotCard,
          barColor,
          0,
          backH,
          cardW,
          spineH,
          dims.spineHeightMm,
          scale,
          true
        );
      }
      renderCdFrontBodyFace(
        ctx,
        mCtx,
        slotCard,
        coverImg,
        barColor,
        0,
        backH + spineH,
        cardW,
        frontH,
        scale
      );
    } else {
      renderCdFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, 0, 0, cardW, frontH, scale);
    }
  } else {
    if (showBack) {
      renderBackSquareFace(ctx, slotCard, barColor, 0, 0, cardW, backH, scale, true);
      renderFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, 0, backH, cardW, frontH, scale);
    } else {
      renderFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, 0, 0, cardW, frontH, scale);
    }
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("PNG encoding failed"));
          return;
        }
        resolve(blob);
      },
      "image/png",
      1.0
    );
  });
}

export async function renderCardFacesToCanvases(
  card: VinylCardData,
  scale = 3
): Promise<{
  frontCanvas: HTMLCanvasElement;
  backCanvas: HTMLCanvasElement;
  spineCanvas?: HTMLCanvasElement;
  barColor: string;
}> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const dims = getEffectiveCardDimensions(card);
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];

  const coverImg = await loadImage(resolveDisplayCoverUrl(card.coverUrl));
  const barColor =
    (card.customBarColor ?? "").trim() || extractDominantColorFromImage(coverImg);

  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = 10;
  measureCanvas.height = 10;
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) throw new Error("Canvas 2D context unavailable");

  const faceW = Math.round(dims.widthPxPreview * scale);
  const frontH = Math.round(dims.frontHeightPxPreview * scale);
  const backH = Math.round(dims.backHeightPxPreview * scale);

  const frontCanvas = document.createElement("canvas");
  frontCanvas.width = faceW;
  frontCanvas.height = frontH;
  const fCtx = frontCanvas.getContext("2d");
  if (!fCtx) throw new Error("Front 2D context unavailable");
  fCtx.fillStyle = stock.bgHex;
  fCtx.fillRect(0, 0, faceW, frontH);

  const backCanvas = document.createElement("canvas");
  backCanvas.width = faceW;
  backCanvas.height = backH;
  const bCtx = backCanvas.getContext("2d");
  if (!bCtx) throw new Error("Back 2D context unavailable");
  bCtx.fillStyle = stock.bgHex;
  bCtx.fillRect(0, 0, faceW, backH);

  if (dims.isCd) {
    renderCdFrontBodyFace(fCtx, mCtx, card, coverImg, barColor, 0, 0, faceW, frontH, scale);
    renderCdBackSquareFace(bCtx, card, barColor, 0, 0, faceW, backH, scale, false);

    let spineCanvas: HTMLCanvasElement | undefined;
    if (dims.isTrifold && dims.spineHeightPxPreview > 0) {
      const spineH = Math.round(dims.spineHeightPxPreview * scale);
      spineCanvas = document.createElement("canvas");
      spineCanvas.width = faceW;
      spineCanvas.height = spineH;
      const sCtx = spineCanvas.getContext("2d");
      if (sCtx) {
        sCtx.fillStyle = stock.bgHex;
        sCtx.fillRect(0, 0, faceW, spineH);
        renderCdSpineFace(
          sCtx,
          card,
          barColor,
          0,
          0,
          faceW,
          spineH,
          dims.spineHeightMm,
          scale,
          false
        );
      }
    }

    return { frontCanvas, backCanvas, spineCanvas, barColor };
  }

  renderFrontBodyFace(fCtx, mCtx, card, coverImg, barColor, 0, 0, faceW, frontH, scale);
  renderBackSquareFace(bCtx, card, barColor, 0, 0, faceW, backH, scale, false);

  return { frontCanvas, backCanvas, barColor };
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
