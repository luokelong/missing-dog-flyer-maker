import type { PaperConfig } from '../types/print';

export interface FlyerGeometry {
  widthPt: number;
  heightPt: number;
  marginPt: number;
  innerX: number;
  innerW: number;
  centerX: number;

  // Top urgent banner
  topBannerH: number;
  headlineY: number;
  headlineMaxFontSize: number;
  subheadlineY: number;
  subheadlineMaxFontSize: number;

  // Middle two-column body
  bodyTop: number;
  bodyBottom: number;
  bodyH: number;
  photoX: number;
  photoY: number;
  photoW: number;
  photoH: number;
  photoAspect: number;
  infoX: number;
  infoY: number;
  infoW: number;
  infoH: number;

  // Reward callout anchored at bottom of right info column
  rewardH: number;
  rewardY: number;

  // Bottom contact banner
  bottomBannerY: number;
  bottomBannerH: number;
  contactPromptY: number;
  contactPromptMaxFontSize: number;
  phoneY: number;
  phoneMaxFontSize: number;

  // Optional tear-off tabs along bottom edge
  tearOffEnabled: boolean;
  tearOffY: number;
  tearOffH: number;
  tearOffCount: number;
  tearOffStripW: number;

  // Conditional free watermark y-coordinate
  watermarkY: number;
}

/**
 * Compute deterministic physical-point layout geometry for US Letter and A4,
 * adapting cleanly when bottom tear-off phone strips are enabled.
 */
export function computeFlyerGeometry(
  paper: PaperConfig,
  showTearOffTabs: boolean
): FlyerGeometry {
  const { widthPt, heightPt, marginPt } = paper;
  const innerX = marginPt;
  const innerW = widthPt - marginPt * 2;
  const centerX = widthPt / 2;

  const isTallA4 = paper.id === 'a4';
  const topBannerH = showTearOffTabs
    ? isTallA4
      ? 144
      : 136
    : isTallA4
      ? 174
      : 164;

  const tearOffCount = 7;
  const tearOffH = showTearOffTabs ? (isTallA4 ? 108 : 100) : 0;
  const tearOffY = heightPt - tearOffH;
  const tearOffStripW = innerW / tearOffCount;

  const bottomBannerH = showTearOffTabs
    ? isTallA4
      ? 118
      : 112
    : isTallA4
      ? 170
      : 160;
  const bottomBannerY = tearOffY - bottomBannerH;

  const verticalGap = showTearOffTabs ? 18 : 24;
  const bodyTop = topBannerH + verticalGap;
  const bodyBottom = bottomBannerY - verticalGap;
  const bodyH = bodyBottom - bodyTop;

  const colGap = 22;
  const photoX = innerX;
  const photoY = bodyTop;
  const photoW = Math.round((innerW - colGap) * 0.585);
  const photoH = bodyH;
  const photoAspect = photoW / photoH;

  const infoX = photoX + photoW + colGap;
  const infoY = bodyTop;
  const infoW = innerW - photoW - colGap;
  const infoH = bodyH;

  const rewardH = showTearOffTabs ? (isTallA4 ? 114 : 102) : isTallA4 ? 142 : 134;
  const rewardY = bodyBottom - rewardH;

  const headlineMaxFontSize = showTearOffTabs ? 56 : 66;
  const headlineY = showTearOffTabs ? (isTallA4 ? 96 : 92) : isTallA4 ? 114 : 109;
  const subheadlineMaxFontSize = showTearOffTabs ? 13 : 14.5;
  const subheadlineY = showTearOffTabs ? (isTallA4 ? 123 : 118) : isTallA4 ? 147 : 141;

  const contactPromptMaxFontSize = showTearOffTabs ? 13 : 15;
  const contactPromptY = bottomBannerY + (showTearOffTabs ? 30 : 40);
  const phoneMaxFontSize = showTearOffTabs ? 50 : 64;
  const phoneY = bottomBannerY + (showTearOffTabs ? 86 : 114);

  const watermarkY = showTearOffTabs ? tearOffY - 7 : heightPt - 13;

  return {
    widthPt,
    heightPt,
    marginPt,
    innerX,
    innerW,
    centerX,
    topBannerH,
    headlineY,
    headlineMaxFontSize,
    subheadlineY,
    subheadlineMaxFontSize,
    bodyTop,
    bodyBottom,
    bodyH,
    photoX,
    photoY,
    photoW,
    photoH,
    photoAspect,
    infoX,
    infoY,
    infoW,
    infoH,
    rewardH,
    rewardY,
    bottomBannerY,
    bottomBannerH,
    contactPromptY,
    contactPromptMaxFontSize,
    phoneY,
    phoneMaxFontSize,
    tearOffEnabled: showTearOffTabs,
    tearOffY,
    tearOffH,
    tearOffCount,
    tearOffStripW,
    watermarkY,
  };
}

