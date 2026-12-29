import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Download,
  ImagePlus,
  Loader2,
  Lock,
  Trash2,
} from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import {
  MissingDogFlyerCanvas,
  THEME_OPTIONS,
} from './components/MissingDogFlyerCanvas';
import type {
  HostContext,
  HostTier,
  PaperSize,
  PhotoCrop,
  PhotoMode,
  ThemeId,
  ToastNotice,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  EXPORT_FALLBACK_TIMEOUT_MS,
  PAPER_CONFIGS,
  createExportRequestId,
  exportSvgStream,
  formatBytes,
  hasReceivedHostInit,
  isStandaloneWindow,
  subscribeExportComplete,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';
import { computeFlyerGeometry } from './utils/flyerLayout';
import { cropPhotoToFrame, readPhotoFileAsDataUrl } from './utils/photoCrop';

interface MissingDogFormState extends Record<string, unknown> {
  headline: string;
  subheadline: string;
  photoMode: PhotoMode;
  photoCrop: PhotoCrop;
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
  paperSize: PaperSize;
  themeId: ThemeId;
}

const TOOL_SLUG = 'missing-dog-flyer-maker';
const FORM_STORAGE_KEY = buildStorageKey(TOOL_SLUG, 1);
const PHOTO_STORAGE_KEY = `printready:${TOOL_SLUG}:photo:v1`;
const MAX_PERSISTED_PHOTO_CHARS = 650_000;
const SHEET_PAGE_COUNT = 1;

const DEFAULT_FORM_STATE: MissingDogFormState = {
  headline: 'MISSING DOG',
  subheadline: 'A CRY FOR HELP FOR OUR FURRY FRIEND.',
  photoMode: 'vector',
  photoCrop: 'center',
  dogName: 'Guillermo',
  breed: 'Labrador',
  color: 'Golden brown',
  collar: 'Yellow',
  distinctiveMark: '',
  lastSeenNotes:
    'Guillermo has been missing since January 4, 2026 and was last seen at Oakridge Park.',
  showReward: true,
  rewardAmount: '$200',
  rewardLabel: 'REWARD',
  contactPrompt: 'CALL OR TEXT WITH ANY INFORMATION',
  phoneNumber: '123-456-7890',
  showTearOffTabs: false,
  paperSize: 'letter',
  themeId: 'ink-saver',
};

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_PHOTO_MODES = new Set<PhotoMode>(['vector', 'upload', 'blank']);
const VALID_PHOTO_CROPS = new Set<PhotoCrop>(['top', 'center', 'bottom']);

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: MissingDogFormState
): MissingDogFormState {
  const readStr = (key: keyof MissingDogFormState, maxLen: number): string => {
    const val = raw[key];
    return typeof val === 'string' ? val.slice(0, maxLen) : String(defaults[key]);
  };

  const photoMode: PhotoMode =
    typeof raw.photoMode === 'string' && VALID_PHOTO_MODES.has(raw.photoMode as PhotoMode)
      ? (raw.photoMode as PhotoMode)
      : defaults.photoMode;

  const photoCrop: PhotoCrop =
    typeof raw.photoCrop === 'string' && VALID_PHOTO_CROPS.has(raw.photoCrop as PhotoCrop)
      ? (raw.photoCrop as PhotoCrop)
      : defaults.photoCrop;

  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;

  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  return {
    headline: readStr('headline', 28),
    subheadline: readStr('subheadline', 64),
    photoMode,
    photoCrop,
    dogName: readStr('dogName', 24),
    breed: readStr('breed', 34),
    color: readStr('color', 34),
    collar: readStr('collar', 34),
    distinctiveMark: readStr('distinctiveMark', 44),
    lastSeenNotes: readStr('lastSeenNotes', 220),
    showReward: typeof raw.showReward === 'boolean' ? raw.showReward : defaults.showReward,
    rewardAmount: readStr('rewardAmount', 14),
    rewardLabel: readStr('rewardLabel', 16),
    contactPrompt: readStr('contactPrompt', 52),
    phoneNumber: readStr('phoneNumber', 24),
    showTearOffTabs:
      typeof raw.showTearOffTabs === 'boolean'
        ? raw.showTearOffTabs
        : defaults.showTearOffTabs,
    paperSize,
    themeId,
  };
}

