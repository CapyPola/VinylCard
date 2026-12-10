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

const FONT_FAMILY =
  '"Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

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
      if (ctx.measureText(testLine).width <= maxWidth || currentLine === "") {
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
  ctx.font = `700 ${8.2 * scale}px ${FONT_FAMILY}`;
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
  const innerPadX = 22 * scale;
  const contentW = faceW - padX * 2;
  const innerW = faceW - innerPadX * 2;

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

  ctx.fillStyle = stock.inkHex;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 ${10.5 * scale}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("入藏购入记录", originX + innerPadX, bodyTop);
  ctx.textAlign = "right";
  ctx.fillText("PURCHASE LOG", originX + faceW - innerPadX, bodyTop);
  ctx.globalAlpha = 1;

  const titleY = bodyTop + 22 * scale;
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${16 * scale}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.fillText(card.title.trim() || "Untitled Album", originX + innerPadX, titleY, innerW);

  const subY = titleY + 23 * scale;
  ctx.globalAlpha = 0.7;
  ctx.font = `500 ${11 * scale}px ${FONT_FAMILY}`;
  const labelYear = [card.originalLabel.trim() || "Archival Sleeve", card.originalYear.trim()]
    .filter(Boolean)
    .join(" · ");
  ctx.fillText(labelYear, originX + innerPadX, subY, innerW * 0.65);
  if (card.catalogNumber.trim()) {
    ctx.textAlign = "right";
    ctx.fillText(card.catalogNumber.trim(), originX + faceW - innerPadX, subY);
  }
  ctx.globalAlpha = 1;

  const topRuleY = subY + 23 * scale;
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + innerPadX, topRuleY, innerW, 1.5 * scale);

  const footerRuleY = bodyBottom - 22 * scale;
  ctx.fillStyle = stock.subtleRuleHex;
  ctx.fillRect(originX + innerPadX, footerRuleY, innerW, 1 * scale);

  ctx.fillStyle = stock.inkHex;
  ctx.globalAlpha = 0.5;
  ctx.font = `400 ${9.5 * scale}px ${FONT_FAMILY}`;
  ctx.textAlign = "right";
  ctx.fillText(card.genre.trim() || "Archive", originX + faceW - innerPadX, footerRuleY + 9 * scale, innerW * 0.7);
  ctx.globalAlpha = 1;

  const middleH = footerRuleY - topRuleY;
  const blockH = 114 * scale;
  let rowY = topRuleY + Math.max(14 * scale, (middleH - blockH) / 2);

  const drawFieldRow = (
    label: string,
    value: string,
    valueSize: number,
    isBold: boolean,
    withBottomDivider: boolean
  ) => {
    ctx.fillStyle = stock.inkHex;
    ctx.globalAlpha = 0.6;
    ctx.font = `500 ${11.5 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, originX + innerPadX, rowY + (valueSize * 0.55) * scale);

    ctx.globalAlpha = 1;
    ctx.font = `${isBold ? 700 : 600} ${valueSize * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "right";
    ctx.fillText(value, originX + faceW - innerPadX, rowY + (valueSize * 0.55) * scale, innerW * 0.72);

    if (withBottomDivider) {
      const divY = rowY + 30 * scale;
      ctx.save();
      ctx.strokeStyle = stock.subtleRuleHex;
      ctx.lineWidth = 1 * scale;
      ctx.setLineDash([3 * scale, 2.5 * scale]);
      ctx.beginPath();
      ctx.moveTo(originX + innerPadX, divY);
      ctx.lineTo(originX + faceW - innerPadX, divY);
      ctx.stroke();
      ctx.restore();
      rowY += 42 * scale;
    }
  };

  drawFieldRow("购买渠道", (card.purchaseChannel ?? "").trim() || "—", 16, false, true);
  drawFieldRow("购买时间", formatPurchaseDateDisplay(card.purchaseDate), 16, false, true);
  drawFieldRow("购入金额", formatPurchasePriceDisplay(card.purchasePrice), 23, true, false);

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
  // Fixed top 15px bar flush with top edge across all states (consistent fold & info positions)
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
  const hasCoverNote = Boolean(card.coverArtCredit.trim() || card.coverArtNote.trim());

  let y = originY;

  const barY = y;
  y += barH + 5 * scale;

  const genreSize = 20 * scale;
  const genreY = y;
  y += genreSize * 1.15 + 10 * scale;

  const coverSize = contentW;
  const coverY = y;
  y += coverSize + 8 * scale;

  const titleSize = 20 * scale;
  mCtx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
  const titleLines = wrapMixedText(mCtx, card.title.trim() || "Untitled Album", contentW);
  const titleLineH = titleSize * 1.15;
  const titleY = y;
  y += titleLines.length * titleLineH + 4 * scale;
  const titleRuleY = y;
  y += 1.5 * scale;

  const leftColW = hasRightColumn ? contentW * 0.56 - 12 * scale : contentW;
  const rightColW = hasRightColumn ? contentW * 0.42 - 10 * scale : 0;
  mCtx.font = `500 ${10 * scale}px ${FONT_FAMILY}`;
  const personnelLines = wrapMixedText(mCtx, card.personnel.trim() || "—", leftColW);
  const personnelLineH = 10 * 1.38 * scale;
  const leftH = personnelLines.length * personnelLineH;

  mCtx.font = `500 ${9.5 * scale}px ${FONT_FAMILY}`;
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
    ? wrapMixedText(mCtx, card.catalogNumber.trim(), rightColW)
    : [];

  const rightLineH = 9.5 * 1.38 * scale;
  let rightH = 0;
  if (originalLines.length > 0) {
    rightH += originalLines.length * rightLineH;
  }
  if (reissueLines.length > 0) {
    rightH += reissueLines.length * rightLineH + (originalLines.length > 0 ? 2 * scale : 0);
  }
  if (catalogLines.length > 0) {
    rightH += catalogLines.length * rightLineH + (originalLines.length > 0 || reissueLines.length > 0 ? 2 * scale : 0);
  }

  const metaPadY = 4 * scale;
  const metaContentH = Math.max(leftH, rightH);
  const metaStartY = y + metaPadY;
  y += metaPadY * 2 + metaContentH;
  const metaBottomRuleY = y;
  y += 1.5 * scale;

  mCtx.font = `700 ${10.5 * scale}px ${FONT_FAMILY}`;
  const taglineLines = card.tagline.trim()
    ? wrapMixedText(mCtx, card.tagline.trim(), contentW)
    : [];
  const taglineLineH = 10.5 * 1.35 * scale;
  const taglineY = y;
  if (taglineLines.length > 0) {
    y += 4.5 * scale + taglineLines.length * taglineLineH + 4.5 * scale + 1 * scale;
  }

  mCtx.font = `400 ${8.2 * scale}px ${FONT_FAMILY}`;
  const editionLines = card.editionInfo.trim()
    ? wrapMixedText(mCtx, card.editionInfo.trim(), contentW)
    : [];
  const bodyLineH = 8.2 * 1.38 * scale;
  const editionY = y;
  if (editionLines.length > 0) {
    y += 4 * scale + 11 * scale + editionLines.length * bodyLineH + 4 * scale + 1 * scale;
  }

  const awardWrapped = awards.map((item) => {
    const clean = item.replace(/^[·•\-]\s*/, "");
    return wrapMixedText(mCtx, clean, contentW - 10 * scale);
  });
  const awardsY = y;
  const awardLineH = 8.2 * 1.38 * scale;
  if (awardWrapped.length > 0) {
    const totalAwardLines = awardWrapped.reduce((acc, l) => acc + l.length, 0);
    y +=
      4 * scale +
      11 * scale +
      totalAwardLines * awardLineH +
      Math.max(0, awardWrapped.length - 1) * 1 * scale +
      4 * scale +
      1 * scale;
  }

  const isTwoColTracks = tracks.length >= 6;
  const trackColW = isTwoColTracks ? (contentW - 12 * scale) / 2 : contentW;
  mCtx.font = `400 ${8 * scale}px ${FONT_FAMILY}`;
  const trackWrapped = tracks.map((t) => wrapMixedText(mCtx, t, trackColW));
  const trackLineH = 8 * 1.36 * scale;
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
    y += 4 * scale + 11 * scale + tracksBodyH + 4 * scale;
    if (characteristics.length > 0 || hasCoverNote) y += 1 * scale;
  }

  mCtx.font = `400 ${8.2 * scale}px ${FONT_FAMILY}`;
  const charWrapped = characteristics.map((p) => wrapMixedText(mCtx, p, contentW));
  const charLineH = 8.2 * 1.38 * scale;
  const charY = y;
  if (charWrapped.length > 0) {
    const totalCharLines = charWrapped.reduce((acc, l) => acc + l.length, 0);
    y +=
      4 * scale +
      11 * scale +
      totalCharLines * charLineH +
      Math.max(0, charWrapped.length - 1) * 3 * scale +
      4 * scale;
    if (hasCoverNote) y += 1 * scale;
  }

  mCtx.font = `500 ${8 * scale}px ${FONT_FAMILY}`;
  const creditStr = card.coverArtCredit.trim()
    ? card.coverArtCredit.trim().startsWith("*")
      ? card.coverArtCredit.trim()
      : `*${card.coverArtCredit.trim()}`
    : "";
  const creditLines = creditStr ? wrapMixedText(mCtx, creditStr, contentW) : [];
  mCtx.font = `400 ${8 * scale}px ${FONT_FAMILY}`;
  const noteLines = card.coverArtNote.trim()
    ? wrapMixedText(mCtx, card.coverArtNote.trim(), contentW)
    : [];
  const noteLineH = 8 * 1.38 * scale;
  const coverNoteY = y;
  const maxContentBottom = originY + faceH - 14 * scale;

  // Draw color bar
  ctx.fillStyle = barColor;
  ctx.fillRect(originX + padX, barY, contentW, barH);

  // Genre Header
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${genreSize}px ${FONT_FAMILY}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(card.genre.trim() || "Genre / Style", originX + faceW - padX, genreY);

  // Cover shadow + image
  const shadowMode = card.coverShadow ?? "none";
  if (shadowMode !== "none") {
    ctx.save();
    ctx.shadowColor =
      shadowMode === "deep" ? "rgba(20, 18, 15, 0.36)" : "rgba(20, 18, 15, 0.22)";
    ctx.shadowBlur = (shadowMode === "deep" ? 20 : 12) * scale;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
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

  // Album Title (equal size to genre text)
  ctx.fillStyle = stock.inkHex;
  ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  titleLines.forEach((line, i) => {
    ctx.fillText(line, originX + padX, titleY + i * titleLineH);
  });
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(originX + padX, titleRuleY, contentW, 1.5 * scale);

  // Personnel + Metadata
  ctx.fillStyle = stock.inkHex;
  ctx.font = `500 ${10 * scale}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const leftOffsetY = metaStartY + (metaContentH - leftH) / 2;
  personnelLines.forEach((line, i) => {
    ctx.fillText(line, originX + padX, leftOffsetY + i * personnelLineH);
  });

  if (hasRightColumn) {
    // Center vertical divider
    const dividerX = originX + padX + contentW * 0.56;
    ctx.fillStyle = stock.ruleHex;
    ctx.fillRect(dividerX, metaStartY, 1 * scale, metaContentH);

    let rY = metaStartY + (metaContentH - rightH) / 2;
    ctx.font = `500 ${9.5 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "right";

    if (originalLines.length > 0) {
      originalLines.forEach((line, idx) => {
        const lineCenterY = rY + rightLineH / 2;
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, lineCenterY);

        if (idx === 0) {
          const textW = ctx.measureText(line).width;
          drawBadgeChar(
            ctx,
            "首",
            originX + faceW - padX - textW - badgeGap - badgeRadius,
            lineCenterY,
            badgeRadius,
            stock.inkHex,
            stock.bgHex,
            scale
          );
        }
        rY += rightLineH;
      });
      rY += 2 * scale;
    }

    if (reissueLines.length > 0) {
      reissueLines.forEach((line, idx) => {
        const lineCenterY = rY + rightLineH / 2;
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, lineCenterY);

        if (idx === 0) {
          const textW = ctx.measureText(line).width;
          drawBadgeChar(
            ctx,
            "再",
            originX + faceW - padX - textW - badgeGap - badgeRadius,
            lineCenterY,
            badgeRadius,
            stock.inkHex,
            stock.bgHex,
            scale
          );
        }
        rY += rightLineH;
      });
      rY += 2 * scale;
    }

    if (catalogLines.length > 0) {
      catalogLines.forEach((line) => {
        const lineCenterY = rY + rightLineH / 2;
        ctx.fillStyle = stock.inkHex;
        ctx.textBaseline = "middle";
        ctx.fillText(line, originX + faceW - padX, lineCenterY);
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
    Math.max(0, maxContentBottom - metaBottomRuleY)
  );
  ctx.clip();

  if (taglineLines.length > 0) {
    let tY = taglineY + 4.5 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${10.5 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    taglineLines.forEach((line, i) => {
      ctx.fillText(line, originX + padX, tY + i * taglineLineH);
    });
    tY += taglineLines.length * taglineLineH + 4.5 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, tY, contentW, 1 * scale);
  }

  if (editionLines.length > 0) {
    let eY = editionY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("版本信息", originX + padX, eY);
    eY += 11 * scale;

    ctx.font = `400 ${8.2 * scale}px ${FONT_FAMILY}`;
    editionLines.forEach((line, i) => {
      ctx.fillText(line, originX + padX, eY + i * bodyLineH);
    });
    eY += editionLines.length * bodyLineH + 4 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, eY, contentW, 1 * scale);
  }

  if (awardWrapped.length > 0) {
    let aY = awardsY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("奖项/评价", originX + padX, aY);
    aY += 11 * scale;

    awardWrapped.forEach((lines, idx) => {
      ctx.font = `700 ${8.2 * scale}px ${FONT_FAMILY}`;
      ctx.fillText("·", originX + padX, aY);
      ctx.font = `400 ${8.2 * scale}px ${FONT_FAMILY}`;
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, originX + padX + 9 * scale, aY + lIdx * awardLineH);
      });
      aY += lines.length * awardLineH;
      if (idx < awardWrapped.length - 1) aY += 1 * scale;
    });
    aY += 4 * scale;
    ctx.fillStyle = stock.subtleRuleHex;
    ctx.fillRect(originX + padX, aY, contentW, 1 * scale);
  }

  if (trackWrapped.length > 0) {
    let trY = tracksY + 4 * scale;
    ctx.fillStyle = stock.inkHex;
    ctx.font = `700 ${9 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("曲目列表", originX + padX, trY);
    trY += 11 * scale;

    ctx.font = `400 ${8 * scale}px ${FONT_FAMILY}`;
    if (isTwoColTracks) {
      const col2X = originX + padX + trackColW + 12 * scale;
      for (let i = 0; i < trackWrapped.length; i += 2) {
        const leftLines = trackWrapped[i] ?? [];
        const rightLines = trackWrapped[i + 1] ?? [];
        leftLines.forEach((line, lIdx) => {
          ctx.fillText(line, originX + padX, trY + lIdx * trackLineH);
        });
        rightLines.forEach((line, lIdx) => {
          ctx.fillText(line, col2X, trY + lIdx * trackLineH);
        });
        trY += Math.max(leftLines.length, rightLines.length) * trackLineH;
        if (i + 2 < trackWrapped.length) trY += 1 * scale;
      }
    } else {
      trackWrapped.forEach((lines, idx) => {
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, originX + padX, trY + lIdx * trackLineH);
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
    ctx.font = `700 ${9 * scale}px ${FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("音乐特性", originX + padX, cY);
    cY += 11 * scale;

    ctx.font = `400 ${8.2 * scale}px ${FONT_FAMILY}`;
    charWrapped.forEach((lines, pIdx) => {
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, originX + padX, cY + lIdx * charLineH);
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
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (creditLines.length > 0) {
      ctx.font = `500 ${8 * scale}px ${FONT_FAMILY}`;
      creditLines.forEach((line, i) => {
        ctx.fillText(line, originX + padX, nY + i * noteLineH);
      });
      nY += creditLines.length * noteLineH + 1.5 * scale;
    }

    if (noteLines.length > 0) {
      ctx.font = `400 ${8 * scale}px ${FONT_FAMILY}`;
      noteLines.forEach((line, i) => {
        ctx.fillText(line, originX + padX, nY + i * noteLineH);
      });
    }
  }

  ctx.restore();
}

function drawA4RulersOnCanvas(
  ctx: CanvasRenderingContext2D,
  pxPerMm: number,
  callouts: Array<{ label: string; xMm: number; yTopMm: number }>
) {
  const sheetW = A4_WIDTH_MM * pxPerMm;
  const sheetH = A4_HEIGHT_MM * pxPerMm;
  const bandPx = 6 * pxPerMm;

  ctx.save();
  ctx.strokeStyle = "#9D968A";
  ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
  ctx.beginPath();
  ctx.moveTo(0, bandPx);
  ctx.lineTo(sheetW, bandPx);
  ctx.moveTo(bandPx, 0);
  ctx.lineTo(bandPx, sheetH);
  ctx.stroke();

  ctx.fillStyle = "#59534A";
  ctx.font = `500 ${2.1 * pxPerMm}px "JetBrains Mono", monospace`;
  ctx.textBaseline = "top";

  for (let mm = 0; mm <= A4_WIDTH_MM; mm += 1) {
    const x = mm * pxPerMm;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0;
    const tick = (isCm ? 3.5 : isHalf ? 2.2 : 1.2) * pxPerMm;
    ctx.strokeStyle = isCm ? "#59534A" : "#9D968A";
    ctx.lineWidth = Math.max(1, (isCm ? 0.35 : 0.18) * pxPerMm);
    ctx.beginPath();
    ctx.moveTo(x, bandPx);
    ctx.lineTo(x, bandPx - tick);
    ctx.stroke();
    if (isCm && mm > 0 && mm < A4_WIDTH_MM - 3) {
      ctx.textAlign = "left";
      ctx.fillText(`${mm / 10}`, x + 0.6 * pxPerMm, 0.8 * pxPerMm);
    }
  }

  for (let mm = 0; mm <= A4_HEIGHT_MM; mm += 1) {
    const y = mm * pxPerMm;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0;
    const tick = (isCm ? 3.5 : isHalf ? 2.2 : 1.2) * pxPerMm;
    ctx.strokeStyle = isCm ? "#59534A" : "#9D968A";
    ctx.lineWidth = Math.max(1, (isCm ? 0.35 : 0.18) * pxPerMm);
    ctx.beginPath();
    ctx.moveTo(bandPx, y);
    ctx.lineTo(bandPx - tick, y);
    ctx.stroke();
    if (isCm && mm > 0 && mm < A4_HEIGHT_MM - 3) {
      ctx.textAlign = "left";
      ctx.fillText(`${mm / 10}`, 0.6 * pxPerMm, y + 0.6 * pxPerMm);
    }
  }

  ctx.textAlign = "left";
  ctx.fillText("cm", 0.5 * pxPerMm, 0.5 * pxPerMm);

  ctx.font = `500 ${2.5 * pxPerMm}px "JetBrains Mono", ${FONT_FAMILY}`;
  ctx.textBaseline = "bottom";
  callouts.forEach(({ label, xMm, yTopMm }) => {
    ctx.fillText(label, xMm * pxPerMm, yTopMm * pxPerMm);
  });

  ctx.restore();
}

/**
 * Exports an exact A4 (210x297mm) lossless image/png matching the preview sheet,
 * supporting 1 or 2 cards in exact left-to-right order, unified card dimensions/fold line,
 * global purchase-info toggle, and optional cm rulers.
 */
export async function exportA4SheetToLosslessPng(
  cards: VinylCardData[],
  options: {
    targetWidthPx?: number;
    includePurchaseInfo: boolean;
    includeRulers: boolean;
  }
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { targetWidthPx = 3000, includePurchaseInfo, includeRulers } = options;
  const primary = cards[0];
  const slotCards = cards.slice(0, 2);
  const sizeSpec = PRINT_SIZE_OPTIONS[primary.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];

  const pxPerMm = targetWidthPx / A4_WIDTH_MM;
  const sheetW = targetWidthPx;
  const sheetH = Math.round(A4_HEIGHT_MM * pxPerMm);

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

  const cardW = sizeSpec.widthMm * pxPerMm;
  const backH = sizeSpec.backHeightMm * pxPerMm;
  const frontH = sizeSpec.frontHeightMm * pxPerMm;
  const totalCardH = includePurchaseInfo ? backH + frontH : frontH;
  const scale = cardW / sizeSpec.widthPxPreview;
  const gapMm = 14;
  const gapPx = gapMm * pxPerMm;

  const count = slotCards.length;
  const totalGroupW = cardW * count + gapPx * (count - 1);
  const startLeftMm = (A4_WIDTH_MM - (sizeSpec.widthMm * count + gapMm * (count - 1))) / 2;
  const topMarginMm = Math.max(
    12,
    (A4_HEIGHT_MM - (includePurchaseInfo ? sizeSpec.backHeightMm + sizeSpec.frontHeightMm : sizeSpec.frontHeightMm)) /
      2
  );
  const startX = (sheetW - totalGroupW) / 2;
  const startY = topMarginMm * pxPerMm;

  const coverImages = await Promise.all(
    slotCards.map((c) => loadImage(resolveDisplayCoverUrl(c.coverUrl)))
  );

  const widthCm = (sizeSpec.widthMm / 10).toFixed(1);
  const totalCm = (
    (includePurchaseInfo ? sizeSpec.backHeightMm + sizeSpec.frontHeightMm : sizeSpec.frontHeightMm) /
    10
  ).toFixed(1);
  const callouts: Array<{ label: string; xMm: number; yTopMm: number }> = [];

  slotCards.forEach((rawSlotCard, index) => {
    // Enforce identical printSize and global includePurchaseInfo across all cards
    const slotCard: VinylCardData = {
      ...rawSlotCard,
      printSize: primary.printSize,
      showPurchaseFlap: includePurchaseInfo,
      showCropMarks: primary.showCropMarks,
    };
    const stock = PAPER_STOCK_OPTIONS[slotCard.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];
    const coverImg = coverImages[index];
    const barColor = extractDominantColorFromImage(coverImg);
    const cardX = startX + index * (cardW + gapPx);
    const cardY = startY;

    ctx.fillStyle = stock.bgHex;
    ctx.fillRect(cardX, cardY, cardW, totalCardH);

    if (includePurchaseInfo) {
      renderBackSquareFace(ctx, slotCard, barColor, cardX, cardY, cardW, backH, scale, true);
      renderFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, cardX, cardY + backH, cardW, frontH, scale);
    } else {
      renderFrontBodyFace(ctx, mCtx, slotCard, coverImg, barColor, cardX, cardY, cardW, frontH, scale);
    }

    // Subtle cutting trim border
    ctx.save();
    ctx.strokeStyle = "#CFC8BB";
    ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
    ctx.strokeRect(cardX, cardY, cardW, totalCardH);
    ctx.restore();

    if (slotCard.showCropMarks) {
      const len = 3 * pxPerMm;
      const gap = 1.5 * pxPerMm;
      ctx.save();
      ctx.strokeStyle = "#595959";
      ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
      const corners = [
        { x: cardX, y: cardY, dx: -1, dy: -1 },
        { x: cardX + cardW, y: cardY, dx: 1, dy: -1 },
        { x: cardX, y: cardY + totalCardH, dx: -1, dy: 1 },
        { x: cardX + cardW, y: cardY + totalCardH, dx: 1, dy: 1 },
      ];
      corners.forEach(({ x, y, dx, dy }) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * gap, y);
        ctx.lineTo(x + dx * (gap + len), y);
        ctx.moveTo(x, y + dy * gap);
        ctx.lineTo(x, y + dy * (gap + len));
        ctx.stroke();
      });
      ctx.restore();
    }

    callouts.push({
      label:
        count === 2
          ? `卡位 ${index + 1} · ${widthCm} × ${totalCm} cm`
          : `${includePurchaseInfo ? "一体对折卡" : "卡片主体"} ${widthCm} × ${totalCm} cm · A4 21.0 × 29.7 cm`,
      xMm: startLeftMm + index * (sizeSpec.widthMm + gapMm),
      yTopMm: topMarginMm - 1.5,
    });
  });

  if (includeRulers) {
    drawA4RulersOnCanvas(ctx, pxPerMm, callouts);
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
  barColor: string;
}> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const sizeSpec = PRINT_SIZE_OPTIONS[card.printSize] ?? PRINT_SIZE_OPTIONS["95x210"];
  const stock = PAPER_STOCK_OPTIONS[card.paperStock] ?? PAPER_STOCK_OPTIONS["crisp-white"];

  const coverImg = await loadImage(resolveDisplayCoverUrl(card.coverUrl));
  const barColor = extractDominantColorFromImage(coverImg);

  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = 10;
  measureCanvas.height = 10;
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) throw new Error("Canvas 2D context unavailable");

  const faceW = Math.round(sizeSpec.widthPxPreview * scale);
  const frontH = Math.round(sizeSpec.frontHeightPxPreview * scale);
  const backH = Math.round(sizeSpec.backHeightPxPreview * scale);

  const frontCanvas = document.createElement("canvas");
  frontCanvas.width = faceW;
  frontCanvas.height = frontH;
  const fCtx = frontCanvas.getContext("2d");
  if (!fCtx) throw new Error("Front 2D context unavailable");
  fCtx.fillStyle = stock.bgHex;
  fCtx.fillRect(0, 0, faceW, frontH);
  renderFrontBodyFace(fCtx, mCtx, card, coverImg, barColor, 0, 0, faceW, frontH, scale);

  const backCanvas = document.createElement("canvas");
  backCanvas.width = faceW;
  backCanvas.height = backH;
  const bCtx = backCanvas.getContext("2d");
  if (!bCtx) throw new Error("Back 2D context unavailable");
  bCtx.fillStyle = stock.bgHex;
  bCtx.fillRect(0, 0, faceW, backH);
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
