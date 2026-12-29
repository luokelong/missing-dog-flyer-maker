import React from 'react';
import type {
  HostTier,
  PaperConfig,
  PhotoMode,
  ThemeId,
  ThemeOption,
} from '../types/print';
import {
  computeFlyerGeometry,
  fitFontSize,
  truncateToWidth,
  wrapSvgText,
} from '../utils/flyerLayout';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'High-contrast monochrome built for low-ink home printing',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#111111]', 'bg-[#6B7280]'],
  },
  {
    id: 'urgent-red',
    name: 'Urgent Red',
    description: 'Bold signal-red banners & jet-black reward callout',
    isPro: true,
    swatchClasses: ['bg-[#DF2415]', 'bg-[#FFFFFF]', 'bg-[#0A0A0A]'],
  },
  {
    id: 'high-vis-amber',
    name: 'High-Vis Amber',
    description: 'Safety-yellow banners with high-contrast black lettering',
    isPro: true,
    swatchClasses: ['bg-[#F2B705]', 'bg-[#111111]', 'bg-[#FFFFFF]'],
  },
  {
    id: 'classic-navy',
    name: 'Classic Navy',
    description: 'Deep navy & warm ivory with classic serif typography',
    isPro: true,
    swatchClasses: ['bg-[#1B365D]', 'bg-[#FAF7F0]', 'bg-[#B0893E]'],
  },
];

interface FlyerPalette {
  pageFill: string;
  isInkSaver: boolean;
  topBannerFill: string | null;
  topBannerStroke: string | null;
  topHeadlineFill: string;
  topSubheadlineFill: string;
  bannerAccentRule: string | null;

  dogNameFill: string;
  traitLabelFill: string;
  traitValueFill: string;
  dividerFill: string;
  bodyTextFill: string;

  rewardFill: string;
  rewardStroke: string | null;
  rewardAmountFill: string;
  rewardLabelFill: string;

  bottomBannerFill: string | null;
  bottomBannerStroke: string | null;
  contactPromptFill: string;
  phoneFill: string;

  photoFrameFill: string;
  photoFrameStroke: string | null;
  photoDashedStroke: string;
  photoHintFill: string;

  // Vector dog illustration colors
  dogBackdropTop: string;
  dogBackdropFloor: string;
  dogCoatMain: string;
  dogCoatLight: string;
  dogCoatEar: string;
  dogCollar: string;
  dogTag: string;
  dogFeatureDark: string;

  tearOffCutStroke: string;
  tearOffLabelFill: string;
  tearOffPhoneFill: string;

  displayFont: string;
  bodyFont: string;
}