function loadPersistedPhoto(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    const raw = window.localStorage.getItem(PHOTO_STORAGE_KEY);
    if (
      typeof raw === 'string' &&
      raw.startsWith('data:image/jpeg;base64,') &&
      raw.length <= MAX_PERSISTED_PHOTO_CHARS
    ) {
      return raw;
    }
    return '';
  } catch {
    return '';
  }
}

function savePersistedPhoto(dataUrl: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (!dataUrl) {
      window.localStorage.removeItem(PHOTO_STORAGE_KEY);
      return;
    }
    if (dataUrl.length <= MAX_PERSISTED_PHOTO_CHARS) {
      window.localStorage.setItem(PHOTO_STORAGE_KEY, dataUrl);
    }
  } catch {
    // Ignore storage quota or sandbox security errors; text drafts stay intact
  }
}

function toSafeFilename(dogName: string): string {
  const slug = dogName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  if (!slug) {
    return `${TOOL_SLUG}.pdf`;
  }
  return `missing-dog-${slug}-flyer.pdf`;
}

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors';

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    headline,
    subheadline,
    photoMode,
    photoCrop,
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
    paperSize,
    themeId,
  } = formState;

  const [photoDataUrl, setPhotoDataUrl] = useState<string>(() => loadPersistedPhoto());
  const [rawPhotoSource, setRawPhotoSource] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  const pageCount = SHEET_PAGE_COUNT;

  const updateFormField = useCallback(
    <K extends keyof MissingDogFormState>(field: K, value: MissingDogFormState[K]) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isExportingRef = useRef(false);
  const activeExportRef = useRef<{
    requestId: string;
    filename: string;
    pageCount: number;
    paperLabel: string;
  } | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const afterPrintCleanupRef = useRef<(() => void) | null>(null);

  const paper = PAPER_CONFIGS[paperSize];
  const flyerGeometry = useMemo(
    () => computeFlyerGeometry(paper, showTearOffTabs),
    [paper, showTearOffTabs]
  );

  const clearExportPending = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    if (exportRafRef.current !== null) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (afterPrintCleanupRef.current) {
      afterPrintCleanupRef.current();
      afterPrintCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      clearExportPending();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearExportPending]);

  // Persist cropped photo data URI cleanly without risking text-draft storage quota
  useEffect(() => {
    savePersistedPhoto(photoDataUrl);
  }, [photoDataUrl]);

  // Re-crop from in-memory original whenever crop alignment, paper size, or tear-off layout changes
  useEffect(() => {
    if (!rawPhotoSource) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const nextCropped = await cropPhotoToFrame(
          rawPhotoSource,
          flyerGeometry.photoAspect,
          photoCrop
        );
        if (!cancelled) {
          setPhotoDataUrl(nextCropped);
        }
      } catch {
        // Keep last valid cropped image if re-crop fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [rawPhotoSource, flyerGeometry.photoAspect, photoCrop]);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const finishExport = useCallback(
    (notice?: Omit<ToastNotice, 'id'>) => {
      clearExportPending();
      activeExportRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);
      if (notice) {
        showToast(notice);
      }
    },
    [clearExportPending, showToast]
  );

  useEffect(() => {
    return subscribeExportComplete((event) => {
      if (!isExportingRef.current) {
        return;
      }
      const active = activeExportRef.current;
      if (event.requestId && active?.requestId && event.requestId !== active.requestId) {
        return;
      }

      if (event.status === 'error') {
        finishExport({
          tone: 'error',
          title: 'PDF export failed',
          detail:
            event.message ?? 'Unable to generate your vector PDF. Please try again.',
        });
        return;
      }

      if (event.status === 'cancelled') {
        finishExport(
          event.message
            ? {
                tone: 'info',
                title: 'Export cancelled',
                detail: event.message,
              }
            : undefined
        );
        return;
      }

      const pageWord = active?.pageCount === 1 ? 'page' : 'pages';
      finishExport({
        tone: 'success',
        title: 'Vector PDF downloaded',
        detail:
          event.message ??
          (active
            ? `${active.filename} · ${active.pageCount} ${pageWord} · ${active.paperLabel}`
            : 'Your vector PDF is ready.'),
      });
    });
  }, [finishExport]);

  const handleRegisterSvg = useCallback((pageIndex: number, el: SVGSVGElement | null) => {
    svgRefs.current[pageIndex] = el;
  }, []);

  const handlePhotoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = '';
    if (!file) {
      return;
    }

    setIsProcessingPhoto(true);
    try {
      const rawUrl = await readPhotoFileAsDataUrl(file);
      const croppedUrl = await cropPhotoToFrame(
        rawUrl,
        flyerGeometry.photoAspect,
        photoCrop
      );
      setRawPhotoSource(rawUrl);
      setPhotoDataUrl(croppedUrl);
      setUploadedFileName(file.name);
      updateFormField('photoMode', 'upload');
      showToast({
        tone: 'success',
        title: 'Dog photo added',
        detail: 'Auto-cropped to fit the portrait flyer frame cleanly for PDF print.',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load the selected photo.';
      showToast({
        tone: 'error',
        title: 'Photo upload failed',
        detail: message,
      });
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setRawPhotoSource('');
    setPhotoDataUrl('');
    setUploadedFileName('');
    savePersistedPhoto('');
    if (photoMode === 'upload') {
      updateFormField('photoMode', 'vector');
    }
    showToast({
      tone: 'info',
      title: 'Photo removed',
      detail: 'Switched back to the vector dog illustration fallback.',
    });
  };

  const handleReset = useCallback(() => {
    setFormState(DEFAULT_FORM_STATE);
    setRawPhotoSource('');
    setPhotoDataUrl('');
    setUploadedFileName('');
    savePersistedPhoto('');
    showToast({
      tone: 'info',
      title: 'Flyer reset',
      detail: 'Restored default sample flyer details, US Letter size, and Ink Saver theme.',
    });
  }, [setFormState, showToast]);

  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    if (isExportingRef.current) {
      return;
    }

    const requestId = createExportRequestId();
    const filename = toSafeFilename(dogName);
    const activePaper = paper;
    const isProTheme = activeTheme.isPro;

    isExportingRef.current = true;
    setIsExporting(true);
    activeExportRef.current = {
      requestId,
      filename,
      pageCount,
      paperLabel: activePaper.shortLabel,
    };

    exportRafRef.current = window.requestAnimationFrame(() => {
      exportRafRef.current = window.requestAnimationFrame(() => {
        exportRafRef.current = null;
        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        let result;
        try {
          const activeRefs = svgRefs.current.slice(0, pageCount);
          result = exportSvgStream(activeRefs, {
            pageSize: activePaper.id,
            widthPt: activePaper.widthPt,
            heightPt: activePaper.heightPt,
            filename,
            isProTheme,
            requestId,
          });
        } catch {
          finishExport({
            tone: 'error',
            title: 'PDF export failed',
            detail: 'Unable to serialize vector sheets for export. Please try again.',
          });
          return;
        }

        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        if (result.pageCount === 0) {
          finishExport({
            tone: 'error',
            title: 'No printable vector sheets found',
            detail: 'Unable to serialize SVG stream from the preview stage.',
          });
          return;
        }

        const sizeLabel = formatBytes(result.totalBytes);
        const proFlag = isProTheme ? 'Pro theme' : 'Free theme';
        const pageWord = result.pageCount === 1 ? 'page' : 'pages';

        const shouldUseDevPdfDownload =
          import.meta.env.DEV &&
          (result.mode === 'standalone' ||
            (result.mode === 'iframe' && !hasReceivedHostInit()));

        if (import.meta.env.DEV && shouldUseDevPdfDownload) {
          void (async () => {
            try {
              const { exportDevVectorPdf } = await import('./utils/devPdfExport');
              const pdfResult = await exportDevVectorPdf(result.payload);
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'success',
                title: 'Vector PDF downloaded',
                detail: `${pdfResult.filename} · ${pdfResult.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${formatBytes(pdfResult.pdfBytes)}`,
              });
            } catch {
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'error',
                title: 'PDF export failed',
                detail: 'Unable to compile your vector PDF in dev mode. Please try again.',
              });
            }
          })();
          return;
        }

        if (result.mode === 'standalone') {
          const completeStandalone = () => {
            finishExport({
              tone: 'success',
              title: 'Vector SVG stream generated',
              detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${proFlag} · ${sizeLabel}`,
            });
          };

          const handleAfterPrint = () => {
            completeStandalone();
          };
          window.addEventListener('afterprint', handleAfterPrint, { once: true });
          afterPrintCleanupRef.current = () => {
            window.removeEventListener('afterprint', handleAfterPrint);
          };

          if (typeof window.print === 'function') {
            window.print();
          }

          exportTimerRef.current = window.setTimeout(() => {
            completeStandalone();
          }, 500);
          return;
        }

        const bridgeTitle =
          result.mode === 'iframe'
            ? 'Sent to PrintReady host'
            : result.mode === 'android'
              ? 'Sent to Android print bridge'
              : 'Sent to iOS print bridge';

        exportTimerRef.current = window.setTimeout(() => {
          finishExport({
            tone: 'info',
            title: bridgeTitle,
            detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${sizeLabel}`,
          });
        }, EXPORT_FALLBACK_TIMEOUT_MS);
      });
    });
  };

  const headerActions = (
    <>
      <span className="text-xs font-medium text-slate-500 sm:hidden">Paper Size</span>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {showDevTierToggle ? (
          <div
            role="group"
            aria-label="Simulate host tier"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
          >
            {(['free', 'pro'] as const).map((tierValue) => {
              const active = effectiveTier === tierValue;
              return (
                <button
                  key={tierValue}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevTierOverride(tierValue)}
                  className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tierValue}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Paper Size Selector (top bar across desktop & mobile) */}
        <div
          role="group"
          aria-label="Paper size"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
            const cfg = PAPER_CONFIGS[sizeKey];
            const isSelected = paperSize === sizeKey;
            return (
              <button
                key={sizeKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('paperSize', sizeKey)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      disabled={isExporting}
      aria-busy={isExporting}
      className="w-full lg:w-auto lg:min-w-[204px] min-h-[42px] lg:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 disabled:bg-slate-900/75 disabled:text-white/90 disabled:hover:bg-slate-900/75 disabled:cursor-not-allowed shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 text-slate-200 shrink-0 animate-spin" aria-hidden="true" />
      ) : showProLock ? (
        <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
      )}
      <span className="truncate">
        {isExporting ? 'Generating PDF...' : 'Download Vector PDF'}
      </span>
    </button>
  );

  const controls = (
    <>
      {/* 1. Flyer Headline & Photo */}
      <section aria-labelledby="section-headline-photo" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-headline-photo" className="text-xs font-semibold text-slate-900">
            1. Flyer Headline &amp; Photo
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="flyer-headline" className="text-xs font-medium text-slate-700">
              Headline
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {headline.length}/28
            </span>
          </div>
          <input
            id="flyer-headline"
            type="text"
            value={headline}
            maxLength={28}
            onChange={(e) => updateFormField('headline', e.target.value)}
            placeholder="MISSING DOG"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="flyer-subheadline" className="text-xs font-medium text-slate-700">
              Subtitle
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {subheadline.length}/64
            </span>
          </div>
          <input
            id="flyer-subheadline"
            type="text"
            value={subheadline}
            maxLength={64}
            onChange={(e) => updateFormField('subheadline', e.target.value)}
            placeholder="A CRY FOR HELP FOR OUR FURRY FRIEND."
            className={INPUT_CLASS}
          />
        </div>

        {/* Photo Slot Mode Selector */}
        <div className="space-y-2 pt-0.5">
          <span className="text-xs font-medium text-slate-700 block">Photo Area</span>
          <div
            role="group"
            aria-label="Photo area mode"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {(
              [
                { id: 'vector', label: 'Vector Dog' },
                { id: 'upload', label: 'Upload Photo' },
                { id: 'blank', label: 'Blank Frame' },
              ] as const
            ).map((opt) => {
              const active = photoMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateFormField('photoMode', opt.id)}
                  className={`min-h-[34px] px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handlePhotoFileChange}
            className="sr-only"
            aria-label="Upload a photo of your dog"
          />

          {photoMode === 'upload' ? (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 min-h-[38px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
                >
                  {isProcessingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {isProcessingPhoto
                      ? 'Preparing photo...'
                      : photoDataUrl
                        ? 'Replace Dog Photo'
                        : 'Choose Dog Photo'}
                  </span>
                </button>

                {photoDataUrl ? (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    aria-label="Remove uploaded dog photo"
                    className="min-h-[38px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-slate-900"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                ) : null}
              </div>

              {photoDataUrl ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="truncate">
                      {uploadedFileName
                        ? `Loaded: ${uploadedFileName}`
                        : 'Saved photo active'}
                    </span>
                    <span className="shrink-0">Crop focus</span>
                  </div>
                  {rawPhotoSource ? (
                    <div
                      role="group"
                      aria-label="Photo crop focus"
                      className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
                    >
                      {(
                        [
                          { id: 'top', label: 'Top' },
                          { id: 'center', label: 'Center' },
                          { id: 'bottom', label: 'Bottom' },
                        ] as const
                      ).map((cropOpt) => {
                        const active = photoCrop === cropOpt.id;
                        return (
                          <button
                            key={cropOpt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateFormField('photoCrop', cropOpt.id)}
                            className={`min-h-[30px] px-2 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                              active
                                ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {cropOpt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  No photo selected yet—showing the vector dog illustration until you upload a
                  JPG, PNG, or WebP image (stays 100% on your device).
                </p>
              )}
            </div>
          ) : photoMode === 'blank' ? (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Prints a clean dashed guide box so you can tape or glue a physical 4 × 6 in photo
              after printing.
            </p>
          ) : null}
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Dog Details & Last Seen */}
      <section aria-labelledby="section-dog-details" className="space-y-3.5">
        <h2 id="section-dog-details" className="text-xs font-semibold text-slate-900">
          2. Dog Details &amp; Last Seen
        </h2>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="dog-name" className="text-xs font-medium text-slate-700">
              Dog&rsquo;s Name
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {dogName.length}/24
            </span>
          </div>
          <input
            id="dog-name"
            type="text"
            value={dogName}
            maxLength={24}
            onChange={(e) => updateFormField('dogName', e.target.value)}
            placeholder="Guillermo"
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="dog-breed" className="text-xs font-medium text-slate-700">
                Breed
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {breed.length}/34
              </span>
            </div>
            <input
              id="dog-breed"
              type="text"
              value={breed}
              maxLength={34}
              onChange={(e) => updateFormField('breed', e.target.value)}
              placeholder="Labrador"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="dog-color" className="text-xs font-medium text-slate-700">
                Color
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {color.length}/34
              </span>
            </div>
            <input
              id="dog-color"
              type="text"
              value={color}
              maxLength={34}
              onChange={(e) => updateFormField('color', e.target.value)}
              placeholder="Golden brown"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="dog-collar" className="text-xs font-medium text-slate-700">
                Collar / Tag
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {collar.length}/34
              </span>
            </div>
            <input
              id="dog-collar"
              type="text"
              value={collar}
              maxLength={34}
              onChange={(e) => updateFormField('collar', e.target.value)}
              placeholder="Yellow"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="dog-mark" className="text-xs font-medium text-slate-700">
                Details (Optional)
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {distinctiveMark.length}/44
              </span>
            </div>
            <input
              id="dog-mark"
              type="text"
              value={distinctiveMark}
              maxLength={44}
              onChange={(e) => updateFormField('distinctiveMark', e.target.value)}
              placeholder="e.g., Microchipped, friendly"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="last-seen-notes" className="text-xs font-medium text-slate-700">
              Last Seen Details
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {lastSeenNotes.length}/220
            </span>
          </div>
          <textarea
            id="last-seen-notes"
            rows={3}
            value={lastSeenNotes}
            maxLength={220}
            onChange={(e) => updateFormField('lastSeenNotes', e.target.value)}
            placeholder="Describe when and where your dog was last seen, temperament, or medical needs."
            className="w-full px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors resize-y leading-relaxed"
          />
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Reward & Contact */}
      <section aria-labelledby="section-reward-contact" className="space-y-3.5">
        <h2 id="section-reward-contact" className="text-xs font-semibold text-slate-900">
          3. Reward &amp; Contact
        </h2>

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="text-xs font-medium text-slate-700">Show Reward Callout Box</span>
          <input
            type="checkbox"
            checked={showReward}
            onChange={(e) => updateFormField('showReward', e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
          />
        </label>

        {showReward ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="reward-amount" className="text-xs font-medium text-slate-700">
                  Amount
                </label>
                <span className="text-[11px] text-slate-400 font-mono font-tabular">
                  {rewardAmount.length}/14
                </span>
              </div>
              <input
                id="reward-amount"
                type="text"
                value={rewardAmount}
                maxLength={14}
                onChange={(e) => updateFormField('rewardAmount', e.target.value)}
                placeholder="$200"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="reward-label" className="text-xs font-medium text-slate-700">
                  Label
                </label>
                <span className="text-[11px] text-slate-400 font-mono font-tabular">
                  {rewardLabel.length}/16
                </span>
              </div>
              <input
                id="reward-label"
                type="text"
                value={rewardLabel}
                maxLength={16}
                onChange={(e) => updateFormField('rewardLabel', e.target.value)}
                placeholder="REWARD"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="contact-prompt" className="text-xs font-medium text-slate-700">
              Contact Prompt
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {contactPrompt.length}/52
            </span>
          </div>
          <input
            id="contact-prompt"
            type="text"
            value={contactPrompt}
            maxLength={52}
            onChange={(e) => updateFormField('contactPrompt', e.target.value)}
            placeholder="CALL OR TEXT WITH ANY INFORMATION"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="contact-phone" className="text-xs font-medium text-slate-700">
              Phone Number
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {phoneNumber.length}/24
            </span>
          </div>
          <input
            id="contact-phone"
            type="tel"
            value={phoneNumber}
            maxLength={24}
            onChange={(e) => updateFormField('phoneNumber', e.target.value)}
            placeholder="123-456-7890"
            className={INPUT_CLASS}
          />
        </div>

        <label className="flex items-start justify-between gap-3 pt-1 cursor-pointer select-none">
          <div className="min-w-0">
            <span className="text-xs font-medium text-slate-700 block">
              Bottom Tear-Off Phone Tabs
            </span>
            <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
              Adds 7 scissor-marked phone strips along the bottom edge
            </span>
          </div>
          <input
            type="checkbox"
            checked={showTearOffTabs}
            onChange={(e) => updateFormField('showTearOffTabs', e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-slate-900 cursor-pointer shrink-0"
          />
        </label>
      </section>

      <div className="border-t border-slate-100" />

      {/* 4. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
            4. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                {/* Left Swatch Preview Tile */}
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/10 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2 id="print-guide-heading" className="text-sm font-semibold text-slate-900">
          Print &amp; Posting Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · 24–32 lb (90–120 gsm) bright white paper
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Print at 100% / Actual Size
          </strong>
          Disable &ldquo;Fit to Page&rdquo; or &ldquo;Shrink to Fit&rdquo; in your PDF viewer so
          text margins, photo proportions, and tear-off guides stay exact.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Weatherproof for Outdoors
          </strong>
          Slip printed flyers into clear plastic sheet protectors with the open end facing down, or
          use tape around all four edges on poles and mailboxes.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Pre-Cut Tear-Off Tabs
          </strong>
          When bottom tear-off phone strips are enabled, snip along the vertical dashed cut lines
          before posting so neighbors can easily take your number.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle="Missing Dog Flyer Maker"
      toolSubtitle="Customize pet photo, traits, reward, contact & tear-off tabs"
      paper={paper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      primaryAction={primaryAction}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <MissingDogFlyerCanvas
          headline={headline}
          subheadline={subheadline}
          photoMode={photoMode}
          photoDataUrl={photoDataUrl}
          dogName={dogName}
          breed={breed}
          color={color}
          collar={collar}
          distinctiveMark={distinctiveMark}
          lastSeenNotes={lastSeenNotes}
          showReward={showReward}
          rewardAmount={rewardAmount}
          rewardLabel={rewardLabel}
          contactPrompt={contactPrompt}
          phoneNumber={phoneNumber}
          showTearOffTabs={showTearOffTabs}
          paper={paper}
          themeId={themeId}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}
