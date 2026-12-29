import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  BookOpen,
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Grid3X3,
  Image as ImageIcon,
  Palette,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  Shuffle,
  SkipBack,
  Sun,
  SunDim,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import ayeescubeLogo from './assets/ayeescube-logo.png';
import type { Cube3DHandle } from './components/Cube3D';
import { LanguageSwitcher } from './components/FlagIcons';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { ViewErrorBoundary } from './components/ViewErrorBoundary';
import { lazyWithRetry } from './utils/lazyWithRetry';

const Cube3D = lazyWithRetry(() =>
  import('./components/Cube3D').then((m) => ({ default: m.Cube3D })),
);
const MoveDiagram = lazyWithRetry(() =>
  import('./components/MoveDiagram').then((m) => ({ default: m.MoveDiagram })),
);
const AndroidUpdateBanner = lazyWithRetry(() =>
  import('./components/AndroidUpdateBanner').then((m) => ({ default: m.AndroidUpdateBanner })),
);
const CameraScanner = lazyWithRetry(() =>
  import('./components/CameraScanner').then((m) => ({ default: m.CameraScanner })),
);
const CubeNet2D = lazyWithRetry(() =>
  import('./components/CubeNet2D').then((m) => ({ default: m.CubeNet2D })),
);
const SkinPanel = lazyWithRetry(() =>
  import('./components/SkinPanel').then((m) => ({ default: m.SkinPanel })),
);
const TriviaPage = lazyWithRetry(() =>
  import('./components/TriviaPage').then((m) => ({ default: m.TriviaPage })),
);
import {
  useSmoothNumberRef,
  useSmoothPresence,
  useSmoothRef,
} from './hooks/useSmoothTransition';
import { useI18n } from './i18n/LanguageContext';
import { playCaptureSound, playDetentTick, playSolvedChord, playTurnSound } from './cube/audio';
import type { CalibratedPalette } from './cube/colorDetection';
import type { SmartCubeFix } from './cube/cubeAutoFix';
import {
  applyMove,
  applyMoves,
  applyMovesToArray,
  applyMoveToArray,
  createBlankCube,
  createSolvedCube,
  createSolvedStickerIds,
  describeMove,
  generateScrambleMoves,
  invertMove,
  isCubeSolved,
  validateCubeState,
} from './cube/cubeMath';
import type { CubeSkinState } from './cube/skinTexture';
import {
  type AppView,
  COLOR_ORDER,
  COLORS,
  type CubeColor,
  type CubeColorProfile,
  type CubeFacelets,
  FACE_OFFSET,
  type FaceKey,
  FACE_ORDER,
  type LightingMode,
  type RGB,
  type ScannedFaceSample,
} from './cube/types';
import {
  loadSavedTheme,
  STUDIO_THEME_ORDER,
  STUDIO_THEMES,
  type StudioThemeId,
  THEME_STORAGE_KEY,
} from './theme/studioTheme';

const STORAGE_KEY = 'ayeescube_cube_state_v2';
const RAW_APP_VERSION = String(
  import.meta.env.VITE_APP_VERSION ??
    (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''),
)
  .trim()
  .replace(/^v/i, '');
const APP_BUILD_SHA = String(import.meta.env.VITE_APP_BUILD_SHA ?? '').trim().slice(0, 7);
const APP_VERSION_LABEL = RAW_APP_VERSION ? `v${RAW_APP_VERSION}` : 'v1.0.8';

const SKIN_STORAGE_KEY = 'ayeescube_cube_skins_v1';

function hasAnySkinLocal(skin: CubeSkinState): boolean {
  return Boolean(
    skin.frontGroup ||
      skin.backGroup ||
      (skin.faces && Object.values(skin.faces).some(Boolean)),
  );
}

function loadSavedSkinsLocal(): CubeSkinState {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    if (!raw) return { frameStyle: 'rim', faceMode: 'fill' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { frameStyle: 'rim', faceMode: 'fill' };
    return {
      frontGroup: typeof parsed.frontGroup === 'string' ? parsed.frontGroup : undefined,
      backGroup: typeof parsed.backGroup === 'string' ? parsed.backGroup : undefined,
      faces: parsed.faces && typeof parsed.faces === 'object' ? parsed.faces : undefined,
      frameStyle: parsed.frameStyle === 'photo' ? 'photo' : 'rim',
      faceMode: parsed.faceMode === 'tile' ? 'tile' : 'fill',
    };
  } catch {
    return { frameStyle: 'rim', faceMode: 'fill' };
  }
}

function saveSkinsLocal(skin: CubeSkinState): void {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(skin));
  } catch {
    // ignore quota errors
  }
}

function countCompleteFacesFast(facelets: CubeFacelets): number {
  let total = 0;
  for (const face of FACE_ORDER) {
    const o = FACE_OFFSET[face];
    let full = true;
    for (let i = 0; i < 9; i++) {
      if (!facelets[o + i]) {
        full = false;
        break;
      }
    }
    if (full) total++;
  }
  return total;
}

function isPartialReadyFast(facelets: CubeFacelets): boolean {
  let filled = 0;
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (let i = 0; i < 54; i++) {
    const c = facelets[i];
    if (c) {
      filled++;
      counts[c]++;
      if (counts[c] > 9) return false;
    }
  }
  if (filled === 54) return validateCubeState(facelets).valid;
  if (filled < 9 && countCompleteFacesFast(facelets) < 1) return false;
  const seenCenters = new Set<CubeColor>();
  for (const f of FACE_ORDER) {
    const c = facelets[FACE_OFFSET[f] + 4];
    if (c) {
      if (seenCenters.has(c)) return false;
      seenCenters.add(c);
    }
  }
  return true;
}

function calibratedRgbToHex(rgb: RGB, color: CubeColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  let r = clamp(rgb.r);
  let g = clamp(rgb.g);
  let b = clamp(rgb.b);
  if (color === 'W') {
    const lum = Math.max(210, Math.min(246, (r + g + b) / 3));
    r = lum;
    g = lum;
    b = lum;
  } else {
    const v = Math.max(r, g, b) / 255;
    const targetV = color === 'Y' ? 0.92 : color === 'O' ? 0.94 : 0.84;
    if (v > 0.08 && v < targetV * 0.85) {
      const maxCh = Math.max(r, g, b, 1);
      const boost = Math.min(1.85, targetV / v, 255 / maxCh);
      r = clamp(r * boost);
      g = clamp(g * boost);
      b = clamp(b * boost);
    }
  }
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function loadSavedCube(): CubeFacelets {
  const defaultScramble = applyMoves(createSolvedCube(), ['R', 'U', "R'", 'F', 'R2', "D'", 'L', 'B', 'U2', "F'"]);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultScramble;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 54) {
      const normalized = parsed.map((v) =>
        v === 'W' || v === 'Y' || v === 'G' || v === 'B' || v === 'R' || v === 'O' ? v : null,
      );
      const check = validateCubeState(normalized);
      if (check.valid || isPartialReadyFast(normalized) || normalized.every((v, i) => i % 9 === 4 || v === null)) {
        return normalized;
      }
    }
  } catch {
    // ignore storage errors
  }
  return defaultScramble;
}

const CALIBRATION_KEY = 'ayeescube_calibration_v2';