/**
 * Estimate relative character width in em units for Helvetica/Times PDF-safe fonts.
 */
function charWidthEm(ch: string, isBold: boolean): number {
  const boldFactor = isBold ? 1.06 : 1.0;
  if (ch === ' ') return 0.28 * boldFactor;
  if ('ilIj1.,:;\'|!()[]'.includes(ch)) return 0.31 * boldFactor;
  if ('ftr-'.includes(ch)) return 0.38 * boldFactor;
  if ('MWm@#%&'.includes(ch)) return 0.88 * boldFactor;
  if ('wGOQDCU'.includes(ch)) return 0.76 * boldFactor;
  if (ch >= 'A' && ch <= 'Z') return 0.67 * boldFactor;
  if (ch >= '0' && ch <= '9') return 0.58 * boldFactor;
  return 0.54 * boldFactor;
}

export function estimateTextWidthPt(
  text: string,
  fontSize: number,
  isBold = false,
  letterSpacing = 0
): number {
  if (!text) return 0;
  let totalEm = 0;
  for (let i = 0; i < text.length; i += 1) {
    totalEm += charWidthEm(text[i], isBold);
  }
  const spacingTotal = Math.max(0, text.length - 1) * letterSpacing;
  return totalEm * fontSize * 1.03 + spacingTotal;
}

/**
 * Scale down a single-line heading/phone number so it always stays inside maxWidthPt.
 */
export function fitFontSize(
  text: string,
  maxWidthPt: number,
  preferredSize: number,
  minSize: number,
  isBold = true,
  letterSpacing = 0
): number {
  const cleaned = text.trim();
  if (!cleaned) return preferredSize;
  const est = estimateTextWidthPt(cleaned, preferredSize, isBold, letterSpacing);
  if (est <= maxWidthPt) return preferredSize;
  const scaled = (preferredSize * maxWidthPt) / est;
  return Math.max(minSize, Math.floor(scaled * 10) / 10);
}

/**
 * Truncate text cleanly with ellipsis if it still exceeds maxWidthPt at minimum font size.
 */
export function truncateToWidth(
  text: string,
  maxWidthPt: number,
  fontSize: number,
  isBold = false,
  letterSpacing = 0
): string {
  const cleaned = text.trim();
  if (!cleaned) return '';
  if (estimateTextWidthPt(cleaned, fontSize, isBold, letterSpacing) <= maxWidthPt) {
    return cleaned;
  }
  let end = cleaned.length - 1;
  while (
    end > 1 &&
    estimateTextWidthPt(`${cleaned.slice(0, end).trimEnd()}…`, fontSize, isBold, letterSpacing) >
      maxWidthPt
  ) {
    end -= 1;
  }
  return `${cleaned.slice(0, end).trimEnd()}…`;
}

/**
 * Deterministically word-wrap paragraph text into fixed-width SVG text lines.
 * Supports explicit newlines and clamps cleanly to maxLines with an ellipsis.
 */
export function wrapSvgText(
  text: string,
  maxWidthPt: number,
  fontSize: number,
  maxLines: number,
  isBold = false
): string[] {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (paragraphs.length === 0 || maxLines <= 0) {
    return [];
  }

  const lines: string[] = [];
  let truncated = false;

  for (let pIndex = 0; pIndex < paragraphs.length; pIndex += 1) {
    const words = paragraphs[pIndex].split(/\s+/);
    let currentLine = '';

    for (let wIndex = 0; wIndex < words.length; wIndex += 1) {
      const word = words[wIndex];
      const candidate = currentLine ? `${currentLine} ${word}` : word;

      if (estimateTextWidthPt(candidate, fontSize, isBold) <= maxWidthPt) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
        currentLine = word;
      } else {
        // Single very long word — slice it cleanly
        lines.push(truncateToWidth(word, maxWidthPt, fontSize, isBold));
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
        currentLine = '';
      }
    }

    if (truncated) {
      break;
    }

    if (currentLine) {
      lines.push(currentLine);
      if (lines.length >= maxLines) {
        if (pIndex < paragraphs.length - 1) {
          truncated = true;
        }
        break;
      }
    }
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const rawLast = lines[lastIdx].replace(/…$/, '');
    lines[lastIdx] = truncateToWidth(`${rawLast}…`, maxWidthPt, fontSize, isBold);
  }

  return lines.slice(0, maxLines);
}