const FLYER_PALETTES: Record<ThemeId, FlyerPalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    isInkSaver: true,
    topBannerFill: null,
    topBannerStroke: '#111111',
    topHeadlineFill: '#111111',
    topSubheadlineFill: '#333333',
    bannerAccentRule: null,

    dogNameFill: '#111111',
    traitLabelFill: '#111111',
    traitValueFill: '#222222',
    dividerFill: '#111111',
    bodyTextFill: '#222222',

    rewardFill: '#FFFFFF',
    rewardStroke: '#111111',
    rewardAmountFill: '#111111',
    rewardLabelFill: '#111111',

    bottomBannerFill: null,
    bottomBannerStroke: '#111111',
    contactPromptFill: '#333333',
    phoneFill: '#111111',

    photoFrameFill: '#F5F5F6',
    photoFrameStroke: '#111111',
    photoDashedStroke: '#52525B',
    photoHintFill: '#52525B',

    dogBackdropTop: '#F4F4F5',
    dogBackdropFloor: '#E4E4E7',
    dogCoatMain: '#A1A1AA',
    dogCoatLight: '#D4D4D8',
    dogCoatEar: '#71717A',
    dogCollar: '#27272A',
    dogTag: '#E4E4E7',
    dogFeatureDark: '#18181B',

    tearOffCutStroke: '#52525B',
    tearOffLabelFill: '#52525B',
    tearOffPhoneFill: '#111111',

    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'urgent-red': {
    pageFill: '#FFFFFF',
    isInkSaver: false,
    topBannerFill: '#DF2415',
    topBannerStroke: null,
    topHeadlineFill: '#FFFFFF',
    topSubheadlineFill: '#FFFFFF',
    bannerAccentRule: null,

    dogNameFill: '#DF2415',
    traitLabelFill: '#DF2415',
    traitValueFill: '#1A1A1A',
    dividerFill: '#DF2415',
    bodyTextFill: '#1F1F1F',

    rewardFill: '#0A0A0A',
    rewardStroke: null,
    rewardAmountFill: '#FFFFFF',
    rewardLabelFill: '#FFFFFF',

    bottomBannerFill: '#DF2415',
    bottomBannerStroke: null,
    contactPromptFill: '#FFFFFF',
    phoneFill: '#FFFFFF',

    photoFrameFill: '#F3EFE9',
    photoFrameStroke: null,
    photoDashedStroke: '#B91C1C',
    photoHintFill: '#6B7280',

    dogBackdropTop: '#ECE7DF',
    dogBackdropFloor: '#DDD4C7',
    dogCoatMain: '#DFA95B',
    dogCoatLight: '#F3D29B',
    dogCoatEar: '#C68A3E',
    dogCollar: '#EAB308',
    dogTag: '#FEF08A',
    dogFeatureDark: '#1F1915',

    tearOffCutStroke: '#9CA3AF',
    tearOffLabelFill: '#DF2415',
    tearOffPhoneFill: '#111111',

    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'high-vis-amber': {
    pageFill: '#FFFFFF',
    isInkSaver: false,
    topBannerFill: '#F2B705',
    topBannerStroke: null,
    topHeadlineFill: '#111111',
    topSubheadlineFill: '#1F1F1F',
    bannerAccentRule: '#111111',

    dogNameFill: '#111111',
    traitLabelFill: '#9A6700',
    traitValueFill: '#181818',
    dividerFill: '#F2B705',
    bodyTextFill: '#1F1F1F',

    rewardFill: '#111111',
    rewardStroke: null,
    rewardAmountFill: '#F2B705',
    rewardLabelFill: '#FFFFFF',

    bottomBannerFill: '#F2B705',
    bottomBannerStroke: null,
    contactPromptFill: '#1F1F1F',
    phoneFill: '#111111',

    photoFrameFill: '#F7F5EE',
    photoFrameStroke: '#E5E1D5',
    photoDashedStroke: '#A16207',
    photoHintFill: '#57534E',

    dogBackdropTop: '#EFECE3',
    dogBackdropFloor: '#DFD9C9',
    dogCoatMain: '#DCA352',
    dogCoatLight: '#F2D096',
    dogCoatEar: '#BF8436',
    dogCollar: '#18181B',
    dogTag: '#F2B705',
    dogFeatureDark: '#18181B',

    tearOffCutStroke: '#78716C',
    tearOffLabelFill: '#9A6700',
    tearOffPhoneFill: '#111111',

    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'classic-navy': {
    pageFill: '#FAF7F0',
    isInkSaver: false,
    topBannerFill: '#1B365D',
    topBannerStroke: null,
    topHeadlineFill: '#FFFFFF',
    topSubheadlineFill: '#E5D8BF',
    bannerAccentRule: '#B0893E',

    dogNameFill: '#1B365D',
    traitLabelFill: '#1B365D',
    traitValueFill: '#242E3D',
    dividerFill: '#B0893E',
    bodyTextFill: '#2A3444',

    rewardFill: '#1B365D',
    rewardStroke: null,
    rewardAmountFill: '#FAF7F0',
    rewardLabelFill: '#E4C88B',

    bottomBannerFill: '#1B365D',
    bottomBannerStroke: null,
    contactPromptFill: '#E5D8BF',
    phoneFill: '#FFFFFF',

    photoFrameFill: '#EFEAE0',
    photoFrameStroke: '#D5CBB8',
    photoDashedStroke: '#1B365D',
    photoHintFill: '#546175',

    dogBackdropTop: '#EAE4D8',
    dogBackdropFloor: '#DCD3C2',
    dogCoatMain: '#D9A258',
    dogCoatLight: '#F0CFA0',
    dogCoatEar: '#BC843D',
    dogCollar: '#B0893E',
    dogTag: '#FAF7F0',
    dogFeatureDark: '#1B2432',

    tearOffCutStroke: '#8B95A5',
    tearOffLabelFill: '#1B365D',
    tearOffPhoneFill: '#1B365D',

    displayFont: '"Times", Georgia, serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
};

export interface MissingDogFlyerCanvasProps {
  headline: string;
  subheadline: string;
  photoMode: PhotoMode;
  photoDataUrl: string;
  dogName: string;
  breed: string;
  color: string;
  collar: string;
  distinctiveMark: string;
  lastSeenNotes: string;
  showReward: boolean;
  rewardAmount: string;
  rewardLabel: string;
  contactPrompt: string;
  phoneNumber: string;
  showTearOffTabs: boolean;
  paper: PaperConfig;
  themeId: ThemeId;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

interface VectorDogPortraitProps {
  x: number;
  y: number;
  width: number;
  height: number;
  palette: FlyerPalette;
}

/**
 * Pure-vector flat-fill Golden Retriever portrait rendered strictly with basic SVG primitives
 * so it stays razor-sharp in both browser preview and svg2pdf.js export.
 */
function VectorDogPortrait({ x, y, width, height, palette }: VectorDogPortraitProps) {
  const floorH = Math.round(height * 0.28);
  const floorY = y + height - floorH;
  const cx = x + width / 2;
  const cy = y + height * 0.54;
  const scale = Math.min(width / 260, height / 340);

  return (
    <g>
      {/* Flat studio wall & floor backdrop */}
      <rect x={x} y={y} width={width} height={height} fill={palette.dogBackdropTop} />
      <rect x={x} y={floorY} width={width} height={floorH} fill={palette.dogBackdropFloor} />
      {/* Subtle architectural floorboards */}
      <line
        x1={x}
        y1={floorY}
        x2={x + width}
        y2={floorY}
        stroke={palette.dogCoatLight}
        strokeWidth={1}
      />
      <line
        x1={x}
        y1={floorY + floorH * 0.42}
        x2={x + width}
        y2={floorY + floorH * 0.42}
        stroke={palette.dogBackdropTop}
        strokeWidth={0.8}
      />
      <line
        x1={x}
        y1={floorY + floorH * 0.78}
        x2={x + width}
        y2={floorY + floorH * 0.78}
        stroke={palette.dogBackdropTop}
        strokeWidth={0.8}
      />

      {/* Centered scalable vector Golden Retriever */}
      <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
        {/* Soft flat shadow oval under seated dog */}
        <ellipse cx={0} cy={104} rx={86} ry={16} fill={palette.dogCoatEar} opacity={0.22} />

        {/* Body / Shoulders */}
        <path
          d="M -72 102 C -74 42, -52 2, 0 2 C 52 2, 74 42, 72 102 Z"
          fill={palette.dogCoatMain}
        />

        {/* Lighter chest fur ruff */}
        <path
          d="M -36 16 C -30 52, -16 84, 0 92 C 16 84, 30 52, 36 16 C 18 26, -18 26, -36 16 Z"
          fill={palette.dogCoatLight}
        />

        {/* Front paws resting forward */}
        <ellipse cx={-34} cy={100} rx={22} ry={11} fill={palette.dogCoatLight} />
        <ellipse cx={34} cy={100} rx={22} ry={11} fill={palette.dogCoatLight} />
        <line
          x1={-40}
          y1={96}
          x2={-40}
          y2={108}
          stroke={palette.dogCoatEar}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <line
          x1={-28}
          y1={96}
          x2={-28}
          y2={108}
          stroke={palette.dogCoatEar}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <line
          x1={28}
          y1={96}
          x2={28}
          y2={108}
          stroke={palette.dogCoatEar}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <line
          x1={40}
          y1={96}
          x2={40}
          y2={108}
          stroke={palette.dogCoatEar}
          strokeWidth={1.6}
          strokeLinecap="round"
        />

        {/* Collar band & round ID tag */}
        <path
          d="M -44 12 Q 0 32 44 12 L 48 26 Q 0 46 -48 26 Z"
          fill={palette.dogCollar}
        />
        <circle cx={0} cy={43} r={10.5} fill={palette.dogTag} stroke={palette.dogCollar} strokeWidth={2.2} />
        <circle cx={0} cy={32} r={2.5} fill={palette.dogTag} />

        {/* Floppy Retriever Ears */}
        <path
          d="M -52 -66 C -84 -54, -92 -4, -74 22 C -60 32, -44 16, -46 -14 Z"
          fill={palette.dogCoatEar}
        />
        <path
          d="M 52 -66 C 84 -54, 92 -4, 74 22 C 60 32, 44 16, 46 -14 Z"
          fill={palette.dogCoatEar}
        />

        {/* Head silhouette */}
        <path
          d="M -56 -48 C -58 -92, -32 -114, 0 -114 C 32 -114, 58 -92, 56 -48 C 56 -10, 34 16, 0 16 C -34 16, -56 -10, -56 -48 Z"
          fill={palette.dogCoatMain}
        />

        {/* Soft lighter brow & muzzle highlight */}
        <ellipse cx={0} cy={-26} rx={36} ry={30} fill={palette.dogCoatLight} />
        <ellipse cx={0} cy={-74} rx={24} ry={18} fill={palette.dogCoatLight} opacity={0.45} />

        {/* Expressive Eyes */}
        <circle cx={-23} cy={-58} r={7.2} fill={palette.dogFeatureDark} />
        <circle cx={23} cy={-58} r={7.2} fill={palette.dogFeatureDark} />
        <circle cx={-25} cy={-60.5} r={2.3} fill="#FFFFFF" />
        <circle cx={21} cy={-60.5} r={2.3} fill="#FFFFFF" />

        {/* Gentle eyebrow accents */}
        <path
          d="M -33 -74 Q -22 -79 -13 -73"
          fill="none"
          stroke={palette.dogCoatEar}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <path
          d="M 13 -73 Q 22 -79 33 -74"
          fill="none"
          stroke={palette.dogCoatEar}
          strokeWidth={3}
          strokeLinecap="round"
        />

        {/* Nose */}
        <path
          d="M -15 -34 C -15 -42, 15 -42, 15 -34 C 15 -24, 6 -18, 0 -18 C -6 -18, -15 -24, -15 -34 Z"
          fill={palette.dogFeatureDark}
        />
        <ellipse cx={-4} cy={-35} rx={4.5} ry={2} fill="#FFFFFF" opacity={0.35} />

        {/* Mouth / gentle expression */}
        <line
          x1={0}
          y1={-18}
          x2={0}
          y2={-8}
          stroke={palette.dogFeatureDark}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
        <path
          d="M -17 -10 Q -8 0 0 -8 Q 8 0 17 -10"
          fill="none"
          stroke={palette.dogFeatureDark}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {palette.photoFrameStroke ? (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          fill="none"
          stroke={palette.photoFrameStroke}
          strokeWidth={1.2}
        />
      ) : null}
    </g>
  );
}

interface BlankPhotoFrameProps {
  x: number;
  y: number;
  width: number;
  height: number;
  palette: FlyerPalette;
}

/**
 * Print-ready dashed placeholder box for users who want to tape a physical 4x6 photo onto the flyer.
 */
function BlankPhotoFrame({ x, y, width, height, palette }: BlankPhotoFrameProps) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const inset = 14;
  const cornerLen = 16;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={palette.photoFrameFill}
        stroke={palette.photoDashedStroke}
        strokeWidth={1.5}
        strokeDasharray="6 5"
      />

      {/* Four inner corner photo-mount guides */}
      <polyline
        points={`${x + inset},${y + inset + cornerLen} ${x + inset},${y + inset} ${x + inset + cornerLen},${y + inset}`}
        fill="none"
        stroke={palette.photoDashedStroke}
        strokeWidth={1.5}
      />
      <polyline
        points={`${x + width - inset - cornerLen},${y + inset} ${x + width - inset},${y + inset} ${x + width - inset},${y + inset + cornerLen}`}
        fill="none"
        stroke={palette.photoDashedStroke}
        strokeWidth={1.5}
      />
      <polyline
        points={`${x + inset},${y + height - inset - cornerLen} ${x + inset},${y + height - inset} ${x + inset + cornerLen},${y + height - inset}`}
        fill="none"
        stroke={palette.photoDashedStroke}
        strokeWidth={1.5}
      />
      <polyline
        points={`${x + width - inset - cornerLen},${y + height - inset} ${x + width - inset},${y + height - inset} ${x + width - inset},${y + height - inset - cornerLen}`}
        fill="none"
        stroke={palette.photoDashedStroke}
        strokeWidth={1.5}
      />

      {/* Minimal pure-vector camera icon */}
      <g transform={`translate(${cx} ${cy - 24})`}>
        <rect
          x={-22}
          y={-14}
          width={44}
          height={30}
          rx={4}
          fill="none"
          stroke={palette.photoHintFill}
          strokeWidth={1.8}
        />
        <path
          d="M -11 -14 L -7 -21 L 7 -21 L 11 -14"
          fill="none"
          stroke={palette.photoHintFill}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <circle
          cx={0}
          cy={1}
          r={8}
          fill="none"
          stroke={palette.photoHintFill}
          strokeWidth={1.8}
        />
      </g>

      <text
        x={cx}
        y={cy + 16}
        fill={palette.photoHintFill}
        fontFamily={palette.bodyFont}
        fontSize={12}
        fontWeight={700}
        letterSpacing={0.8}
        textAnchor="middle"
        dominantBaseline="alphabetic"
      >
        ATTACH PHOTO HERE
      </text>
      <text
        x={cx}
        y={cy + 34}
        fill={palette.photoHintFill}
        fontFamily={palette.bodyFont}
        fontSize={10}
        fontWeight={400}
        textAnchor="middle"
        dominantBaseline="alphabetic"
      >
        Tape or glue a printed snapshot
      </text>
    </g>
  );
}

export function MissingDogFlyerCanvas({
  headline,
  subheadline,
  photoMode,
  photoDataUrl,
  dogName,
  breed,
  color,
  collar,
  distinctiveMark,
  lastSeenNotes,
  showReward,
  rewardAmount,
  rewardLabel,
  contactPrompt,
  phoneNumber,
  showTearOffTabs,
  paper,
  themeId,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: MissingDogFlyerCanvasProps) {
  const palette = FLYER_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const geom = computeFlyerGeometry(paper, showTearOffTabs);
  const aspectClass =
    paper.id === 'a4' ? 'aspect-[595.28/841.89]' : 'aspect-[612/792]';

  // Normalized uppercase display strings matching poster hierarchy
  const displayHeadline = (headline.trim() || 'MISSING DOG').toUpperCase();
  const displaySubheadline = subheadline.trim().toUpperCase();
  const displayDogName = (dogName.trim() || 'GUILLERMO').toUpperCase();
  const displayContactPrompt = (
    contactPrompt.trim() || 'CALL OR TEXT WITH ANY INFORMATION'
  ).toUpperCase();
  const displayPhone = phoneNumber.trim() || '123-456-7890';
  const displayRewardAmount = rewardAmount.trim() || '$200';
  const displayRewardLabel = (rewardLabel.trim() || 'REWARD').toUpperCase();

  // Fit large display text cleanly inside safe print widths
  const headlineSize = fitFontSize(
    displayHeadline,
    geom.innerW - 8,
    geom.headlineMaxFontSize,
    28,
    true,
    1.2
  );
  const subheadlineSize = fitFontSize(
    displaySubheadline,
    geom.innerW - 12,
    geom.subheadlineMaxFontSize,
    9.5,
    true,
    0.8
  );
  const contactPromptSize = fitFontSize(
    displayContactPrompt,
    geom.innerW - 12,
    geom.contactPromptMaxFontSize,
    9.5,
    true,
    0.7
  );
  const phoneSize = fitFontSize(
    displayPhone,
    geom.innerW - 8,
    geom.phoneMaxFontSize,
    24,
    true,
    1.0
  );

  // Right column layout calculation (top-to-bottom flow without collisions)
  const dogNameSize = fitFontSize(displayDogName, geom.infoW, 33, 18, true, 0.4);
  const dogNameY = geom.infoY + Math.round(dogNameSize * 0.82);

  const traitItems = [
    { label: 'Breed:', value: breed.trim() },
    { label: 'Color:', value: color.trim() },
    { label: 'Collar:', value: collar.trim() },
    { label: 'Details:', value: distinctiveMark.trim() },
  ].filter((item) => item.value.length > 0);

  const traitFontSize = showTearOffTabs ? 12 : 13;
  const traitRowStep = showTearOffTabs ? 17.5 : 19.5;
  const traitsStartY = dogNameY + (showTearOffTabs ? 21 : 26);

  // Compute wrapped trait rows (supports long trait values gracefully)
  interface RenderedTraitRow {
    label: string | null;
    value: string;
    y: number;
  }
  const traitRows: RenderedTraitRow[] = [];
  let cursorY = traitsStartY;
  traitItems.forEach((item) => {
    const labelStr = `${item.label} `;
    const labelWidth = labelStr.length * traitFontSize * 0.57;
    const firstLineMaxW = Math.max(60, geom.infoW - labelWidth);
    const wrappedVal = wrapSvgText(item.value, firstLineMaxW, traitFontSize, 2, false);
    if (wrappedVal.length === 0) {
      return;
    }
    traitRows.push({
      label: item.label,
      value: wrappedVal[0],
      y: cursorY,
    });
    cursorY += traitRowStep;
    if (wrappedVal.length > 1) {
      traitRows.push({
        label: null,
        value: wrappedVal[1],
        y: cursorY - 2,
      });
      cursorY += traitRowStep - 2;
    }
  });

  const dividerY = (traitRows.length > 0 ? cursorY + 4 : dogNameY + 18);
  const dividerH = 5;

  const notesFontSize = showTearOffTabs ? 11.8 : 13;
  const notesLineH = showTearOffTabs ? 16.5 : 19;
  const notesStartY = dividerY + dividerH + (showTearOffTabs ? 20 : 25);
  const notesBottomLimit = showReward ? geom.rewardY - 14 : geom.bodyBottom - 4;
  const availableNotesH = Math.max(0, notesBottomLimit - (notesStartY - notesFontSize));
  const maxNoteLines = Math.max(1, Math.floor(availableNotesH / notesLineH));
  const noteLines = wrapSvgText(
    lastSeenNotes.trim(),
    geom.infoW,
    notesFontSize,
    maxNoteLines,
    false
  );

  // Reward callout typography fitting
  const rewardPadX = 16;
  const rewardAmountSize = fitFontSize(
    displayRewardAmount,
    geom.infoW - rewardPadX * 2,
    showTearOffTabs ? 36 : 44,
    20,
    true,
    0.5
  );
  const rewardLabelSize = fitFontSize(
    displayRewardLabel,
    geom.infoW - rewardPadX * 2,
    showTearOffTabs ? 20 : 25,
    13,
    true,
    0.8
  );

  const rewardCenterX = geom.infoX + geom.infoW / 2;
  const rewardAmountY =
    geom.rewardY + geom.rewardH * 0.48 + (rewardAmountSize * 0.16);
  const rewardLabelY =
    geom.rewardY + geom.rewardH * 0.8 + (rewardLabelSize * 0.08);

  // Tear-off strip text fitting
  const stripMaxTextW = Math.max(50, geom.tearOffH - 18);
  const stripNameText = truncateToWidth(
    `MISSING: ${displayDogName}`,
    stripMaxTextW,
    7.5,
    true,
    0.3
  );
  const stripPhoneSize = fitFontSize(displayPhone, stripMaxTextW, 10.5, 7, true, 0.2);

  const hasUploadedPhoto = photoMode === 'upload' && Boolean(photoDataUrl);

  return (
    <div
      className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
    >
      <svg
        ref={(el) => onRegisterSvg(0, el)}
        xmlns="http://www.w3.org/2000/svg"
        width={geom.widthPt}
        height={geom.heightPt}
        viewBox={`0 0 ${geom.widthPt} ${geom.heightPt}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-auto block"
        role="img"
        aria-label={`${displayHeadline} flyer for ${displayDogName}`}
      >
        {/* Full-sheet flat background */}
        <rect
          x={0}
          y={0}
          width={geom.widthPt}
          height={geom.heightPt}
          fill={palette.pageFill}
        />

        {/* TOP URGENT BANNER */}
        {palette.isInkSaver ? (
          <g>
            {/* High-contrast ink-saving top structural rule bars */}
            <rect
              x={geom.innerX}
              y={geom.marginPt}
              width={geom.innerW}
              height={5.5}
              fill={palette.topBannerStroke ?? '#111111'}
            />
            <rect
              x={geom.innerX}
              y={geom.topBannerH - 3}
              width={geom.innerW}
              height={3}
              fill={palette.topBannerStroke ?? '#111111'}
            />
          </g>
        ) : (
          <g>
            <rect
              x={0}
              y={0}
              width={geom.widthPt}
              height={geom.topBannerH}
              fill={palette.topBannerFill ?? '#DF2415'}
            />
            {palette.bannerAccentRule ? (
              <rect
                x={0}
                y={geom.topBannerH - 4}
                width={geom.widthPt}
                height={4}
                fill={palette.bannerAccentRule}
              />
            ) : null}
          </g>
        )}

        <text
          x={geom.centerX}
          y={geom.headlineY}
          fill={palette.topHeadlineFill}
          fontFamily={palette.displayFont}
          fontSize={headlineSize}
          fontWeight={700}
          letterSpacing={1.2}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          {displayHeadline}
        </text>

        {displaySubheadline ? (
          <text
            x={geom.centerX}
            y={geom.subheadlineY}
            fill={palette.topSubheadlineFill}
            fontFamily={palette.bodyFont}
            fontSize={subheadlineSize}
            fontWeight={700}
            letterSpacing={0.8}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            {displaySubheadline}
          </text>
        ) : null}

        {/* LEFT COLUMN: PHOTO SLOT (Uploaded Photo / Vector Dog / Blank Paste Frame) */}
        {photoMode === 'blank' ? (
          <BlankPhotoFrame
            x={geom.photoX}
            y={geom.photoY}
            width={geom.photoW}
            height={geom.photoH}
            palette={palette}
          />
        ) : hasUploadedPhoto ? (
          <g>
            <rect
              x={geom.photoX}
              y={geom.photoY}
              width={geom.photoW}
              height={geom.photoH}
              fill={palette.photoFrameFill}
            />
            <image
              href={photoDataUrl}
              x={geom.photoX}
              y={geom.photoY}
              width={geom.photoW}
              height={geom.photoH}
              preserveAspectRatio="none"
            />
            {palette.photoFrameStroke ? (
              <rect
                x={geom.photoX}
                y={geom.photoY}
                width={geom.photoW}
                height={geom.photoH}
                fill="none"
                stroke={palette.photoFrameStroke}
                strokeWidth={1.2}
              />
            ) : null}
          </g>
        ) : (
          <VectorDogPortrait
            x={geom.photoX}
            y={geom.photoY}
            width={geom.photoW}
            height={geom.photoH}
            palette={palette}
          />
        )}

        {/* RIGHT COLUMN: PET NAME, TRAITS, ACCENT RULE, LAST-SEEN NOTES, REWARD */}
        <g>
          {/* Dog Name */}
          <text
            x={geom.infoX}
            y={dogNameY}
            fill={palette.dogNameFill}
            fontFamily={palette.displayFont}
            fontSize={dogNameSize}
            fontWeight={700}
            letterSpacing={0.4}
            dominantBaseline="alphabetic"
          >
            {displayDogName}
          </text>

          {/* Key Traits */}
          {traitRows.map((row, idx) => (
            <text
              key={idx}
              x={geom.infoX}
              y={row.y}
              fill={palette.traitValueFill}
              fontFamily={palette.bodyFont}
              fontSize={traitFontSize}
              fontWeight={400}
              dominantBaseline="alphabetic"
            >
              {row.label ? (
                <tspan fill={palette.traitLabelFill} fontWeight={700}>
                  {`${row.label} `}
                </tspan>
              ) : null}
              <tspan fill={palette.traitValueFill} fontWeight={400}>
                {row.value}
              </tspan>
            </text>
          ))}

          {/* Signature Horizontal Accent Bar */}
          <rect
            x={geom.infoX}
            y={dividerY}
            width={geom.infoW}
            height={dividerH}
            fill={palette.dividerFill}
          />

          {/* Last Seen Narrative */}
          {noteLines.length > 0 ? (
            <text
              x={geom.infoX}
              y={notesStartY}
              fill={palette.bodyTextFill}
              fontFamily={palette.bodyFont}
              fontSize={notesFontSize}
              fontWeight={400}
              dominantBaseline="alphabetic"
            >
              {noteLines.map((line, index) => (
                <tspan
                  key={index}
                  x={geom.infoX}
                  dy={index === 0 ? 0 : notesLineH}
                >
                  {line}
                </tspan>
              ))}
            </text>
          ) : null}

          {/* High-Contrast Reward Box */}
          {showReward ? (
            <g>
              <rect
                x={geom.infoX}
                y={geom.rewardY}
                width={geom.infoW}
                height={geom.rewardH}
                fill={palette.rewardFill}
                stroke={palette.rewardStroke ?? 'none'}
                strokeWidth={palette.rewardStroke ? 3.5 : 0}
              />
              {palette.isInkSaver ? (
                <rect
                  x={geom.infoX + 5}
                  y={geom.rewardY + 5}
                  width={geom.infoW - 10}
                  height={geom.rewardH - 10}
                  fill="none"
                  stroke="#111111"
                  strokeWidth={0.9}
                />
              ) : null}
              <text
                x={rewardCenterX}
                y={rewardAmountY}
                fill={palette.rewardAmountFill}
                fontFamily={palette.displayFont}
                fontSize={rewardAmountSize}
                fontWeight={700}
                letterSpacing={0.5}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayRewardAmount}
              </text>
              <text
                x={rewardCenterX}
                y={rewardLabelY}
                fill={palette.rewardLabelFill}
                fontFamily={palette.displayFont}
                fontSize={rewardLabelSize}
                fontWeight={700}
                letterSpacing={0.8}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayRewardLabel}
              </text>
            </g>
          ) : null}
        </g>

        {/* BOTTOM CONTACT BANNER */}
        {palette.isInkSaver ? (
          <g>
            <rect
              x={geom.innerX}
              y={geom.bottomBannerY}
              width={geom.innerW}
              height={4}
              fill={palette.bottomBannerStroke ?? '#111111'}
            />
            {!geom.tearOffEnabled ? (
              <rect
                x={geom.innerX}
                y={geom.heightPt - geom.marginPt + 6}
                width={geom.innerW}
                height={2}
                fill={palette.bottomBannerStroke ?? '#111111'}
              />
            ) : null}
          </g>
        ) : (
          <g>
            <rect
              x={0}
              y={geom.bottomBannerY}
              width={geom.widthPt}
              height={geom.bottomBannerH}
              fill={palette.bottomBannerFill ?? '#DF2415'}
            />
            {palette.bannerAccentRule ? (
              <rect
                x={0}
                y={geom.bottomBannerY}
                width={geom.widthPt}
                height={4}
                fill={palette.bannerAccentRule}
              />
            ) : null}
          </g>
        )}

        <text
          x={geom.centerX}
          y={geom.contactPromptY}
          fill={palette.contactPromptFill}
          fontFamily={palette.bodyFont}
          fontSize={contactPromptSize}
          fontWeight={700}
          letterSpacing={0.7}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          {displayContactPrompt}
        </text>

        <text
          x={geom.centerX}
          y={geom.phoneY}
          fill={palette.phoneFill}
          fontFamily={palette.displayFont}
          fontSize={phoneSize}
          fontWeight={700}
          letterSpacing={1.0}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          {displayPhone}
        </text>

        {/* OPTIONAL BOTTOM TEAR-OFF CONTACT TABS */}
        {geom.tearOffEnabled ? (
          <g>
            {/* Clean background behind tear-off tabs */}
            <rect
              x={0}
              y={geom.tearOffY}
              width={geom.widthPt}
              height={geom.tearOffH}
              fill={palette.pageFill}
            />

            {/* Horizontal dashed cut line */}
            <line
              x1={geom.innerX}
              y1={geom.tearOffY + 1}
              x2={geom.innerX + geom.innerW}
              y2={geom.tearOffY + 1}
              stroke={palette.tearOffCutStroke}
              strokeWidth={1}
              strokeDasharray="4 3"
            />

            {/* Minimal vector scissors icon at left cut edge */}
            <g transform={`translate(${geom.innerX - 16} ${geom.tearOffY + 1})`}>
              <circle
                cx={-4}
                cy={-3.5}
                r={2.5}
                fill="none"
                stroke={palette.tearOffCutStroke}
                strokeWidth={1.1}
              />
              <circle
                cx={-4}
                cy={3.5}
                r={2.5}
                fill="none"
                stroke={palette.tearOffCutStroke}
                strokeWidth={1.1}
              />
              <line
                x1={-1.5}
                y1={-2.5}
                x2={8}
                y2={3}
                stroke={palette.tearOffCutStroke}
                strokeWidth={1.1}
              />
              <line
                x1={-1.5}
                y1={2.5}
                x2={8}
                y2={-3}
                stroke={palette.tearOffCutStroke}
                strokeWidth={1.1}
              />
            </g>

            {/* 7 vertical strips */}
            {Array.from({ length: geom.tearOffCount }, (_, idx) => {
              const stripX = geom.innerX + idx * geom.tearOffStripW;
              const stripCenterX = stripX + geom.tearOffStripW / 2;
              const stripCenterY = geom.tearOffY + geom.tearOffH / 2 + 2;

              return (
                <g key={idx}>
                  {idx > 0 ? (
                    <line
                      x1={stripX}
                      y1={geom.tearOffY + 1}
                      x2={stripX}
                      y2={geom.heightPt - 8}
                      stroke={palette.tearOffCutStroke}
                      strokeWidth={0.9}
                      strokeDasharray="4 3"
                    />
                  ) : null}

                  <g transform={`rotate(-90 ${stripCenterX} ${stripCenterY})`}>
                    <text
                      x={stripCenterX}
                      y={stripCenterY - 6}
                      fill={palette.tearOffLabelFill}
                      fontFamily={palette.bodyFont}
                      fontSize={7.5}
                      fontWeight={700}
                      letterSpacing={0.3}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {stripNameText}
                    </text>
                    <text
                      x={stripCenterX}
                      y={stripCenterY + 8.5}
                      fill={palette.tearOffPhoneFill}
                      fontFamily={palette.displayFont}
                      fontSize={stripPhoneSize}
                      fontWeight={700}
                      letterSpacing={0.2}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {displayPhone}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        ) : null}

        {/* CONDITIONAL FREE-TIER WATERMARK (Ink Saver Free theme only, never on Pro) */}
        {showFreeWatermark ? (
          <text
            x={geom.centerX}
            y={geom.watermarkY}
            fill="#8A8A8A"
            fontFamily={palette.bodyFont}
            fontSize={7.5}
            fontWeight={400}
            letterSpacing={0.4}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            PrintReadyTool.com
          </text>
        ) : null}
      </svg>
    </div>
  );
}