function loadSavedCalibration(): CalibratedPalette {
  try {
    const raw = localStorage.getItem(CALIBRATION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const STICKER_IDS_KEY = 'ayeescube_sticker_ids_v1';

function loadSavedStickerIds(): number[] {
  try {
    const raw = localStorage.getItem(STICKER_IDS_KEY);
    if (!raw) return createSolvedStickerIds();
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length === 54 &&
      parsed.every((v) => typeof v === 'number' && v >= 0 && v < 54)
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return createSolvedStickerIds();
}

export default function App() {
  const { lang, t } = useI18n();
  const isNativeAndroid =
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  const [checkingInitialUpdate, setCheckingInitialUpdate] = useState<boolean>(() => {
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    return isNativeAndroid && isOnline;
  });
  const [updateBlockingSplash, setUpdateBlockingSplash] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [stage3DReady, setStage3DReady] = useState(false);
  useEffect(() => {
    if (!showSplash) {
      setStage3DReady(true);
      return;
    }
    const id = window.setTimeout(() => setStage3DReady(true), 3200);
    return () => window.clearTimeout(id);
  }, [showSplash]);
  const [view, setView] = useState<AppView>('studio');
  const stageView = view;
  const [visitedViews, setVisitedViews] = useState<Partial<Record<AppView, boolean>>>({
    studio: true,
  });
  useEffect(() => {
    setVisitedViews((prev) => (prev[stageView] ? prev : { ...prev, [stageView]: true }));
  }, [stageView]);
  const [facelets, setFacelets] = useState<CubeFacelets>(() => loadSavedCube());
  const [stickerIds, setStickerIds] = useState<number[]>(() => loadSavedStickerIds());
  const [cubeSkin, setCubeSkin] = useState<CubeSkinState>(() => loadSavedSkinsLocal());
  const [skinPanelOpen, setSkinPanelOpen] = useState(false);
  const [scannedSamples, setScannedSamples] = useState<Partial<Record<FaceKey, ScannedFaceSample>>>({});
  const [manualOverrides, setManualOverrides] = useState<Set<number>>(() => new Set());
  const [colorProfile, setColorProfile] = useState<CubeColorProfile>('auto');
  const [lightingMode, setLightingMode] = useState<LightingMode>('auto');
  const [calibratedPalette, setCalibratedPalette] = useState<CalibratedPalette>(() => loadSavedCalibration());
  // Default to high-contrast Vivid display colors; user can toggle Scanned anytime to preview raw camera hues
  const [useScannedColors, setUseScannedColors] = useState(false);
  const [lighting3D, setLighting3D] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ayeescube_3d_lighting_v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [selectedBrush, setSelectedBrush] = useState<CubeColor>('R');
  const [showLetters, setShowLetters] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('ayeescube_3d_lighting_v1', String(lighting3D));
    } catch {
      // ignore storage errors
    }
  }, [lighting3D]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [guidePanelOpen, setGuidePanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false,
  );
  const [isXlViewport, setIsXlViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false,
  );
  const [isLgDesktop, setIsLgDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false,
  );

  useEffect(() => {
    const mqXl = window.matchMedia('(min-width: 1280px)');
    const mqLg = window.matchMedia('(min-width: 1024px)');
    const onChange = () => {
      setIsXlViewport(mqXl.matches);
      setIsLgDesktop(mqLg.matches);
    };
    onChange();
    mqXl.addEventListener('change', onChange);
    mqLg.addEventListener('change', onChange);
    return () => {
      mqXl.removeEventListener('change', onChange);
      mqLg.removeEventListener('change', onChange);
    };
  }, []);

  useEffect(() => {
    setGuidePanelOpen(isLgDesktop);
  }, [isLgDesktop]);
  const [studioThemeId, setStudioThemeId] = useState<StudioThemeId>(() => loadSavedTheme());
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);
  const activeTheme = STUDIO_THEMES[studioThemeId];

  const remappedColorHex = useMemo<Partial<Record<CubeColor, string>>>(() => {
    const out: Partial<Record<CubeColor, string>> = {};
    for (const c of COLOR_ORDER) {
      const rgb = calibratedPalette[c];
      if (rgb) {
        out[c] = calibratedRgbToHex(rgb, c);
      }
    }
    return out;
  }, [calibratedPalette]);

  // Move history for Undo in free play
  const [turnHistory, setTurnHistory] = useState<string[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);

  // Solver & step-by-step guide state
  const [solving, setSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [solutionStartState, setSolutionStartState] = useState<CubeFacelets | null>(null);
  const [solutionStartStickerIds, setSolutionStartStickerIds] = useState<number[] | null>(null);
  const [guideFacelets, setGuideFacelets] = useState<CubeFacelets | null>(null);
  const [guideStickerIds, setGuideStickerIds] = useState<number[] | null>(null);
  const [solutionIsPartial, setSolutionIsPartial] = useState(false);
  const [solutionScannedFaces, setSolutionScannedFaces] = useState(0);
  const [solutionFocusFace, setSolutionFocusFace] = useState<FaceKey | null>(null);
  const [guideStarted, setGuideStarted] = useState(false);
  const [solutionMoves, setSolutionMoves] = useState<string[]>([]);
  const [stepIndex, setStepIndex] = useState<number>(0); // number of moves already applied (0..solutionMoves.length)
  const [isPlaying, setIsPlaying] = useState(false);
  // Practice-first pacing: 0.5 = Slow, 1 = Practice (default), 1.5 = Steady, 3 = Speed (timed)
  const [playSpeed, setPlaySpeed] = useState<0.5 | 1 | 1.5 | 3>(1);
  const [speedElapsedMs, setSpeedElapsedMs] = useState(0);
  const [speedRunning, setSpeedRunning] = useState(false);
  const speedStartPerfRef = useRef<number | null>(null);
  const speedAccumMsRef = useRef(0);
  const [cubeLockState, setCubeLockState] = useState<{
    mode: 'idle' | 'locked' | 'turning';
    face: FaceKey | null;
  }>({ mode: 'idle', face: null });
  const hintTimerRef = useRef<number | null>(null);

  const cubeRef = useRef<Cube3DHandle | null>(null);
  const prevMiniCubeRef = useRef<Cube3DHandle | null>(null);
  const nextMiniCubeRef = useRef<Cube3DHandle | null>(null);
  const faceletsRef = useRef(facelets);
  faceletsRef.current = facelets;
  const stickerIdsRef = useRef(stickerIds);
  stickerIdsRef.current = stickerIds;
  const scannedSamplesRef = useRef(scannedSamples);
  scannedSamplesRef.current = scannedSamples;
  const stepIndexRef = useRef(stepIndex);
  stepIndexRef.current = stepIndex;
  const lastScannedFaceRef = useRef<FaceKey | null>(null);
  const isAnimatingRef = useRef(false);
  isAnimatingRef.current = isAnimating;
  const playAbortRef = useRef(false);
  const sequenceAbortRef = useRef(false);
  const sequenceRunningRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      playAbortRef.current = true;
      sequenceAbortRef.current = true;
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  const validation = useMemo(() => validateCubeState(facelets, lang), [facelets, lang]);
  const canSolvePartial = useMemo(() => isPartialReadyFast(facelets), [facelets]);
  const scannedFacesCount = useMemo(() => countCompleteFacesFast(facelets), [facelets]);
  const [smartFix, setSmartFix] = useState<SmartCubeFix | null>(null);
  useEffect(() => {
    if (validation.valid) {
      setSmartFix(null);
      return;
    }
    let cancelled = false;
    void import('./cube/cubeAutoFix')
      .then(({ findSmartCubeFix }) => {
        if (!cancelled) {
          setSmartFix(findSmartCubeFix(facelets, manualOverrides, lang));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [facelets, lang, manualOverrides, validation.valid]);

  // Persist cube state quietly in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(facelets));
    } catch {
      // ignore quota errors
    }
  }, [facelets]);

  useEffect(() => {
    try {
      localStorage.setItem(STICKER_IDS_KEY, JSON.stringify(stickerIds));
    } catch {
      // ignore quota errors
    }
  }, [stickerIds]);

  useEffect(() => {
    saveSkinsLocal(cubeSkin);
  }, [cubeSkin]);

  useEffect(() => {
    if (view !== 'studio' && skinPanelOpen) {
      setSkinPanelOpen(false);
    }
  }, [skinPanelOpen, view]);

  useEffect(() => {
    try {
      localStorage.setItem(CALIBRATION_KEY, JSON.stringify(calibratedPalette));
    } catch {
      // ignore quota errors
    }
  }, [calibratedPalette]);

  // Apply selected studio background theme to DOM, Tailwind dark variant, meta theme-color, and localStorage
  useEffect(() => {
    const theme = STUDIO_THEMES[studioThemeId];
    const root = document.documentElement;
    root.classList.toggle('dark', theme.isDark);
    root.style.setProperty('--studio-canvas', theme.canvasHex);
    root.style.setProperty('--studio-surface', theme.surfaceHex);
    root.style.setProperty('--studio-surface-subtle', theme.surfaceSubtleHex);
    root.style.setProperty('--studio-border', theme.borderHex);
    root.style.setProperty('--studio-ink', theme.inkHex);
    root.style.setProperty('--studio-ink-muted', theme.inkMutedHex);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme.canvasHex);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, studioThemeId);
    } catch {
      // ignore storage errors
    }
  }, [studioThemeId]);

  // Close theme dropdown when clicking outside
  useEffect(() => {
    if (!themeMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [themeMenuOpen]);

  // Quietly pre-initialize Kociemba tables off the main thread well after initial boot settles
  useEffect(() => {
    const id = window.setTimeout(() => {
      void import('./cube/solverClient')
        .then(({ solverClient }) => solverClient.warmUp())
        .catch(() => {
          // Fallback will handle lazily if needed
        });
    }, 6500);
    return () => window.clearTimeout(id);
  }, []);

  const clearSolution = useCallback(() => {
    playAbortRef.current = true;
    sequenceAbortRef.current = true;
    setIsPlaying(false);
    setSolutionMoves([]);
    setSolutionStartState(null);
    setSolutionStartStickerIds(null);
    setGuideFacelets(null);
    setGuideStickerIds(null);
    setSolutionIsPartial(false);
    setSolutionScannedFaces(0);
    setSolutionFocusFace(null);
    setGuideStarted(false);
    setStepIndex(0);
    stepIndexRef.current = 0;
    speedStartPerfRef.current = null;
    speedAccumMsRef.current = 0;
    setSpeedRunning(false);
    setSpeedElapsedMs(0);
    setSolveError(null);
  }, []);

  // Perform a single animated turn in studio view
  const performTurn = useCallback(
    async (notation: string, recordHistory = true) => {
      if (isAnimatingRef.current) return;
      setSolveError(null);
      if (view === 'guide') {
        clearSolution();
      }
      isAnimatingRef.current = true;
      setIsAnimating(true);
      playTurnSound(soundEnabled);
      await cubeRef.current?.animateMove(notation, 240);
      const next = applyMove(faceletsRef.current, notation);
      const nextIds = applyMoveToArray(stickerIdsRef.current, notation);
      setFacelets(next);
      setStickerIds(nextIds);
      cubeRef.current?.snapToState(next, nextIds);
      if (recordHistory) {
        setTurnHistory((h) => [...h, notation]);
      }
      if (isCubeSolved(next) && recordHistory) {
        playSolvedChord(soundEnabled);
      }
      isAnimatingRef.current = false;
      setIsAnimating(false);
    },
    [clearSolution, soundEnabled, view],
  );

  const handleSliceDragStart = useCallback(() => {
    setIsPlaying(false);
    playAbortRef.current = true;
    setSolveError(null);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const handleSliceDetent = useCallback(() => {
    playDetentTick(soundEnabled);
  }, [soundEnabled]);

  const handleSliceTurnDecision = useCallback(
    (notation: string): { accept: boolean; overrideTurns?: 1 | -1 | 2 } => {
      if (
        view === 'guide' &&
        solutionStartState &&
        solutionMoves.length > 0 &&
        stepIndexRef.current < solutionMoves.length
      ) {
        const cur = stepIndexRef.current;
        const expected = solutionMoves[cur];
        if (notation === expected) {
          return { accept: true };
        }
        // Forgiving double-turn: dragging R or R' on an R2 step completes the full 180° turn smoothly
        if (expected.endsWith('2') && notation[0] === expected[0]) {
          return { accept: true, overrideTurns: 2 };
        }
        // Allow manually reversing the previous step to step backward
        if (cur > 0 && notation === invertMove(solutionMoves[cur - 1])) {
          return { accept: true };
        }
        setSolveError(t.studio.followArrow(expected));
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => {
          setSolveError(null);
          hintTimerRef.current = null;
        }, 1800);
        return { accept: false };
      }
      return { accept: true };
    },
    [solutionMoves, solutionStartState, t.studio, view],
  );

  const handleSliceTurnCommit = useCallback(
    (notation: string) => {
      setSolveError(null);
      playTurnSound(soundEnabled);

      if (
        view === 'guide' &&
        solutionStartState &&
        solutionMoves.length > 0 &&
        stepIndexRef.current < solutionMoves.length
      ) {
        const cur = stepIndexRef.current;
        const expected = solutionMoves[cur];
        const baseIds = solutionStartStickerIds ?? createSolvedStickerIds();
        if (notation === expected) {
          const nextIdx = cur + 1;
          const nextState = applyMoves(solutionStartState, solutionMoves.slice(0, nextIdx));
          const nextIds = applyMovesToArray(baseIds, solutionMoves.slice(0, nextIdx));
          setGuideStarted(true);
          setGuideFacelets(nextState);
          setGuideStickerIds(nextIds);
          if (!solutionIsPartial) {
            setFacelets(nextState);
            setStickerIds(nextIds);
          }
          setStepIndex(nextIdx);
          stepIndexRef.current = nextIdx;
          cubeRef.current?.snapToState(nextState, nextIds);
          prevMiniCubeRef.current?.snapToState(nextState, nextIds);
          nextMiniCubeRef.current?.snapToState(nextState, nextIds);
          if (nextIdx === solutionMoves.length) {
            setIsPlaying(false);
            playSolvedChord(soundEnabled);
          }
          return;
        }
        if (cur > 0 && notation === invertMove(solutionMoves[cur - 1])) {
          const prevIdx = cur - 1;
          const prevState = applyMoves(solutionStartState, solutionMoves.slice(0, prevIdx));
          const prevIds = applyMovesToArray(baseIds, solutionMoves.slice(0, prevIdx));
          setGuideFacelets(prevState);
          setGuideStickerIds(prevIds);
          if (!solutionIsPartial) {
            setFacelets(prevState);
            setStickerIds(prevIds);
          }
          setStepIndex(prevIdx);
          stepIndexRef.current = prevIdx;
          cubeRef.current?.snapToState(prevState, prevIds);
          prevMiniCubeRef.current?.snapToState(prevState, prevIds);
          nextMiniCubeRef.current?.snapToState(prevState, prevIds);
          if (prevIdx === 0 && solutionFocusFace) {
            setGuideStarted(false);
            cubeRef.current?.focusFace(solutionFocusFace);
          }
          return;
        }
        return;
      }

      // Studio free play (or after guide complete)
      if (view === 'guide') {
        clearSolution();
      }
      const next = applyMove(faceletsRef.current, notation);
      const nextIds = applyMoveToArray(stickerIdsRef.current, notation);
      setFacelets(next);
      setStickerIds(nextIds);
      cubeRef.current?.snapToState(next, nextIds);
      setTurnHistory((h) => [...h, notation]);
      if (isCubeSolved(next)) {
        playSolvedChord(soundEnabled);
      }
    },
    [
      clearSolution,
      solutionFocusFace,
      solutionIsPartial,
      solutionMoves,
      solutionStartState,
      solutionStartStickerIds,
      soundEnabled,
      view,
    ],
  );

  const handleUndoTurn = useCallback(async () => {
    if (turnHistory.length === 0 || isAnimatingRef.current) return;
    const last = turnHistory[turnHistory.length - 1];
    setTurnHistory((h) => h.slice(0, -1));
    await performTurn(invertMove(last), false);
  }, [performTurn, turnHistory]);

  const handleScramble = useCallback(() => {
    if (isAnimatingRef.current) return;
    clearSolution();
    const moves = generateScrambleMoves(16);
    const scrambled = applyMoves(createSolvedCube(), moves);
    const scrambledIds = applyMovesToArray(createSolvedStickerIds(), moves);
    setFacelets(scrambled);
    setStickerIds(scrambledIds);
    setScannedSamples({});
    setTurnHistory([]);
    cubeRef.current?.snapToState(scrambled, scrambledIds);
    playTurnSound(soundEnabled);
  }, [clearSolution, soundEnabled]);

  const handleResetSolved = useCallback(() => {
    if (isAnimatingRef.current) return;
    clearSolution();
    const solved = createSolvedCube();
    const solvedIds = createSolvedStickerIds();
    setFacelets(solved);
    setStickerIds(solvedIds);
    setScannedSamples({});
    setTurnHistory([]);
    cubeRef.current?.snapToState(solved, solvedIds);
    playTurnSound(soundEnabled);
  }, [clearSolution, soundEnabled]);

  const handleResetScan = useCallback(() => {
    clearSolution();
    setScannedSamples({});
    setManualOverrides(new Set());
    setCalibratedPalette({});
    setFacelets(createBlankCube(true));
    setStickerIds(createSolvedStickerIds());
    setTurnHistory([]);
  }, [clearSolution]);

  // Camera capture callback — plots the verified face directly and respects manual overrides
  const handleCaptureFace = useCallback(
    (sample: ScannedFaceSample, overriddenLocalIndices: number[] = []) => {
      playCaptureSound(soundEnabled);
      clearSolution();

      const offset = FACE_OFFSET[sample.face];
      const isFirstScannedFace = Object.keys(scannedSamplesRef.current).length === 0;
      lastScannedFaceRef.current = sample.face;
      setScannedSamples((prev) => ({ ...prev, [sample.face]: sample }));
      setFacelets((curr) => {
        // When starting a fresh camera scan from a default/reset cube, clear the 5 stale faces
        // so one scanned face never creates impossible duplicate sticker counts (e.g. 11 White / 10 Red).
        const copy = isFirstScannedFace ? createBlankCube(true) : curr.slice();
        for (let i = 0; i < 9; i++) {
          copy[offset + i] = sample.colors[i];
        }
        return copy;
      });
      setManualOverrides((prev) => {
        const next = new Set(prev);
        // Clear old locks on this face when retaking it, then apply any new overrides made during review
        for (let i = 0; i < 9; i++) next.delete(offset + i);
        for (const localIdx of overriddenLocalIndices) next.add(offset + localIdx);
        return next;
      });
      if (isFirstScannedFace) {
        setStickerIds(createSolvedStickerIds());
      }
    },
    [clearSolution, soundEnabled],
  );

  // Explicit user-triggered rebalance across all 6 scanned faces (preserves manual overrides!)
  const handleAutoBalance = useCallback(async () => {
    const allSix = FACE_ORDER.every((f) => Boolean(scannedSamples[f]));
    if (!allSix) return;
    const { rebalanceAllScannedFaces } = await import('./cube/colorDetection');
    const rebalanced = rebalanceAllScannedFaces(
      scannedSamples,
      faceletsRef.current,
      manualOverrides,
      colorProfile,
      calibratedPalette,
    );
    if (rebalanced) {
      clearSolution();
      setFacelets(rebalanced);
      playCaptureSound(soundEnabled);
    }
  }, [calibratedPalette, clearSolution, colorProfile, manualOverrides, scannedSamples, soundEnabled]);

  const handleStickerClick = useCallback(
    (index: number) => {
      clearSolution();
      setFacelets((curr) => {
        const next = curr.slice();
        next[index] = selectedBrush;
        return next;
      });
      setManualOverrides((prev) => {
        const next = new Set(prev);
        next.add(index);
        return next;
      });
    },
    [clearSolution, selectedBrush],
  );

  const handleRotateFace = useCallback(
    async (face: FaceKey) => {
      clearSolution();
      const { rotateFaceInCube } = await import('./cube/cubeAutoFix');
      setFacelets((curr) => rotateFaceInCube(curr, face, 1));
      playTurnSound(soundEnabled);
    },
    [clearSolution, soundEnabled],
  );

  const handleFillFace = useCallback(
    (face: FaceKey) => {
      clearSolution();
      const offset = FACE_OFFSET[face];
      setFacelets((curr) => {
        const next = curr.slice();
        for (let i = 0; i < 9; i++) {
          next[offset + i] = selectedBrush;
        }
        return next;
      });
      setManualOverrides((prev) => {
        const next = new Set(prev);
        for (let i = 0; i < 9; i++) next.add(offset + i);
        return next;
      });
      playTurnSound(soundEnabled);
    },
    [clearSolution, selectedBrush, soundEnabled],
  );

  const handleApplySmartFix = useCallback(() => {
    if (!smartFix) return;
    clearSolution();
    setFacelets(smartFix.fixedState);
    if (smartFix.exact) {
      setManualOverrides(new Set());
    }
    cubeRef.current?.snapToState(smartFix.fixedState);
    playCaptureSound(soundEnabled);
  }, [clearSolution, smartFix, soundEnabled]);

  const handleLoadSample = useCallback(() => {
    const scramble = ['F', "R'", 'U2', 'B', "L'", 'D', 'F2', 'R', 'U', "D'", 'B2', 'L'];
    const state = applyMoves(createSolvedCube(), scramble);
    const ids = applyMovesToArray(createSolvedStickerIds(), scramble);
    clearSolution();
    setScannedSamples({});
    setManualOverrides(new Set());
    setFacelets(state);
    setStickerIds(ids);
    setTurnHistory([]);
    cubeRef.current?.snapToState(state, ids);
    playCaptureSound(soundEnabled);
  }, [clearSolution, soundEnabled]);

  const handleSolve = useCallback(async () => {
    if (solving) return;
    setSolveError(null);
    const snapshot = faceletsRef.current.slice();
    const check = validateCubeState(snapshot, lang);

    let targetState: CubeFacelets = snapshot;
    let precomputedMoves: string[] | null = null;
    let isPartial = false;
    let scannedFacesAtSolve = 6;

    if (!check.valid) {
      if (check.errorCode === 'incomplete' && isPartialReadyFast(snapshot)) {
        // First search for the shortest 1..4 move solution from Solved matching every known sticker!
        const [{ findShortestPartialSolution }, { completePartialCube }] = await Promise.all([
          import('./cube/shortSolver'),
          import('./cube/partialCompletion'),
        ]);
        const shortPartial = findShortestPartialSolution(snapshot, 4);
        if (shortPartial) {
          targetState = shortPartial.completedState;
          precomputedMoves = shortPartial.moves;
          isPartial = true;
          scannedFacesAtSolve = countCompleteFacesFast(snapshot);
        } else {
          const completed = completePartialCube(snapshot, lang);
          if (!completed.ok || !completed.completed) {
            setSolveError(completed.error ?? t.solver.unableEstimate);
            return;
          }
          targetState = completed.completed;
          isPartial = completed.usedEstimation;
          scannedFacesAtSolve = completed.scannedFacesCount;
        }
      } else {
        setSolveError(check.message ?? t.solver.fixHighlighted);
        if (view === 'studio') setView('net');
        return;
      }
    } else if (check.isSolved) {
      setSolveError(t.solver.alreadySolved);
      return;
    }

    setSolving(true);
    try {
      const { solverClient } = await import('./cube/solverClient');
      const moves = precomputedMoves ?? (await solverClient.solve(targetState));
      if (moves.length === 0) {
        setSolveError(isPartial ? t.solver.partialFaceSolved : t.solver.alreadySolved);
        setSolving(false);
        return;
      }
      const completeFaces = FACE_ORDER.filter((f) =>
        snapshot.slice(FACE_OFFSET[f], FACE_OFFSET[f] + 9).every(Boolean),
      );
      const focusFace: FaceKey | null = isPartial
        ? completeFaces.length === 1
          ? completeFaces[0]
          : lastScannedFaceRef.current && completeFaces.includes(lastScannedFaceRef.current)
          ? lastScannedFaceRef.current
          : completeFaces[0] ?? null
        : null;

      playAbortRef.current = true;
      sequenceAbortRef.current = true;
      setIsPlaying(false);
      const startIds = isPartial ? createSolvedStickerIds() : stickerIdsRef.current.slice();
      setSolutionStartState(targetState);
      setSolutionStartStickerIds(startIds);
      setGuideFacelets(targetState);
      setGuideStickerIds(startIds);
      setSolutionIsPartial(isPartial);
      setSolutionScannedFaces(scannedFacesAtSolve);
      setSolutionFocusFace(focusFace);
      setGuideStarted(false);
      setSolutionMoves(moves);
      setStepIndex(0);
      stepIndexRef.current = 0;
      speedStartPerfRef.current = null;
      speedAccumMsRef.current = 0;
      setSpeedRunning(false);
      setSpeedElapsedMs(0);
      // Only overwrite main editable facelets for an exact full solve; keep unscanned faces blank for partial!
      if (!isPartial) {
        setFacelets(targetState);
      }
      setDockOpen(true);
      setView('guide');
      cubeRef.current?.snapToState(targetState, startIds);
      if (focusFace) cubeRef.current?.focusFace(focusFace, true);
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : t.solver.unableSolveState);
    } finally {
      setSolving(false);
    }
  }, [lang, solving, t.solver, view]);

  // Solve using ONLY the 9 stickers of one specific face (ignores any stale/misread other faces)
  const handleSolveSingleFace = useCallback(
    async (face: FaceKey, overrideColors?: CubeColor[]) => {
      if (solving) return;
      setSolveError(null);
      const source = createBlankCube(false);
      const offset = FACE_OFFSET[face];
      const faceColors =
        overrideColors ??
        (faceletsRef.current.slice(offset, offset + 9) as (CubeColor | null)[]);
      if (faceColors.some((c) => !c)) {
        setSolveError(t.solver.finishNineStickers(face));
        return;
      }
      for (let i = 0; i < 9; i++) {
        source[offset + i] = faceColors[i];
      }

      // First try the shortest 0..4 move sequence from a Solved cube matching this exact face!
      const [{ findShortestPartialSolution }, { completePartialCube }] = await Promise.all([
        import('./cube/shortSolver'),
        import('./cube/partialCompletion'),
      ]);
      const shortPartial = findShortestPartialSolution(source, 4);
      let targetState: CubeFacelets;
      let precomputedMoves: string[] | null = null;

      if (shortPartial) {
        targetState = shortPartial.completedState;
        precomputedMoves = shortPartial.moves;
      } else {
        const completed = completePartialCube(source, lang);
        if (!completed.ok || !completed.completed) {
          setSolveError(completed.error ?? t.solver.unableGenerateFace);
          return;
        }
        targetState = completed.completed;
      }

      setSolving(true);
      try {
        const { solverClient } = await import('./cube/solverClient');
        const moves = precomputedMoves ?? (await solverClient.solve(targetState));
        if (moves.length === 0) {
          setSolveError(t.solver.singleFaceAlreadySolved);
          setSolving(false);
          return;
        }
        playAbortRef.current = true;
        sequenceAbortRef.current = true;
        setIsPlaying(false);
        const startIds = createSolvedStickerIds();
        setSolutionStartState(targetState);
        setSolutionStartStickerIds(startIds);
        setGuideFacelets(targetState);
        setGuideStickerIds(startIds);
        setSolutionIsPartial(true);
        setSolutionScannedFaces(1);
        setSolutionFocusFace(face);
        setGuideStarted(false);
        setSolutionMoves(moves);
        setStepIndex(0);
        stepIndexRef.current = 0;
        setDockOpen(true);
        setView('guide');
        cubeRef.current?.snapToState(targetState, startIds);
        cubeRef.current?.focusFace(face, true);
      } catch (err) {
        setSolveError(err instanceof Error ? err.message : t.solver.unableSolveFace);
      } finally {
        setSolving(false);
      }
    },
    [lang, solving, t.solver],
  );

  // Live rAF stopwatch for Speed mode
  const resetSpeedTimer = useCallback(() => {
    speedStartPerfRef.current = null;
    speedAccumMsRef.current = 0;
    setSpeedRunning(false);
    setSpeedElapsedMs(0);
  }, []);

  const pauseSpeedTimer = useCallback(() => {
    if (speedStartPerfRef.current !== null) {
      speedAccumMsRef.current += performance.now() - speedStartPerfRef.current;
      speedStartPerfRef.current = null;
      setSpeedElapsedMs(speedAccumMsRef.current);
    }
    setSpeedRunning(false);
  }, []);

  const startSpeedTimer = useCallback(() => {
    if (speedStartPerfRef.current === null) {
      speedStartPerfRef.current = performance.now();
    }
    setSpeedRunning(true);
  }, []);

  useEffect(() => {
    if (!speedRunning) return;
    let rafId = 0;
    const tick = () => {
      if (speedStartPerfRef.current !== null) {
        setSpeedElapsedMs(speedAccumMsRef.current + (performance.now() - speedStartPerfRef.current));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [speedRunning]);

  // Step-by-step solve playback controls (calm tutorial pace, or blazing sub-2s World-Record pace in Speed mode)
  const stepForward = useCallback(async () => {
    if (isAnimatingRef.current || !solutionStartState) return;
    const cur = stepIndexRef.current;
    if (cur >= solutionMoves.length) return;
    const notation = solutionMoves[cur];
    const isSpeedMode = playSpeed === 3;
    const isDouble = notation.endsWith('2');
    const duration = isSpeedMode
      ? isDouble
        ? 104
        : 72
      : playSpeed === 0.5
      ? 1500
      : playSpeed === 1.5
      ? 650
      : 1000;

    if (isSpeedMode && cur === 0 && speedStartPerfRef.current === null && speedAccumMsRef.current === 0) {
      startSpeedTimer();
    }

    setGuideStarted(true);
    isAnimatingRef.current = true;
    setIsAnimating(true);
    playTurnSound(soundEnabled);
    if (isSpeedMode) {
      await cubeRef.current?.animateMove(notation, duration, 'speed');
    } else {
      await Promise.all([
        cubeRef.current?.animateMove(notation, duration),
        nextMiniCubeRef.current?.animateMove(notation, duration),
      ]);
    }
    if (!isMountedRef.current) return;
    const nextIdx = cur + 1;
    const nextState = applyMoves(solutionStartState, solutionMoves.slice(0, nextIdx));
    const nextIds = applyMovesToArray(
      solutionStartStickerIds ?? createSolvedStickerIds(),
      solutionMoves.slice(0, nextIdx),
    );
    setGuideFacelets(nextState);
    setGuideStickerIds(nextIds);
    if (!solutionIsPartial) {
      setFacelets(nextState);
      setStickerIds(nextIds);
    }
    setStepIndex(nextIdx);
    stepIndexRef.current = nextIdx;
    cubeRef.current?.snapToState(nextState, nextIds);
    prevMiniCubeRef.current?.snapToState(nextState, nextIds);
    nextMiniCubeRef.current?.snapToState(nextState, nextIds);
    isAnimatingRef.current = false;
    setIsAnimating(false);

    if (nextIdx === solutionMoves.length) {
      setIsPlaying(false);
      if (isSpeedMode || speedStartPerfRef.current !== null) {
        pauseSpeedTimer();
      }
      playSolvedChord(soundEnabled);
    }
  }, [pauseSpeedTimer, playSpeed, solutionIsPartial, solutionMoves, solutionStartState, solutionStartStickerIds, soundEnabled, startSpeedTimer]);

  const stepBackward = useCallback(async () => {
    if (isAnimatingRef.current || !solutionStartState || stepIndexRef.current <= 0) return;
    setIsPlaying(false);
    pauseSpeedTimer();
    playAbortRef.current = true;
    const cur = stepIndexRef.current;
    const moveToUndo = solutionMoves[cur - 1];
    const undoNotation = invertMove(moveToUndo);
    const prevIdx = cur - 1;
    const duration =
      playSpeed === 3
        ? undoNotation.endsWith('2')
          ? 104
          : 72
        : playSpeed === 0.5
        ? 1300
        : playSpeed === 1.5
        ? 580
        : 900;

    isAnimatingRef.current = true;
    setIsAnimating(true);
    playTurnSound(soundEnabled);
    if (playSpeed === 3) {
      await cubeRef.current?.animateMove(undoNotation, duration, 'speed');
    } else {
      await Promise.all([
        cubeRef.current?.animateMove(undoNotation, duration),
        prevMiniCubeRef.current?.animateMove(undoNotation, duration),
      ]);
    }
    if (!isMountedRef.current) return;
    const prevState = applyMoves(solutionStartState, solutionMoves.slice(0, prevIdx));
    const prevIds = applyMovesToArray(
      solutionStartStickerIds ?? createSolvedStickerIds(),
      solutionMoves.slice(0, prevIdx),
    );
    setGuideFacelets(prevState);
    setGuideStickerIds(prevIds);
    if (!solutionIsPartial) {
      setFacelets(prevState);
      setStickerIds(prevIds);
    }
    setStepIndex(prevIdx);
    stepIndexRef.current = prevIdx;
    cubeRef.current?.snapToState(prevState, prevIds);
    prevMiniCubeRef.current?.snapToState(prevState, prevIds);
    nextMiniCubeRef.current?.snapToState(prevState, prevIds);
    if (prevIdx === 0) {
      resetSpeedTimer();
      if (solutionFocusFace) {
        setGuideStarted(false);
        cubeRef.current?.focusFace(solutionFocusFace);
      }
    }
    isAnimatingRef.current = false;
    setIsAnimating(false);
  }, [pauseSpeedTimer, playSpeed, resetSpeedTimer, solutionFocusFace, solutionIsPartial, solutionMoves, solutionStartState, solutionStartStickerIds, soundEnabled]);

  // Smoothly animate forward or backward through every move to targetIdx at a readable pace
  const jumpToStep = useCallback(
    async (targetIdx: number, playAfter = false) => {
      if (!solutionStartState) return;
      const clamped = Math.max(0, Math.min(solutionMoves.length, targetIdx));
      playAbortRef.current = true;
      setIsPlaying(false);
      pauseSpeedTimer();

      if (isAnimatingRef.current) {
        if (sequenceRunningRef.current) {
          sequenceAbortRef.current = true;
        }
        return;
      }

      let cur = stepIndexRef.current;
      const distance = Math.abs(clamped - cur);
      if (distance === 0) {
        if (clamped === 0) resetSpeedTimer();
        if (playAfter && cur === 0) setIsPlaying(true);
        return;
      }

      const dir = clamped > cur ? 1 : -1;
      const baseStepMs =
        distance === 1
          ? 900
          : distance <= 3
          ? 640
          : distance <= 8
          ? 480
          : 380;
      const stepDuration =
        playSpeed === 3
          ? 28
          : Math.round(baseStepMs * (playSpeed === 0.5 ? 1.35 : playSpeed === 1.5 ? 0.72 : 1));

      sequenceAbortRef.current = false;
      sequenceRunningRef.current = true;
      isAnimatingRef.current = true;
      setIsAnimating(true);
      if (dir === 1) setGuideStarted(true);

      try {
        while (cur !== clamped && !sequenceAbortRef.current && isMountedRef.current) {
          const notation =
            dir === 1 ? solutionMoves[cur] : invertMove(solutionMoves[cur - 1]);
          playTurnSound(soundEnabled);
          await cubeRef.current?.animateMove(notation, stepDuration, playSpeed === 3 ? 'none' : 'tutorial');
          if (!isMountedRef.current) return;
          cur += dir;
          const nextState = applyMoves(solutionStartState, solutionMoves.slice(0, cur));
          const nextIds = applyMovesToArray(
            solutionStartStickerIds ?? createSolvedStickerIds(),
            solutionMoves.slice(0, cur),
          );
          setGuideFacelets(nextState);
          setGuideStickerIds(nextIds);
          if (!solutionIsPartial) {
            setFacelets(nextState);
            setStickerIds(nextIds);
          }
          setStepIndex(cur);
          stepIndexRef.current = cur;
          cubeRef.current?.snapToState(nextState, nextIds);
          prevMiniCubeRef.current?.snapToState(nextState, nextIds);
          nextMiniCubeRef.current?.snapToState(nextState, nextIds);
        }

        if (!isMountedRef.current) return;
        if (cur === 0) {
          resetSpeedTimer();
          if (solutionFocusFace) {
            setGuideStarted(false);
            cubeRef.current?.focusFace(solutionFocusFace);
          }
        }
        if (playAfter && cur === 0 && !sequenceAbortRef.current) {
          window.setTimeout(() => {
            if (isMountedRef.current && !sequenceAbortRef.current) {
              setIsPlaying(true);
            }
          }, playSpeed === 3 ? 16 : solutionFocusFace ? 900 : 600);
        } else if (cur === solutionMoves.length && !playAfter && !sequenceAbortRef.current) {
          playSolvedChord(soundEnabled);
        }
      } finally {
        sequenceRunningRef.current = false;
        isAnimatingRef.current = false;
        if (isMountedRef.current) setIsAnimating(false);
      }
    },
    [pauseSpeedTimer, playSpeed, resetSpeedTimer, solutionFocusFace, solutionIsPartial, solutionMoves, solutionStartState, solutionStartStickerIds, soundEnabled],
  );

  // Continuous zero-gap World-Record-pace Speed Solve loop (sub-2.0s / ~15-19 TPS with zero React/rAF inter-move stalls)
  useEffect(() => {
    if (playSpeed !== 3 || !isPlaying || view !== 'guide' || !solutionStartState) {
      return;
    }
    let cur = stepIndexRef.current;
    if (cur >= solutionMoves.length) {
      setIsPlaying(false);
      pauseSpeedTimer();
      return;
    }

    let cancelled = false;
    playAbortRef.current = false;

    const runBurst = async () => {
      while (isAnimatingRef.current && !cancelled && !playAbortRef.current && isMountedRef.current) {
        await new Promise((r) => window.setTimeout(r, 12));
      }
      if (cancelled || playAbortRef.current || !isMountedRef.current) return;

      cur = stepIndexRef.current;
      if (cur >= solutionMoves.length) {
        setIsPlaying(false);
        pauseSpeedTimer();
        return;
      }

      isAnimatingRef.current = true;
      setIsAnimating(true);
      setGuideStarted(true);
      startSpeedTimer();

      const startIds = solutionStartStickerIds ?? createSolvedStickerIds();
      const { buildSpeedSolvePlan } = await import('./cube/speedSolveProfile');
      if (cancelled || playAbortRef.current || !isMountedRef.current) {
        isAnimatingRef.current = false;
        setIsAnimating(false);
        return;
      }
      const speedPlan = buildSpeedSolvePlan(solutionMoves);
      try {
        while (
          cur < solutionMoves.length &&
          !cancelled &&
          !playAbortRef.current &&
          isMountedRef.current
        ) {
          const step = speedPlan[cur] ?? {
            notation: solutionMoves[cur],
            turnDurationMs: 74,
            pauseBeforeMs: 0,
            pitchBias: 1,
            volume: 0.9,
          };
          if (step.pauseBeforeMs > 0) {
            await new Promise((r) => window.setTimeout(r, step.pauseBeforeMs));
            if (cancelled || playAbortRef.current || !isMountedRef.current) break;
          }
          playTurnSound(soundEnabled, { pitchBias: step.pitchBias, volume: step.volume });
          await cubeRef.current?.animateMove(step.notation, step.turnDurationMs, 'speed');
          if (!isMountedRef.current) return;

          cur += 1;
          if (cur === solutionMoves.length) {
            pauseSpeedTimer();
          }
          const appliedSlice = solutionMoves.slice(0, cur);
          const nextState = applyMoves(solutionStartState, appliedSlice);
          const nextIds = applyMovesToArray(startIds, appliedSlice);
          cubeRef.current?.snapToState(nextState, nextIds);
          prevMiniCubeRef.current?.snapToState(nextState, nextIds);
          nextMiniCubeRef.current?.snapToState(nextState, nextIds);
          stepIndexRef.current = cur;
          setGuideFacelets(nextState);
          setGuideStickerIds(nextIds);
          if (!solutionIsPartial) {
            setFacelets(nextState);
            setStickerIds(nextIds);
          }
          setStepIndex(cur);
        }

        if (cur === solutionMoves.length && isMountedRef.current && !cancelled && !playAbortRef.current) {
          pauseSpeedTimer();
          playSolvedChord(soundEnabled);
          setIsPlaying(false);
        }
      } finally {
        isAnimatingRef.current = false;
        if (isMountedRef.current) setIsAnimating(false);
      }
    };

    void runBurst();

    return () => {
      cancelled = true;
      playAbortRef.current = true;
      pauseSpeedTimer();
    };
  }, [
    isPlaying,
    pauseSpeedTimer,
    playSpeed,
    solutionIsPartial,
    solutionMoves,
    solutionStartState,
    solutionStartStickerIds,
    soundEnabled,
    startSpeedTimer,
    view,
  ]);

  // Tutorial step-by-step playback timer for Solve Guide (0.5x / 1x / 1.5x reading paces)
  useEffect(() => {
    if (playSpeed === 3) return;
    if (!isPlaying || view !== 'guide') {
      if (speedStartPerfRef.current !== null && !isAnimatingRef.current) {
        pauseSpeedTimer();
      }
      return;
    }
    if (stepIndex >= solutionMoves.length) {
      setIsPlaying(false);
      pauseSpeedTimer();
      return;
    }
    if (isAnimating) return;

    playAbortRef.current = false;
    const gap = playSpeed === 0.5 ? 2200 : playSpeed === 1.5 ? 850 : 1400;
    const timer = window.setTimeout(() => {
      if (!playAbortRef.current) {
        stepForward();
      }
    }, stepIndex === 0 ? 1100 : gap);

    return () => window.clearTimeout(timer);
  }, [isAnimating, isPlaying, pauseSpeedTimer, playSpeed, solutionMoves.length, stepForward, stepIndex, view]);

  // After finishing the final move at that face's view, wait 3 seconds then smoothly recenter angle & zoom
  useEffect(() => {
    if (
      view !== 'guide' ||
      solutionMoves.length === 0 ||
      stepIndex !== solutionMoves.length ||
      isAnimating
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (isMountedRef.current) {
        cubeRef.current?.resetCamera();
      }
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [isAnimating, solutionMoves.length, stepIndex, view]);

  // Global keyboard shortcuts (non-intrusive)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h' && (view === 'studio' || view === 'guide')) {
        setDockOpen((o) => !o);
        return;
      }
      if (view === 'guide' && solutionMoves.length > 0) {
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          stepForward();
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          stepBackward();
        } else if (e.code === 'Space') {
          e.preventDefault();
          if (stepIndex >= solutionMoves.length) {
            jumpToStep(0, true);
          } else if (sequenceRunningRef.current) {
            sequenceAbortRef.current = true;
          } else {
            setIsPlaying((p) => !p);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [jumpToStep, solutionMoves.length, stepBackward, stepForward, stepIndex, view]);

  const activeCubeState = view === 'guide' && guideFacelets ? guideFacelets : facelets;
  const activeStickerIds = view === 'guide' && guideStickerIds ? guideStickerIds : stickerIds;
  const prevMoveNotation =
    view === 'guide' && stepIndex > 0 && stepIndex <= solutionMoves.length
      ? invertMove(solutionMoves[stepIndex - 1])
      : null;
  const activeMoveNotation =
    view === 'guide' && stepIndex < solutionMoves.length ? solutionMoves[stepIndex] : null;
  const activeMoveInfo = activeMoveNotation
    ? describeMove(activeMoveNotation, activeCubeState, lang)
    : null;
  const nextMoveNotation =
    view === 'guide' && stepIndex + 1 < solutionMoves.length ? solutionMoves[stepIndex + 1] : null;
  const nextMoveInfo = nextMoveNotation
    ? describeMove(nextMoveNotation, activeCubeState, lang)
    : null;
  const guideComplete = view === 'guide' && solutionMoves.length > 0 && stepIndex >= solutionMoves.length;

  const is3DView = stageView === 'studio' || stageView === 'guide';
  const dockBodyRef = useRef<HTMLDivElement | null>(null);
  const moveStripRef = useRef<HTMLDivElement | null>(null);
  const moveButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const moveStripScrollAnimRef = useRef<number | null>(null);
  const [dockBodyHeight, setDockBodyHeight] = useState(148);
  const [skinPanelHeight, setSkinPanelHeight] = useState(0);
  const [mobileGuideHeight, setMobileGuideHeight] = useState(0);

  const hasGuideMoves = stageView === 'guide' && solutionMoves.length > 0;
  const speedTimerTarget = hasGuideMoves && playSpeed === 3;
  const desktopGuideTarget = isLgDesktop && hasGuideMoves && guidePanelOpen;
  const mobileGuideTarget = !isLgDesktop && hasGuideMoves && guidePanelOpen && dockOpen;
  const skinDrawerTarget = stageView === 'studio' && skinPanelOpen && dockOpen;

  const speedTimerReveal = useSmoothPresence<HTMLDivElement>(speedTimerTarget, (el, eased) => {
    const y = (1 - eased) * -24;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(-50%, ${y.toFixed(2)}px, 0)`;
    el.style.pointerEvents = speedTimerTarget ? 'auto' : 'none';
  });

  const themeMenuReveal = useSmoothPresence<HTMLDivElement>(themeMenuOpen, (el, eased) => {
    const y = (1 - eased) * -14;
    const sc = 0.94 + eased * 0.06;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
    el.style.pointerEvents = themeMenuOpen ? 'auto' : 'none';
  });

  const desktopGuideReveal = useSmoothPresence<HTMLElement>(desktopGuideTarget, (el, eased) => {
    const x = (1 - eased) * 100;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(${x.toFixed(3)}%, 0, 0)`;
    el.style.pointerEvents = desktopGuideTarget ? 'auto' : 'none';
  });

  const mobileGuideReveal = useSmoothPresence<HTMLDivElement>(mobileGuideTarget, (el, eased) => {
    const y = (1 - eased) * 72;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    el.style.pointerEvents = mobileGuideTarget ? 'auto' : 'none';
  });

  const skinDrawerReveal = useSmoothPresence<HTMLDivElement>(skinDrawerTarget, (el, eased) => {
    const y = (1 - eased) * 72;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    el.style.pointerEvents = skinDrawerTarget ? 'auto' : 'none';
  });

  const miniCubesReveal = useSmoothPresence<HTMLDivElement>(hasGuideMoves, (el, eased) => {
    const y = (1 - eased) * 28;
    el.style.opacity = String(eased);
    el.style.pointerEvents = hasGuideMoves ? 'auto' : 'none';
    if (!isLgDesktop) {
      el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    }
  });

  const topObscuredPx = is3DView
    ? speedTimerTarget
      ? 56
      : solveError
      ? 52
      : 8
    : 0;
  const bottomObscuredPx = is3DView
    ? (dockOpen ? dockBodyHeight : 0) +
      (!isLgDesktop && hasGuideMoves ? 66 : 0) +
      (skinDrawerTarget ? skinPanelHeight : 0) +
      (mobileGuideTarget ? mobileGuideHeight : 0) +
      16
    : 0;
  const rightObscuredPx =
    is3DView && isLgDesktop && hasGuideMoves && guidePanelOpen
      ? isXlViewport
        ? 320
        : 300
      : 0;

  // Track previous tab index so full-page slides always travel left/right accurately
  const viewOrderRef = useRef<Record<AppView, number>>({ studio: 0, scanner: 1, net: 2, guide: 3, trivia: 4 });
  const prevViewRef = useRef<AppView>(stageView);
  const lastNonSamePrevRef = useRef<AppView>(stageView);
  if (prevViewRef.current !== stageView) {
    lastNonSamePrevRef.current = prevViewRef.current;
    prevViewRef.current = stageView;
  }

  // Smooth rAF transforms for persistent layers (zero CSS transition dependency)
  const layer3DRef = useSmoothRef<HTMLDivElement>(is3DView, (el, eased, raw) => {
    const x = (1 - eased) * -35;
    const sc = 0.96 + eased * 0.04;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(${x.toFixed(3)}%, 0, 0) scale(${sc.toFixed(4)})`;
    el.style.zIndex = is3DView ? '10' : raw > 0.001 ? '5' : '0';
    el.style.visibility = raw > 0.001 ? 'visible' : 'hidden';
    el.style.pointerEvents = is3DView ? 'auto' : 'none';
  });

  const layerScannerRef = useSmoothRef<HTMLDivElement>(stageView === 'scanner', (el, eased, raw) => {
    const fromIdx = viewOrderRef.current[lastNonSamePrevRef.current];
    const enterDir = fromIdx > 1 ? -1 : 1;
    const exitDir = stageView === 'studio' ? 1 : -1;
    const x = (1 - eased) * 100 * (stageView === 'scanner' ? enterDir : exitDir);
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(${x.toFixed(3)}%, 0, 0)`;
    el.style.zIndex = stageView === 'scanner' ? '10' : raw > 0.001 ? '5' : '0';
    el.style.visibility = raw > 0.001 ? 'visible' : 'hidden';
    el.style.pointerEvents = stageView === 'scanner' ? 'auto' : 'none';
  });

  const layerNetRef = useSmoothRef<HTMLDivElement>(stageView === 'net', (el, eased, raw) => {
    const fromIdx = viewOrderRef.current[lastNonSamePrevRef.current];
    const enterDir = fromIdx > 2 ? -1 : 1;
    const exitDir = stageView === 'guide' || stageView === 'trivia' ? -1 : 1;
    const x = (1 - eased) * 100 * (stageView === 'net' ? enterDir : exitDir);
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(${x.toFixed(3)}%, 0, 0)`;
    el.style.zIndex = stageView === 'net' ? '10' : raw > 0.001 ? '5' : '0';
    el.style.visibility = raw > 0.001 ? 'visible' : 'hidden';
    el.style.pointerEvents = stageView === 'net' ? 'auto' : 'none';
  });

  const layerTriviaRef = useSmoothRef<HTMLDivElement>(stageView === 'trivia', (el, eased, raw) => {
    const x = (1 - eased) * 100;
    el.style.opacity = String(eased);
    el.style.transform = `translate3d(${x.toFixed(3)}%, 0, 0)`;
    el.style.zIndex = stageView === 'trivia' ? '10' : raw > 0.001 ? '5' : '0';
    el.style.visibility = raw > 0.001 ? 'visible' : 'hidden';
    el.style.pointerEvents = stageView === 'trivia' ? 'auto' : 'none';
  });

  const dockStackRef = useSmoothNumberRef<HTMLDivElement>(
    dockOpen ? 0 : dockBodyHeight,
    (el, offsetY) => {
      el.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
    },
  );

  const dockBodyOpacityRef = useSmoothRef<HTMLDivElement>(dockOpen, (el, eased) => {
    el.style.opacity = String(eased);
    el.style.pointerEvents = dockOpen ? 'auto' : 'none';
  });

  const desktopMiniShiftXRef = useSmoothNumberRef<HTMLDivElement>(
    -rightObscuredPx * 0.5,
    (el, val) => {
      el.style.transform = `translate3d(${val.toFixed(2)}px, 0, 0)`;
    },
  );

  const desktopMiniShiftYRef = useSmoothNumberRef<HTMLDivElement>(
    (topObscuredPx - bottomObscuredPx) * 0.5,
    (el, val) => {
      el.style.transform = `translate3d(0, ${val.toFixed(2)}px, 0)`;
    },
  );

  const desktopGuideScrollRef = useSmoothNumberRef<HTMLDivElement>(
    dockOpen ? dockBodyHeight + 16 : 16,
    (el, val) => {
      el.style.paddingBottom = `${val.toFixed(1)}px`;
    },
  );

  useEffect(() => {
    const el = dockBodyRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setDockBodyHeight(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, solutionMoves.length]);

  useEffect(() => {
    const el = skinDrawerReveal.ref.current;
    if (!el) {
      setSkinPanelHeight(0);
      return;
    }
    const measure = () => setSkinPanelHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [skinDrawerReveal.mounted, skinDrawerReveal.ref]);

  useEffect(() => {
    const el = mobileGuideReveal.ref.current;
    if (!el) {
      setMobileGuideHeight(0);
      return;
    }
    const measure = () => setMobileGuideHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobileGuideReveal.mounted, mobileGuideReveal.ref, stepIndex]);

  // Keep the active move button centered in the horizontal move strip with smooth ease-out sliding
  useEffect(() => {
    if (moveStripScrollAnimRef.current !== null) {
      cancelAnimationFrame(moveStripScrollAnimRef.current);
      moveStripScrollAnimRef.current = null;
    }
    if (stageView !== 'guide' || !dockOpen || solutionMoves.length === 0) return;

    const container = moveStripRef.current;
    if (!container) return;
    if (container.scrollWidth <= container.clientWidth + 1) return;

    const targetIdx = Math.max(0, Math.min(stepIndex, solutionMoves.length - 1));
    const btn = moveButtonRefs.current[targetIdx];
    if (!btn) return;

    const maxScroll = container.scrollWidth - container.clientWidth;
    const rawTarget = btn.offsetLeft - container.clientWidth * 0.5 + btn.offsetWidth * 0.5;
    const targetScroll = Math.max(0, Math.min(maxScroll, rawTarget));
    const startScroll = container.scrollLeft;
    const delta = targetScroll - startScroll;

    if (Math.abs(delta) < 1) {
      container.scrollLeft = targetScroll;
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      container.scrollLeft = targetScroll;
      return;
    }

    const durationMs =
      playSpeed >= 3
        ? 115
        : Math.abs(delta) > container.clientWidth * 0.6
        ? 340
        : playSpeed >= 1.5
        ? 220
        : 280;
    const startTime = performance.now();

    const stepScroll = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      container.scrollLeft = startScroll + delta * eased;
      if (t < 1) {
        moveStripScrollAnimRef.current = requestAnimationFrame(stepScroll);
      } else {
        moveStripScrollAnimRef.current = null;
      }
    };

    moveStripScrollAnimRef.current = requestAnimationFrame(stepScroll);

    return () => {
      if (moveStripScrollAnimRef.current !== null) {
        cancelAnimationFrame(moveStripScrollAnimRef.current);
        moveStripScrollAnimRef.current = null;
      }
    };
  }, [dockOpen, playSpeed, solutionMoves.length, stageView, stepIndex]);

  const navItems: { id: AppView; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'studio', label: t.nav.studio, shortLabel: t.nav.studioShort, icon: Box },
    { id: 'scanner', label: t.nav.scanner, shortLabel: t.nav.scannerShort, icon: ScanLine },
    { id: 'net', label: t.nav.net, shortLabel: t.nav.netShort, icon: Grid3X3 },
    { id: 'guide', label: t.nav.guide, shortLabel: t.nav.guideShort, icon: Play },
    { id: 'trivia', label: t.nav.trivia, shortLabel: t.nav.triviaShort, icon: BookOpen },
  ];

  const handleHeaderCTA = () => {
    if (view === 'scanner') {
      if ((validation.valid && !validation.isSolved) || canSolvePartial) {
        handleSolve();
      } else {
        setView('studio');
      }
      return;
    }
    if (view === 'net') {
      handleSolve();
      return;
    }
    setView('scanner');
  };

  const headerIsScanAction = view !== 'scanner' && view !== 'net';
  const headerCTALabel =
    view === 'scanner' && validation.valid && !validation.isSolved
      ? solving
        ? t.header.solving
        : t.header.solveCube
      : view === 'scanner' && canSolvePartial && !validation.valid
      ? solving
        ? t.header.solving
        : t.header.solvePartial(Math.max(1, scannedFacesCount))
      : view === 'net'
      ? solving
        ? t.header.solving
        : canSolvePartial && !validation.valid
        ? t.header.solvePartial(Math.max(1, scannedFacesCount))
        : t.header.solveCube
      : t.header.scanCube;

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-[var(--studio-canvas)] text-[var(--studio-ink)] transition-colors duration-200">
      {/* Compact Single-Row Top Bar (Mobile/Tablet: Brand + Theme + Flags + CTA · Desktop >=1024px: 3-Zone Header) */}
      <header className="shrink-0 w-full max-w-full overflow-x-clip pt-safe bg-[var(--studio-surface)] border-b border-[var(--studio-border)] z-30">
        <div className="h-14 w-full flex items-center justify-between gap-2 lg:gap-6 px-3 sm:px-5 lg:px-6">
          {/* Zone 1: Brand Logo + Version Series */}
          <button
            type="button"
            onClick={() => setView('studio')}
            aria-label={t.nav.homeAria}
            title={APP_BUILD_SHA ? `${APP_VERSION_LABEL} (${APP_BUILD_SHA})` : APP_VERSION_LABEL}
            className="flex flex-col items-start justify-center shrink-0 cursor-pointer focus:outline-none py-0.5"
          >
            <img
              src={ayeescubeLogo}
              alt={t.metaTitle}
              width={116}
              height={56}
              draggable={false}
              className="h-8 sm:h-9 w-auto max-w-[116px] sm:max-w-[140px] object-contain select-none shrink-0"
            />
            <span className="mt-0.5 pl-0.5 text-[9.5px] sm:text-[10px] leading-none font-mono font-semibold tracking-tight text-[var(--studio-ink-muted)] tabular-nums">
              {APP_VERSION_LABEL}
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop >=1024px; Phone & Tablet use bottom thumb nav bar) */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-6" aria-label={t.nav.primaryAria}>
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative h-14 px-0.5 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'font-semibold text-[var(--studio-ink)]'
                      : 'font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500 rounded-t transition-[transform,translate,scale,opacity] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] origin-center ${
                      active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Background Selector + Bilingual UK/VN Switcher + Optional Install + Primary Action */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
            <div ref={themeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((o) => !o)}
                aria-label={t.header.chooseThemeAria}
                aria-expanded={themeMenuOpen}
                title={t.header.changeBackgroundTitle}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 sm:px-2.5 py-2 text-xs font-medium text-[var(--studio-ink)] hover:opacity-90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                  style={{ background: activeTheme.swatchGradient ?? activeTheme.swatchHex }}
                />
                <Palette className="w-3.5 h-3.5 text-[var(--studio-ink-muted)] hidden sm:block" />
                <span className="hidden xl:inline">{t.themes[activeTheme.id]}</span>
              </button>

              {themeMenuReveal.mounted && (
                <div
                  ref={themeMenuReveal.ref}
                  role="menu"
                  aria-hidden={!themeMenuOpen}
                  aria-label={t.header.backgroundOptionsAria}
                  className="absolute right-0 mt-2 w-44 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 shadow-xl z-40 origin-top-right will-change-[transform,opacity]"
                >
                  <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--studio-ink-muted)]">
                    {t.header.studioBackground}
                  </p>
                  {STUDIO_THEME_ORDER.map((tid) => {
                    const opt = STUDIO_THEMES[tid];
                    const selected = studioThemeId === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          setStudioThemeId(tid);
                          setThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 font-semibold'
                            : 'text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                            style={{ background: opt.swatchGradient ?? opt.swatchHex }}
                          />
                          {t.themes[tid]}
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <LanguageSwitcher />

            <PWAInstallButton />

            <button
              type="button"
              onClick={handleHeaderCTA}
              disabled={solving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {headerIsScanAction && <Camera className="w-3.5 h-3.5 shrink-0" />}
              <span className="sm:hidden">{headerIsScanAction ? t.header.scanShort : headerCTALabel}</span>
              <span className="hidden sm:inline">{headerCTALabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area — Layered GPU-Composited Directional Page Transitions */}
      <main className="relative flex-1 min-h-0 overflow-hidden bg-[var(--studio-canvas)]">
        {/* Layer 1: 3D Studio & Solve Guide (Single Persistent WebGL Canvas — rAF Ease-In-Out Slide) */}
        <div
          ref={layer3DRef}
          aria-hidden={!is3DView}
          style={{
            backgroundColor: `#${activeTheme.sceneBg.toString(16).padStart(6, '0')}`,
          }}
          className="absolute inset-0 overflow-hidden will-change-[transform,opacity]"
        >
          {activeTheme.hasKineticBackdrop && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 56% 48% at 72% 28%, rgba(239,68,68,0.16), transparent 72%), radial-gradient(ellipse 56% 48% at 26% 58%, rgba(16,185,129,0.15), transparent 72%), radial-gradient(circle at 50% 44%, rgba(255,255,255,0.045), transparent 62%), #090b10',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.065]"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                  maskImage:
                    'radial-gradient(ellipse 72% 64% at 50% 46%, black 18%, transparent 78%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 72% 64% at 50% 46%, black 18%, transparent 78%)',
                }}
              />
            </>
          )}
          {/* Full-Viewport 3D Cube Stage (never resized by drawers — optical centering animates inside WebGL) */}
          {stage3DReady && (
            <ViewErrorBoundary label="3D Studio">
              <Suspense fallback={null}>
                <Cube3D
                  ref={cubeRef}
                  facelets={activeCubeState}
                  stickerIds={activeStickerIds}
                  skin={cubeSkin}
                  previewMove={view === 'guide' && isPlaying && playSpeed === 3 ? null : activeMoveNotation}
                  initialFace={view === 'guide' && !guideStarted ? solutionFocusFace : null}
                  autoFocusPreview={view === 'guide' && !(isPlaying && playSpeed === 3) && (guideStarted || !solutionFocusFace)}
                  showLetters={showLetters}
                  theme={activeTheme}
                  lighting3D={lighting3D}
                  soundEnabled={soundEnabled}
                  topObscuredPx={topObscuredPx}
                  bottomObscuredPx={bottomObscuredPx}
                  rightObscuredPx={rightObscuredPx}
                  allowSliceDrag={!isAnimating && is3DView}
                  onSliceDragStart={handleSliceDragStart}
                  onSliceDetent={handleSliceDetent}
                  onSliceTurnDecision={handleSliceTurnDecision}
                  onSliceTurnCommit={handleSliceTurnCommit}
                  onLockStateChange={setCubeLockState}
                  colorOverrides={
                    useScannedColors && Object.keys(remappedColorHex).length > 0
                      ? remappedColorHex
                      : undefined
                  }
                />
              </Suspense>
            </ViewErrorBoundary>
          )}

          {/* Desktop (>=1024px) Wide-Stage Flanking Mini-Cubes — Centered Symmetrically Beside the Main Cube */}
          {isLgDesktop && miniCubesReveal.mounted && (
            <div
              ref={miniCubesReveal.ref}
              className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center will-change-[transform,opacity]"
            >
              <div ref={desktopMiniShiftXRef} className="w-full flex items-center justify-center will-change-transform">
                <div
                  ref={desktopMiniShiftYRef}
                  style={{ width: `min(740px, calc((100% - ${rightObscuredPx}px) * 0.9))` }}
                  className="flex items-center justify-between px-2 xl:px-4 will-change-transform"
                >
                  <button
                    type="button"
                    onClick={stepBackward}
                    disabled={!prevMoveNotation || isAnimating}
                    aria-label={t.guide.prevCubeAria(prevMoveNotation)}
                    title={t.guide.prevTitle}
                    style={{
                      pointerEvents: hasGuideMoves ? 'auto' : 'none',
                    }}
                  className={`flex flex-col items-center gap-1 rounded-2xl p-2 transition-[transform,opacity,background-color] duration-300 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    !prevMoveNotation
                      ? 'opacity-35 grayscale-[25%] cursor-not-allowed'
                      : isAnimating
                      ? 'cursor-wait'
                      : 'hover:scale-[1.04] active:scale-[0.97] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
                  }`}
                >
                  <div className="w-24 h-24 xl:w-32 xl:h-32 pointer-events-none">
                    <Suspense fallback={null}>
                      <Cube3D
                        ref={prevMiniCubeRef}
                        mini
                        facelets={activeCubeState}
                        stickerIds={activeStickerIds}
                        skin={cubeSkin}
                        previewMove={prevMoveNotation}
                        autoFocusPreview
                        showLetters={showLetters}
                        theme={activeTheme}
                        lighting3D={lighting3D}
                        allowSliceDrag={false}
                        colorOverrides={
                          useScannedColors && Object.keys(remappedColorHex).length > 0
                            ? remappedColorHex
                            : undefined
                        }
                      />
                    </Suspense>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-[var(--studio-ink)] whitespace-nowrap">
                    <ChevronLeft className="w-3.5 h-3.5 text-[var(--studio-ink-muted)] shrink-0" />
                    <span>{t.guide.previousCubeLabel}</span>
                    {prevMoveNotation && (
                      <span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums">
                        {prevMoveNotation}
                      </span>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={stepForward}
                  disabled={!activeMoveNotation || guideComplete || isAnimating}
                  aria-label={t.guide.nextCubeAria(activeMoveNotation)}
                  title={t.guide.nextTitle}
                  style={{
                    pointerEvents: hasGuideMoves ? 'auto' : 'none',
                  }}
                  className={`flex flex-col items-center gap-1 rounded-2xl p-2 transition-[transform,opacity,background-color] duration-300 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    !activeMoveNotation || guideComplete
                      ? 'opacity-35 grayscale-[25%] cursor-not-allowed'
                      : isAnimating
                      ? 'cursor-wait'
                      : 'hover:scale-[1.04] active:scale-[0.97] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
                  }`}
                >
                  <div className="w-24 h-24 xl:w-32 xl:h-32 pointer-events-none">
                    <Suspense fallback={null}>
                      <Cube3D
                        ref={nextMiniCubeRef}
                        mini
                        facelets={activeCubeState}
                        stickerIds={activeStickerIds}
                        skin={cubeSkin}
                        previewMove={activeMoveNotation}
                        autoFocusPreview
                        showLetters={showLetters}
                        theme={activeTheme}
                        lighting3D={lighting3D}
                        allowSliceDrag={false}
                        colorOverrides={
                          useScannedColors && Object.keys(remappedColorHex).length > 0
                            ? remappedColorHex
                            : undefined
                        }
                      />
                    </Suspense>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-[var(--studio-ink)] whitespace-nowrap">
                    <span>{t.guide.nextCubeLabel}</span>
                    {activeMoveNotation && (
                      <span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums">
                        {activeMoveNotation}
                      </span>
                    )}
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--studio-ink-muted)] shrink-0" />
                  </span>
                </button>
                </div>
              </div>
            </div>
          )}

          {/* Speed Mode Live Stopwatch — Slim single-row bar cleared above the 3D cube */}
          {speedTimerReveal.mounted && (
            <div
              ref={speedTimerReveal.ref}
              aria-live="polite"
              style={{
                left: `calc(50% - ${rightObscuredPx * 0.5}px)`,
              }}
              className="absolute top-2.5 z-20 max-w-[calc(100%-24px)] will-change-[transform,opacity]"
            >
              <div
                className={`h-9 inline-flex items-center gap-2 sm:gap-2.5 rounded-full border px-3 sm:px-3.5 shadow-md backdrop-blur-md transition-colors duration-300 ${
                  guideComplete && speedElapsedMs > 0
                    ? 'border-emerald-500/45 bg-emerald-50/95 dark:bg-emerald-950/90 text-emerald-900 dark:text-emerald-100'
                    : speedRunning
                    ? 'border-blue-500/45 bg-[var(--studio-surface)]/95 text-[var(--studio-ink)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)]/95 text-[var(--studio-ink)]'
                }`}
              >
                <Timer
                  className={`w-3.5 h-3.5 shrink-0 ${
                    guideComplete && speedElapsedMs > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : speedRunning
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-[var(--studio-ink-muted)]'
                  }`}
                />
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75 whitespace-nowrap truncate">
                  {guideComplete && speedElapsedMs > 0
                    ? t.guide.speedTimerDone
                    : t.guide.speedTimerLabel}
                </span>
                <span className="font-mono text-sm sm:text-base font-bold tabular-nums tracking-tight whitespace-nowrap">
                  {speedElapsedMs >= 60000
                    ? `${Math.floor(speedElapsedMs / 60000)}:${((speedElapsedMs % 60000) / 1000)
                        .toFixed(2)
                        .padStart(5, '0')}`
                    : `${(speedElapsedMs / 1000).toFixed(2)}s`}
                </span>
                <span className="font-mono text-[11px] font-medium opacity-75 tabular-nums whitespace-nowrap">
                  {speedElapsedMs > 100 && stepIndex > 0
                    ? t.guide.speedTimerTps((stepIndex / (speedElapsedMs / 1000)).toFixed(1))
                    : t.guide.speedTimerMoves(solutionMoves.length)}
                </span>
                {speedElapsedMs > 0 && !isPlaying && (
                  <button
                    type="button"
                    onClick={() => jumpToStep(0)}
                    disabled={isAnimating}
                    aria-label={t.guide.speedTimerResetAria}
                    title={t.guide.speedTimerResetAria}
                    className="ml-0.5 p-1 rounded-full border border-current/15 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Transient inline validation error only when needed */}
          {solveError && is3DView && (
            <div className="absolute top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 sm:max-w-md rounded-xl border border-amber-500/35 bg-amber-50 dark:bg-amber-950/95 px-4 py-2 text-xs font-medium text-amber-900 dark:text-amber-100 shadow-sm text-center toast-enter">
              {solveError}
            </div>
          )}

          {/* Desktop (>=1024px) Practice Guide Drawer — rAF Ease-In-Out Slide */}
          {desktopGuideReveal.mounted && (
            <aside
              ref={desktopGuideReveal.ref}
              aria-hidden={!desktopGuideTarget}
              className="hidden lg:flex lg:flex-col absolute top-0 right-0 bottom-0 z-20 w-[300px] xl:w-[320px] border-l border-[var(--studio-border)] bg-[var(--studio-surface)] shadow-xl will-change-[transform,opacity]"
            >
              <div
                ref={desktopGuideScrollRef}
                className="w-full h-full p-4 flex flex-col gap-3 overflow-y-auto subtle-scroll"
              >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {t.guide.title}
                      </p>
                      <p className="text-xs text-[var(--studio-ink-muted)] mt-0.5 tabular-nums">
                        {guideComplete
                          ? t.guide.allStepsDone(solutionMoves.length)
                          : isPlaying
                          ? t.guide.guidingSlowly
                          : t.guide.pausedReady}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGuidePanelOpen(false)}
                      className="rounded-md px-2 py-1 text-[11px] font-medium text-[var(--studio-ink-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-ink)] cursor-pointer"
                    >
                      {t.guide.hide}
                    </button>
                  </div>

                  {!guideComplete && activeMoveInfo && activeMoveNotation ? (
                    <>
                      <div className="flex items-center gap-3 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-2.5">
                        <Suspense fallback={null}>
                          <MoveDiagram notation={activeMoveNotation} size={46} />
                        </Suspense>
                        <div className="min-w-0">
                          <p className="font-mono text-base font-bold text-[var(--studio-ink)] leading-tight">
                            {activeMoveInfo.notation}
                          </p>
                          <p className="text-xs font-semibold text-[var(--studio-ink)]">
                            {activeMoveInfo.faceName} ({activeMoveInfo.colorName})
                          </p>
                          <p className="text-[11px] text-[var(--studio-ink-muted)]">
                            {activeMoveInfo.directionLabel}
                          </p>
                        </div>
                      </div>

                      <ol className="space-y-1.5 text-xs text-[var(--studio-ink-muted)] leading-relaxed">
                        <li>
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.holdPrefix}</span>
                          {solutionFocusFace
                            ? t.guide.holdFocusedFace(solutionFocusFace)
                            : t.guide.holdDefault}
                        </li>
                        <li>
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.turnPrefix}</span>
                          {activeMoveInfo.instruction}
                        </li>
                        <li>
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.tipPrefix}</span>
                          {t.guide.tipBody}
                        </li>
                      </ol>

                      {nextMoveInfo && (
                        <div className="border-t border-[var(--studio-border)] pt-2 text-[11px] text-[var(--studio-ink-muted)]">
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.upNext}</span>
                          <span className="font-mono font-semibold text-[var(--studio-ink)]">
                            {nextMoveInfo.notation}
                          </span>{' '}
                          · {nextMoveInfo.faceName} ({nextMoveInfo.colorName})
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                      {solutionIsPartial ? t.guide.completePartialNote : t.guide.completeFullNote}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (guideComplete) {
                          jumpToStep(0, true);
                        } else if (sequenceRunningRef.current) {
                          sequenceAbortRef.current = true;
                        } else {
                          setIsPlaying((p) => !p);
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlaying
                        ? t.guide.pauseGuide
                        : guideComplete
                        ? t.guide.replaySlowly
                        : t.guide.autoGuide}
                    </button>
                    <button
                      type="button"
                      onClick={() => cubeRef.current?.resetCamera()}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--studio-ink)] hover:opacity-90 cursor-pointer whitespace-nowrap"
                      title={t.guide.resetCameraTitle}
                    >
                      {t.guide.resetView}
                    </button>
                  </div>

                  <p className="text-[10px] text-[var(--studio-ink-muted)] text-center">
                    {t.guide.shortcutsHint}
                  </p>
                </div>
              </aside>
            )}

            {/* Grounded Collapsible Bottom Control Stack (rAF translate3d — Ease-In-Out Slide) */}
            <div
              ref={dockStackRef}
              className="absolute inset-x-0 bottom-0 z-[25] pointer-events-none will-change-transform"
            >
              {/* Photo Skin Panel — rAF Ease-In-Out Slide */}
              {skinDrawerReveal.mounted && (
                <div
                  ref={skinDrawerReveal.ref}
                  aria-hidden={!skinDrawerTarget}
                  className="max-w-[1040px] mx-auto px-3 pb-2 will-change-[transform,opacity]"
                >
                  <Suspense fallback={null}>
                    <SkinPanel
                      skin={cubeSkin}
                      onChangeSkin={setCubeSkin}
                      onClose={() => setSkinPanelOpen(false)}
                      onFocusFront={() => cubeRef.current?.resetCamera()}
                      onFocusBack={() => cubeRef.current?.focusBack()}
                      onFocusFace={(face) => cubeRef.current?.focusFace(face)}
                      isSolved={validation.isSolved}
                      onResetSolved={handleResetSolved}
                    />
                  </Suspense>
                </div>
              )}

              {/* Mobile & Tablet (<1024px) Practice Guide Sheet — rAF Ease-In-Out Slide */}
              {mobileGuideReveal.mounted && (
                <div
                  ref={mobileGuideReveal.ref}
                  aria-hidden={!mobileGuideTarget}
                  className="lg:hidden max-w-[680px] mx-auto px-3 pb-2 will-change-[transform,opacity]"
                >
                  <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)]/95 backdrop-blur-md shadow-lg p-2.5 flex flex-col gap-1.5 max-h-[26dvh] overflow-y-auto no-scrollbar">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 truncate">
                        {t.guide.title} ·{' '}
                        {guideComplete
                          ? t.guide.allStepsDone(solutionMoves.length)
                          : isPlaying
                          ? t.guide.guidingSlowly
                          : t.guide.pausedReady}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => cubeRef.current?.resetCamera()}
                          className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--studio-ink)] whitespace-nowrap cursor-pointer"
                        >
                          {t.guide.resetView}
                        </button>
                        <button
                          type="button"
                          onClick={() => setGuidePanelOpen(false)}
                          className="rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] whitespace-nowrap cursor-pointer"
                        >
                          {t.guide.hide}
                        </button>
                      </div>
                    </div>
                    {!guideComplete && activeMoveInfo ? (
                      <ol className="space-y-1 text-xs text-[var(--studio-ink-muted)] leading-snug">
                        <li>
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.holdPrefix}</span>
                          {solutionFocusFace
                            ? t.guide.holdFocusedFace(solutionFocusFace)
                            : t.guide.holdDefault}
                        </li>
                        <li>
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.turnPrefix}</span>
                          {activeMoveInfo.instruction}
                        </li>
                        {nextMoveInfo && (
                          <li>
                            <span className="font-semibold text-[var(--studio-ink)]">{t.guide.upNext}</span>
                            <span className="font-mono font-semibold text-[var(--studio-ink)]">
                              {nextMoveInfo.notation}
                            </span>{' '}
                            · {nextMoveInfo.faceName} ({nextMoveInfo.colorName})
                          </li>
                        )}
                      </ol>
                    ) : (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">
                        {solutionIsPartial ? t.guide.completePartialNote : t.guide.completeFullNote}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Mobile & Tablet (<1024px) Dedicated Mini-Cube Strip — rAF Ease-In-Out Slide */}
              {!isLgDesktop && miniCubesReveal.mounted && (
                <div
                  ref={miniCubesReveal.ref}
                  className="grid grid-cols-2 gap-2 px-3 pb-1.5 sm:px-6 max-w-[680px] w-full mx-auto will-change-[transform,opacity]"
                >
                  <button
                    type="button"
                    onClick={stepBackward}
                    disabled={!prevMoveNotation || isAnimating}
                    aria-label={t.guide.prevCubeAria(prevMoveNotation)}
                    title={t.guide.prevTitle}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1 transition-[transform,translate,scale,opacity,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      !prevMoveNotation
                        ? 'opacity-35 grayscale-[25%] cursor-not-allowed'
                        : isAnimating
                        ? 'cursor-wait'
                        : 'hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.98] cursor-pointer'
                    }`}
                  >
                    <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 pointer-events-none">
                      <Suspense fallback={null}>
                        <Cube3D
                          ref={prevMiniCubeRef}
                          mini
                          facelets={activeCubeState}
                          stickerIds={activeStickerIds}
                          skin={cubeSkin}
                          previewMove={prevMoveNotation}
                          autoFocusPreview
                          showLetters={showLetters}
                          theme={activeTheme}
                          lighting3D={lighting3D}
                          allowSliceDrag={false}
                          colorOverrides={
                            useScannedColors && Object.keys(remappedColorHex).length > 0
                              ? remappedColorHex
                              : undefined
                          }
                        />
                      </Suspense>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-[var(--studio-ink)] whitespace-nowrap min-w-0">
                      <ChevronLeft className="w-3.5 h-3.5 text-[var(--studio-ink-muted)] shrink-0" />
                      <span className="truncate">{t.guide.previousCubeLabel}</span>
                      {prevMoveNotation && (
                        <span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums ml-0.5">
                          {prevMoveNotation}
                        </span>
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={stepForward}
                    disabled={!activeMoveNotation || guideComplete || isAnimating}
                    aria-label={t.guide.nextCubeAria(activeMoveNotation)}
                    title={t.guide.nextTitle}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1 transition-[transform,translate,scale,opacity,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      !activeMoveNotation || guideComplete
                        ? 'opacity-35 grayscale-[25%] cursor-not-allowed'
                        : isAnimating
                        ? 'cursor-wait'
                        : 'hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.98] cursor-pointer'
                    }`}
                  >
                    <span className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-[var(--studio-ink)] whitespace-nowrap min-w-0">
                      <span className="truncate">{t.guide.nextCubeLabel}</span>
                      {activeMoveNotation && (
                        <span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums ml-0.5">
                          {activeMoveNotation}
                        </span>
                      )}
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--studio-ink-muted)] shrink-0" />
                    </span>
                    <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 pointer-events-none">
                      <Suspense fallback={null}>
                        <Cube3D
                          ref={nextMiniCubeRef}
                          mini
                          facelets={activeCubeState}
                          stickerIds={activeStickerIds}
                          skin={cubeSkin}
                          previewMove={activeMoveNotation}
                          autoFocusPreview
                          showLetters={showLetters}
                          theme={activeTheme}
                          lighting3D={lighting3D}
                          allowSliceDrag={false}
                          colorOverrides={
                            useScannedColors && Object.keys(remappedColorHex).length > 0
                              ? remappedColorHex
                              : undefined
                          }
                        />
                      </Suspense>
                    </div>
                  </button>
                </div>
              )}

              {/* Slim Collapse Handle Tab (+ Desktop Studio Legend Whisper on Left) */}
              <div className="relative flex justify-center items-center">
                {stageView === 'studio' && (
                  <div className="pointer-events-none hidden lg:flex items-center gap-3 absolute left-5 bottom-1.5 text-[11px] text-[var(--studio-ink-muted)] opacity-75 select-none">
                    <span>
                      {cubeLockState.mode === 'turning' && cubeLockState.face
                        ? t.studio.lockedTurning(cubeLockState.face)
                        : cubeLockState.mode === 'locked'
                        ? t.studio.lockedView
                        : t.studio.dragHintDesktop}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-[2px] border"
                          style={{ backgroundColor: COLORS.W.hex, borderColor: COLORS.W.borderHex }}
                        />
                        {t.studio.legendTop}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-[2px] border"
                          style={{ backgroundColor: COLORS.G.hex, borderColor: COLORS.G.borderHex }}
                        />
                        {t.studio.legendFront}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-[2px] border"
                          style={{ backgroundColor: COLORS.R.hex, borderColor: COLORS.R.borderHex }}
                        />
                        {t.studio.legendRight}
                      </span>
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setDockOpen((o) => !o)}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-1 text-[11px] font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors cursor-pointer"
                  title={t.dock.toggleTitle}
                >
                  {dockOpen ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>{t.dock.hideControls}</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>{t.dock.showControls}</span>
                      {hasGuideMoves && (
                        <span className="font-mono text-blue-600 dark:text-blue-400 font-semibold">
                          · {t.studio.stepOf(
                            Math.min(stepIndex + (guideComplete ? 0 : 1), solutionMoves.length),
                            solutionMoves.length,
                            guideComplete,
                            solutionIsPartial ? Math.max(1, solutionScannedFaces) : null,
                          )}
                        </span>
                      )}
                    </>
                  )}
                </button>
              </div>

              {/* Collapsible Dock Body — Glides off bottom edge with rAF opacity fade */}
              <div
                ref={(node) => {
                  dockBodyRef.current = node;
                  dockBodyOpacityRef.current = node;
                }}
                aria-hidden={!dockOpen}
                className="w-full border-t border-[var(--studio-border)] bg-[var(--studio-surface)] will-change-[opacity]"
              >
                <div className="max-w-[1040px] mx-auto px-3 py-2.5 sm:px-6 sm:py-3">
                  {stageView === 'studio' ? (
                    <div key="dock-studio" className="flex flex-col gap-2.5 panel-content-enter">
                        {/* Row 1: Primary Studio Actions + Inline Status */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <button
                              type="button"
                              onClick={handleSolve}
                              disabled={solving || validation.isSolved}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-[var(--studio-surface-subtle)] disabled:text-[var(--studio-ink-muted)] disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {solving ? t.dock.solving : t.dock.solveCube}
                            </button>

                            <button
                              type="button"
                              onClick={handleScramble}
                              disabled={isAnimating}
                              aria-label={t.dock.scrambleAria}
                              title={t.dock.scramble}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-[var(--studio-ink)] hover:opacity-90 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Shuffle className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{t.dock.scramble}</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleUndoTurn}
                              disabled={turnHistory.length === 0 || isAnimating}
                              aria-label={t.dock.undoAria}
                              title={t.dock.undo}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 sm:py-2 text-xs font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{t.dock.undo}</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleResetSolved}
                              disabled={isAnimating}
                              className="rounded-lg px-2 py-1.5 sm:py-2 text-xs font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {t.dock.reset}
                            </button>

                            <span className="hidden md:inline-block text-[11px] font-medium text-[var(--studio-ink-muted)] pl-1 whitespace-nowrap">
                              ·{' '}
                              {validation.isSolved
                                ? t.studio.cubeSolved
                                : validation.valid
                                ? t.studio.readyToSolve
                                : canSolvePartial
                                ? t.studio.partialScan(Math.max(1, scannedFacesCount))
                                : t.studio.needsReview}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <button
                              type="button"
                              onClick={() => setLighting3D((v) => !v)}
                              aria-pressed={lighting3D}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                                !lighting3D
                                  ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                              }`}
                              title={lighting3D ? t.dock.lightingOnTitle : t.dock.lightingOffTitle}
                            >
                              {lighting3D ? (
                                <Sun className="w-3.5 h-3.5" />
                              ) : (
                                <SunDim className="w-3.5 h-3.5" />
                              )}
                              <span>{lighting3D ? t.dock.light3d : t.dock.flat}</span>
                            </button>
                            {(() => {
                              const hasScanned = Object.keys(calibratedPalette).length > 0;
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (hasScanned) setUseScannedColors((s) => !s);
                                  }}
                                  disabled={!hasScanned}
                                  aria-pressed={hasScanned && useScannedColors}
                                  className={`rounded-lg border px-2.5 py-1.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                                    !hasScanned
                                      ? 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] opacity-50 cursor-not-allowed'
                                      : useScannedColors
                                      ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400 cursor-pointer'
                                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] cursor-pointer'
                                  }`}
                                  title={hasScanned ? t.dock.scannedTitle : t.dock.vividDisabledTitle}
                                >
                                  {hasScanned && useScannedColors ? t.dock.scanned : t.dock.vivid}
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => setShowLetters((s) => !s)}
                              className={`rounded-lg border px-2.5 py-1.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                                showLetters
                                  ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                              }`}
                              title={t.dock.labelsTitle}
                            >
                              {t.dock.labels}
                            </button>
                            <button
                              type="button"
                              onClick={() => cubeRef.current?.resetCamera()}
                              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 sm:py-2 text-xs font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors whitespace-nowrap cursor-pointer"
                              title={t.dock.recenterTitle}
                            >
                              {t.dock.recenter}
                            </button>
                            <button
                              type="button"
                              onClick={() => cubeRef.current?.focusBack()}
                              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 sm:py-2 text-xs font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors whitespace-nowrap cursor-pointer"
                              title={t.dock.backTitle}
                            >
                              {t.dock.back}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSkinPanelOpen((o) => !o)}
                              aria-pressed={skinPanelOpen}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                                skinPanelOpen || hasAnySkinLocal(cubeSkin)
                                  ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                              }`}
                              title={t.dock.skinTitle}
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>{t.dock.skin}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSoundEnabled((s) => !s)}
                              aria-label={soundEnabled ? t.dock.muteAria : t.dock.unmuteAria}
                              className="p-1.5 sm:p-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors cursor-pointer"
                            >
                              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Row 2: Tactile Face-Turn Buttons (zero ugly scrollbar) */}
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
                          <span className="text-xs font-medium text-[var(--studio-ink-muted)] mr-0.5 whitespace-nowrap shrink-0">
                            {t.dock.turn}
                          </span>
                          {(['U', "U'", 'R', "R'", 'F', "F'", 'D', "D'", 'L', "L'", 'B', "B'"] as const).map(
                            (move) => (
                              <button
                                key={move}
                                type="button"
                                disabled={isAnimating}
                                onClick={() => performTurn(move)}
                                className="h-8 sm:h-9 min-w-[34px] px-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] font-mono text-xs font-semibold text-[var(--studio-ink)] hover:border-blue-500/50 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                              >
                                {move}
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    ) : solutionMoves.length > 0 ? (
                      <div key="dock-guide" className="flex flex-col gap-2.5 panel-content-enter">
                        {/* Row 1: Step Counter + Active Instruction + Guide Toggle + Playback Controls */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                              {activeMoveNotation && !guideComplete ? (
                                <Suspense fallback={null}>
                                  <MoveDiagram notation={activeMoveNotation} size={40} />
                                </Suspense>
                              ) : (
                                <div
                                  className="w-10 h-10 rounded-lg border border-emerald-500/35 bg-emerald-500/10 flex items-center justify-center text-emerald-500"
                                  aria-hidden="true"
                                >
                                  <Check className="w-5 h-5" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="h-6 flex items-center justify-between gap-2">
                                <span className="text-xs font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400 truncate">
                                  {t.studio.stepOf(
                                    Math.min(stepIndex + (guideComplete ? 0 : 1), solutionMoves.length),
                                    solutionMoves.length,
                                    guideComplete,
                                    solutionIsPartial ? Math.max(1, solutionScannedFaces) : null,
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setGuidePanelOpen((o) => !o)}
                                  aria-expanded={guidePanelOpen}
                                  className={`shrink-0 h-6 inline-flex items-center rounded-md border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                    guidePanelOpen
                                      ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                      : 'border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                                  }`}
                                >
                                  {guidePanelOpen ? t.guide.hide : t.guide.showGuide}
                                </button>
                              </div>
                              <p className="h-5 leading-5 truncate text-xs font-mono tabular-nums font-semibold text-[var(--studio-ink)] mt-0.5">
                                {guideComplete
                                  ? t.guide.movesDone(solutionMoves.length)
                                  : `${activeMoveInfo?.notation} · ${activeMoveInfo?.directionLabel}`}
                              </p>
                              <p className="h-[34px] sm:h-[38px] overflow-hidden text-xs sm:text-[13px] font-medium text-[var(--studio-ink)] leading-[17px] sm:leading-[19px] line-clamp-2 mt-0.5">
                                {guideComplete
                                  ? solutionIsPartial
                                    ? t.guide.estimatedSolvedFooter
                                    : t.guide.fullSolvedFooter
                                  : activeMoveInfo?.instruction}
                              </p>
                              {solutionIsPartial && !guideComplete && (
                                <p className="h-4 leading-4 truncate text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                                  {t.guide.estimatedFrom(Math.max(1, solutionScannedFaces))}{' '}
                                  <button
                                    type="button"
                                    onClick={() => setView('scanner')}
                                    className="underline font-medium cursor-pointer"
                                  >
                                    {t.guide.scanNextFace}
                                  </button>
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Single-Row Playback Controls (all fit cleanly without orphaned wrap) */}
                          <div className="flex items-center justify-between md:justify-end gap-1.5 sm:gap-2 shrink-0 flex-nowrap">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => jumpToStep(0)}
                                disabled={stepIndex === 0 || isAnimating}
                                aria-label={t.guide.restartAria}
                                title={t.guide.restartTitle}
                                className="p-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink)] hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <SkipBack className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={stepBackward}
                                disabled={stepIndex === 0 || isAnimating}
                                aria-label={t.guide.prevAria}
                                title={t.guide.prevTitle}
                                className="p-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink)] hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (guideComplete) {
                                    jumpToStep(0, true);
                                  } else if (sequenceRunningRef.current) {
                                    sequenceAbortRef.current = true;
                                  } else {
                                    setIsPlaying((p) => !p);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                                {isPlaying ? t.guide.pause : guideComplete ? t.guide.replay : t.guide.play}
                              </button>
                              <button
                                type="button"
                                onClick={stepForward}
                                disabled={guideComplete || isAnimating}
                                aria-label={t.guide.nextAria}
                                title={t.guide.nextTitle}
                                className="p-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink)] hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <select
                                aria-label={t.guide.speedAria}
                                value={playSpeed}
                                onChange={(e) => {
                                  const next = Number(e.target.value) as 0.5 | 1 | 1.5 | 3;
                                  setPlaySpeed(next);
                                  if (next !== 3) {
                                    resetSpeedTimer();
                                  }
                                }}
                                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 py-2 text-xs font-medium text-[var(--studio-ink)] cursor-pointer"
                              >
                                <option value={0.5}>{t.guide.speedSlow}</option>
                                <option value={1}>{t.guide.speedPractice}</option>
                                <option value={1.5}>{t.guide.speedSteady}</option>
                                <option value={3}>{t.guide.speedFast}</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setLighting3D((v) => !v)}
                                aria-pressed={lighting3D}
                                aria-label={lighting3D ? t.guide.lightingOnAria : t.guide.lightingOffAria}
                                title={lighting3D ? t.guide.lightingOnTitle : t.guide.lightingOffTitle}
                                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                                  !lighting3D
                                    ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                    : 'border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                                }`}
                              >
                                {lighting3D ? (
                                  <Sun className="w-4 h-4" />
                                ) : (
                                  <SunDim className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Row 2: Move Sequence Strip (smoothly slides left/right with active step on mobile, wraps cleanly on sm+) */}
                        <div
                          ref={moveStripRef}
                          onPointerDown={() => {
                            if (moveStripScrollAnimRef.current !== null) {
                              cancelAnimationFrame(moveStripScrollAnimRef.current);
                              moveStripScrollAnimRef.current = null;
                            }
                          }}
                          className="relative flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible"
                        >
                          {solutionMoves.map((mv, idx) => {
                            const isDone = idx < stepIndex;
                            const isCurrent = idx === stepIndex;
                            return (
                              <button
                                key={`${mv}-${idx}`}
                                ref={(el) => {
                                  moveButtonRefs.current[idx] = el;
                                }}
                                type="button"
                                onClick={() => jumpToStep(idx)}
                                className={`h-8 min-w-[36px] px-2.5 rounded-lg font-mono text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
                                  isCurrent
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : isDone
                                    ? 'bg-[var(--studio-surface-subtle)] text-[var(--studio-ink-muted)] opacity-60 hover:opacity-100'
                                    : 'bg-[var(--studio-surface-subtle)] border border-[var(--studio-border)] text-[var(--studio-ink)]'
                                }`}
                              >
                                {mv}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div key="dock-guide-empty" className="flex flex-wrap items-center justify-between gap-3 panel-content-enter">
                        <p className="text-xs sm:text-sm text-[var(--studio-ink-muted)]">
                          {t.guide.emptyPromptBefore}
                          <span className="font-semibold text-[var(--studio-ink)]">{t.guide.emptyPromptBold}</span>
                          {t.guide.emptyPromptAfter}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setView('scanner')}
                            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--studio-ink)] hover:opacity-90 cursor-pointer whitespace-nowrap"
                          >
                            {t.guide.openScanner}
                          </button>
                          <button
                            type="button"
                            onClick={handleSolve}
                            disabled={solving || validation.isSolved}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-[var(--studio-surface-subtle)] disabled:text-[var(--studio-ink-muted)] cursor-pointer whitespace-nowrap"
                          >
                            {solving ? t.dock.solving : t.guide.solveCurrentCube}
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              </div>
            </div>
        </div>

        {/* Layer 2: Camera Optical Scanner View — Full-Width rAF Ease-In-Out Slide */}
        <div
          ref={layerScannerRef}
          aria-hidden={stageView !== 'scanner'}
          className="absolute inset-0 bg-[var(--studio-canvas)] will-change-[transform,opacity]"
        >
          {(visitedViews.scanner || stageView === 'scanner') && (
            <ViewErrorBoundary label="Camera Scanner">
              <Suspense fallback={null}>
                <CameraScanner
                  active={stageView === 'scanner'}
                  facelets={facelets}
                  scannedSamples={scannedSamples}
                  validation={validation}
                  onCaptureFace={handleCaptureFace}
                  onAutoBalance={handleAutoBalance}
                  onResetScan={handleResetScan}
                  onStickerClick={handleStickerClick}
                  onRotateFace={handleRotateFace}
                  smartFix={smartFix}
                  onApplySmartFix={handleApplySmartFix}
                  selectedBrush={selectedBrush}
                  onSelectBrush={setSelectedBrush}
                  onSolve={handleSolve}
                  onSolveSingleFace={handleSolveSingleFace}
                  onLoadSample={handleLoadSample}
                  solving={solving}
                  solveError={solveError}
                  showLetters={showLetters}
                  manualOverrideCount={manualOverrides.size}
                  colorProfile={colorProfile}
                  onChangeColorProfile={setColorProfile}
                  lightingMode={lightingMode}
                  onChangeLightingMode={setLightingMode}
                  canSolvePartial={canSolvePartial}
                  calibratedPalette={calibratedPalette}
                  onUpdateCalibration={setCalibratedPalette}
                  onResetCalibration={() => setCalibratedPalette({})}
                />
              </Suspense>
            </ViewErrorBoundary>
          )}
        </div>

        {/* Layer 3: Full Interactive 2D Net Editor View — Full-Width rAF Ease-In-Out Slide */}
        <div
          ref={layerNetRef}
          aria-hidden={stageView !== 'net'}
          className="absolute inset-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 bg-[var(--studio-canvas)] will-change-[transform,opacity]"
        >
          {(visitedViews.net || stageView === 'net') && (
            <div className="mx-auto max-w-[920px] flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--studio-ink)]">
                    {t.netEditor.title}
                  </h2>
                  <p className="text-sm text-[var(--studio-ink-muted)] mt-1">
                    {t.netEditor.subtitle}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLetters((s) => !s)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      showLetters
                        ? 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400'
                        : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)]'
                    }`}
                  >
                    {showLetters ? t.netEditor.hideLetters : t.netEditor.showLetters}
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2 text-xs font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] cursor-pointer"
                  >
                    {t.netEditor.loadScramble}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetScan}
                    className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2 text-xs font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] cursor-pointer"
                  >
                    {t.netEditor.clearAll}
                  </button>
                </div>
              </div>

              {/* Brush Palette */}
              <div className="flex flex-wrap items-center justify-between gap-4 py-3 border-y border-[var(--studio-border)]">
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_ORDER.map((c) => {
                    const selected = selectedBrush === c;
                    const count = validation.counts[c];
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSelectedBrush(c)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                          selected
                            ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)]'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-[4px] border shrink-0"
                          style={{
                            backgroundColor: COLORS[c].hex,
                            borderColor: COLORS[c].borderHex,
                          }}
                        />
                        <span>{t.colors[c]}</span>
                        <span
                          className={`font-mono tabular-nums text-[11px] ${
                            count === 9 ? 'text-[var(--studio-ink-muted)]' : 'text-red-600 dark:text-red-400 font-semibold'
                          }`}
                        >
                          {count}/9
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleSolve}
                  disabled={(!validation.valid && !canSolvePartial) || validation.isSolved || solving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-[var(--studio-surface-subtle)] disabled:text-[var(--studio-ink-muted)] disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  {solving
                    ? t.netEditor.solving
                    : canSolvePartial && !validation.valid
                    ? t.netEditor.solvePartial(Math.max(1, scannedFacesCount))
                    : t.netEditor.solveCube}
                </button>
              </div>

              {/* Smart Auto-Fix Banner when rotated faces or a 1-sticker misread are detected */}
              {smartFix && !validation.valid && (
                <div className="rounded-xl border border-blue-200 dark:border-blue-500/35 bg-blue-50/90 dark:bg-blue-950/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-blue-950 dark:text-blue-100">
                    <span className="font-semibold">
                      {smartFix.exact ? t.netEditor.fixDetected : t.netEditor.orientationFix}
                    </span>
                    {smartFix.summary}
                  </p>
                  <button
                    type="button"
                    onClick={handleApplySmartFix}
                    className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.netEditor.applyFix}
                  </button>
                </div>
              )}

              {/* Full-size Net */}
              <div className="py-2">
                <Suspense fallback={null}>
                  <CubeNet2D
                    facelets={facelets}
                    editable
                    selectedColor={selectedBrush}
                    onStickerClick={handleStickerClick}
                    onRotateFace={handleRotateFace}
                    onFillFace={handleFillFace}
                    highlightedIndices={
                      smartFix && smartFix.highlightIndices.length > 0
                        ? new Set(smartFix.highlightIndices)
                        : undefined
                    }
                    showLetters={showLetters}
                  />
                </Suspense>
              </div>

              {/* Validation feedback */}
              <div className="text-center text-sm pb-4">
                {solveError ? (
                  <p className="text-amber-700 dark:text-amber-300 font-medium">{solveError}</p>
                ) : validation.valid ? (
                  <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                    {validation.isSolved ? t.netEditor.alreadySolved : t.netEditor.validSolvable}
                  </p>
                ) : (
                  <p className="text-[var(--studio-ink-muted)]">{validation.message}</p>
                )}
              </div>
          </div>
          )}
        </div>
        {/* Layer 4: Ayee'sCube Trivia (100 EN + 100 VI facts, categorized & paginated) */}
        <div
          ref={layerTriviaRef}
          aria-hidden={stageView !== 'trivia'}
          className="absolute inset-0 bg-[var(--studio-canvas)] will-change-[transform,opacity]"
        >
          {activeTheme.hasKineticBackdrop && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 56% 48% at 72% 22%, rgba(239,68,68,0.12), transparent 72%), radial-gradient(ellipse 56% 48% at 24% 62%, rgba(16,185,129,0.11), transparent 72%), #090b10',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.05]"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                  maskImage:
                    'radial-gradient(ellipse 72% 64% at 50% 42%, black 18%, transparent 78%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 72% 64% at 50% 42%, black 18%, transparent 78%)',
                }}
              />
            </>
          )}
          <div className="relative z-10 w-full h-full">
            {(visitedViews.trivia || stageView === 'trivia') && (
              <ViewErrorBoundary label={t.nav.trivia}>
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center p-6 text-sm text-[var(--studio-ink-muted)]">
                      <span className="inline-flex items-center gap-2.5">
                        <span className="w-4 h-4 rounded-full border-2 border-[var(--studio-border)] border-t-emerald-500 animate-spin" />
                        <span>{t.nav.trivia}…</span>
                      </span>
                    </div>
                  }
                >
                  <TriviaPage active={stageView === 'trivia'} />
                </Suspense>
              </ViewErrorBoundary>
            )}
          </div>
        </div>
      </main>

      {/* Mobile & Portrait Tablet Bottom Thumb-Zone Navigation Bar (keeps top header clean & zero-overflow) */}
      <nav
        aria-label={t.nav.mobileAria}
        className="lg:hidden shrink-0 pb-safe bg-[var(--studio-surface)] border-t border-[var(--studio-border)] z-30"
      >
        <div className="grid grid-cols-5 h-14">
          {navItems.map((item) => {
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-blue-600 dark:text-blue-400 font-semibold'
                    : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {(checkingInitialUpdate || updateBlockingSplash) && showSplash && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[105] bg-[#090b10]"
        />
      )}
      {showSplash && !checkingInitialUpdate && !updateBlockingSplash && (
        <SplashScreen onEnter={() => setShowSplash(false)} />
      )}
      {isNativeAndroid && (
        <Suspense fallback={null}>
          <AndroidUpdateBanner
            preSplash={showSplash}
            onInitialCheckComplete={() => setCheckingInitialUpdate(false)}
            onBlockingChange={setUpdateBlockingSplash}
          />
        </Suspense>
      )}
      <OfflineIndicator />
    </div>
  );
}
