import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  FlipHorizontal2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
  SwitchCamera,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  blendRgb,
  type CalibratedPalette,
  classifyFaceSamples,
  DEFAULT_LIGHTING,
  extractCenterAnchors,
  isReasonableCalibrationSample,
  normalizeScannedColorToHex,
  rgbToCss,
  sampleGridFromCanvas,
} from '../cube/colorDetection';
import { countCompleteFaces, getScannedFaceProgress } from '../cube/partialCompletion';
import type { SmartCubeFix } from '../cube/cubeAutoFix';
import {
  COLOR_ORDER,
  COLORS,
  type CubeColor,
  type CubeColorProfile,
  type CubeFacelets,
  FACE_META,
  FACE_OFFSET,
  type FaceKey,
  type Lab,
  type LightingEstimate,
  type LightingMode,
  type RGB,
  SCAN_SEQUENCE,
  type ScannedFaceSample,
  type ValidationResult,
} from '../cube/types';
import { useI18n } from '../i18n/LanguageContext';
import { CubeNet2D } from './CubeNet2D';

interface CameraScannerProps {
  facelets: CubeFacelets;
  scannedSamples: Partial<Record<FaceKey, ScannedFaceSample>>;
  validation: ValidationResult;
  onCaptureFace: (sample: ScannedFaceSample, overriddenLocalIndices?: number[]) => void;
  onAutoBalance: () => void;
  onResetScan: () => void;
  onStickerClick: (index: number) => void;
  onRotateFace: (face: FaceKey) => void;
  smartFix: SmartCubeFix | null;
  onApplySmartFix: () => void;
  selectedBrush: CubeColor;
  onSelectBrush: (color: CubeColor) => void;
  onSolve: () => void;
  onSolveSingleFace: (face: FaceKey, overrideColors?: CubeColor[]) => void;
  onLoadSample: () => void;
  solving: boolean;
  solveError?: string | null;
  showLetters: boolean;
  manualOverrideCount: number;
  colorProfile: CubeColorProfile;
  onChangeColorProfile: (profile: CubeColorProfile) => void;
  lightingMode: LightingMode;
  onChangeLightingMode: (mode: LightingMode) => void;
  canSolvePartial: boolean;
  calibratedPalette: CalibratedPalette;
  onUpdateCalibration: (next: CalibratedPalette) => void;
  onResetCalibration: () => void;
  active?: boolean;
}

const RETICLE_RATIO = 0.6;

interface LoadedPhoto {
  url: string;
  img: HTMLImageElement;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

interface PendingReview {
  face: FaceKey;
  snapshotDataUrl: string;
  rgbs: RGB[];
  labs: Lab[];
  colors: CubeColor[];
  confidences: number[];
  uncertain: boolean[];
  borderlines: Array<'RO' | 'GY' | 'WY' | undefined>;
  overridden: boolean[];
  lighting: LightingEstimate;
}

function isCameraBlockedByPolicy(): boolean {
  try {
    const doc = document as unknown as {
      permissionsPolicy?: { allowsFeature?: (name: string) => boolean };
      featurePolicy?: { allowsFeature?: (name: string) => boolean };
    };
    const policy = doc.permissionsPolicy ?? doc.featurePolicy;
    if (policy?.allowsFeature && policy.allowsFeature('camera') === false) {
      return true;
    }
  } catch {
    // ignore policy inspection errors
  }
  return false;
}

function isEmbeddedInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const CameraScanner: React.FC<CameraScannerProps> = ({
  facelets,
  scannedSamples,
  validation,
  onCaptureFace,
  onAutoBalance,
  onResetScan,
  onStickerClick,
  onRotateFace,
  smartFix,
  onApplySmartFix,
  selectedBrush,
  onSelectBrush,
  onSolve,
  onSolveSingleFace,
  onLoadSample,
  solving,
  solveError,
  showLetters,
  manualOverrideCount,
  colorProfile,
  onChangeColorProfile,
  lightingMode,
  onChangeLightingMode,
  canSolvePartial,
  calibratedPalette,
  onUpdateCalibration,
  onResetCalibration,
  active = true,
}) => {
  const { t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
  const [activeFace, setActiveFace] = useState<FaceKey>(() => {
    const firstUnscanned = SCAN_SEQUENCE.find((f) => !scannedSamples[f]);
    return firstUnscanned ?? 'F';
  });
  const [lastCapturedFace, setLastCapturedFace] = useState<FaceKey | null>(null);
  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [sandboxBlocked, setSandboxBlocked] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [mirrored, setMirrored] = useState(false);
  const [videoRotation, setVideoRotation] = useState<0 | 90 | 180 | 270>(0);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number } | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const [flashKey, setFlashKey] = useState(0);
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Interactive photo alignment mode (upload / drop / paste)
  const [loadedPhoto, setLoadedPhoto] = useState<LoadedPhoto | null>(null);
  const [photoPanning, setPhotoPanning] = useState(false);
  const photoPanStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  // Frozen snapshot review state — final save runs on crisp still pixels, paired with stabilized live preview
  const [pendingReview, setPendingReview] = useState<PendingReview | null>(null);
  const [liveLighting, setLiveLighting] = useState<LightingEstimate>(DEFAULT_LIGHTING);
  const [livePreview, setLivePreview] = useState<{
    colors: CubeColor[];
    confidences: number[];
    uncertain: boolean[];
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveHistoryRef = useRef<CubeColor[][]>([]);
  const frozenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeFaceRef = useRef(activeFace);
  activeFaceRef.current = activeFace;
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;
  const videoRotationRef = useRef(videoRotation);
  videoRotationRef.current = videoRotation;
  const viewportSizeRef = useRef(viewportSize);
  viewportSizeRef.current = viewportSize;
  const scannedSamplesRef = useRef(scannedSamples);
  scannedSamplesRef.current = scannedSamples;
  const onCaptureFaceRef = useRef(onCaptureFace);
  onCaptureFaceRef.current = onCaptureFace;
  const colorProfileRef = useRef(colorProfile);
  colorProfileRef.current = colorProfile;
  const lightingModeRef = useRef(lightingMode);
  lightingModeRef.current = lightingMode;
  const calibratedRef = useRef(calibratedPalette);
  calibratedRef.current = calibratedPalette;
  const loadedPhotoRef = useRef(loadedPhoto);
  loadedPhotoRef.current = loadedPhoto;
  const pendingReviewRef = useRef(pendingReview);
  pendingReviewRef.current = pendingReview;

  const [solutionReadyOpen, setSolutionReadyOpen] = useState(false);
  const lastAutoOfferedKeyRef = useRef<string>('');
  const cubeStateKey = useMemo(() => facelets.join(''), [facelets]);

  const scannedCount = useMemo(
    () => SCAN_SEQUENCE.filter((f) => Boolean(scannedSamples[f])).length,
    [scannedSamples],
  );
  const allScanned = scannedCount === 6;
  const scannedFacesMap = useMemo(() => {
    const map: Partial<Record<FaceKey, boolean>> = {};
    for (const f of SCAN_SEQUENCE) map[f] = Boolean(scannedSamples[f]);
    return map;
  }, [scannedSamples]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const acquireStream = useCallback(async (mode: 'environment' | 'user'): Promise<MediaStream> => {
    const isPortraitWindow =
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    const idealW = isPortraitWindow ? 720 : 1280;
    const idealH = isPortraitWindow ? 1280 : 720;
    const attempts: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: mode },
          width: { ideal: idealW },
          height: { ideal: idealH },
        },
        audio: false,
      },
      { video: { facingMode: mode }, audio: false },
      { video: true, audio: false },
    ];

    let lastErr: unknown = null;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        lastErr = err;
        if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
          throw err;
        }
      }
    }

    if (navigator.mediaDevices.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const firstCam = devices.find((d) => d.kind === 'videoinput' && d.deviceId);
      if (firstCam) {
        return await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: firstCam.deviceId } },
          audio: false,
        });
      }
    }

    throw lastErr ?? new Error(tRef.current.scanner.errors.acquireStream);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      const errT = tRef.current.scanner.errors;
      const inIframe = isEmbeddedInIframe();
      const policyBlocked = isCameraBlockedByPolicy();

      if (policyBlocked) {
        setSandboxBlocked(true);
        setCameraState('error');
        setCameraError(errT.policyBlocked);
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setSandboxBlocked(inIframe);
        setCameraState('error');
        setCameraError(inIframe ? errT.iframeNoMedia : errT.noMediaHttps);
        return;
      }

      stopCamera();
      setSandboxBlocked(false);
      setCameraState('starting');
      setCameraError('');
      try {
        const stream = await acquireStream(mode);
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.setAttribute('playsinline', 'true');
          video.muted = true;
          video.srcObject = stream;
          try {
            await video.play();
          } catch {
            await new Promise<void>((res) => {
              const onReady = () => {
                video.removeEventListener('loadedmetadata', onReady);
                video.play().catch(() => {});
                res();
              };
              video.addEventListener('loadedmetadata', onReady);
              window.setTimeout(res, 1200);
            });
          }
        }

        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings?.();
        if (settings?.facingMode === 'user') {
          setMirrored(true);
        } else if (settings?.facingMode === 'environment') {
          setMirrored(false);
        } else {
          setMirrored(mode === 'user');
        }

        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setHasMultipleCameras(videoInputs.length > 1);
        }

        setCameraState('active');
        if (video && video.videoWidth > 0 && video.videoHeight > 0) {
          setVideoSize({ w: video.videoWidth, h: video.videoHeight });
        }
      } catch (err) {
        const curErrT = tRef.current.scanner.errors;
        setCameraState('error');
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setSandboxBlocked(inIframe);
          setCameraError(inIframe ? curErrT.iframeDenied : curErrT.denied);
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setSandboxBlocked(inIframe);
          setCameraError(inIframe ? curErrT.iframeNoCamera : curErrT.noCamera);
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError(curErrT.busy);
        } else {
          setSandboxBlocked(inIframe);
          setCameraError(inIframe ? curErrT.iframeGeneric : curErrT.generic);
        }
      }
    },
    [acquireStream, stopCamera],
  );

  // Immediately close camera and automatically offer Solution is Ready once all 6 faces are valid
  useEffect(() => {
    if (scannedCount < 6) {
      lastAutoOfferedKeyRef.current = '';
      setSolutionReadyOpen(false);
      return;
    }
    if (
      active &&
      allScanned &&
      validation.valid &&
      !validation.isSolved &&
      lastAutoOfferedKeyRef.current !== cubeStateKey
    ) {
      lastAutoOfferedKeyRef.current = cubeStateKey;
      stopCamera();
      setCameraState('idle');
      setPendingReview(null);
      setLoadedPhoto(null);
      setSolutionReadyOpen(true);
    }
  }, [active, allScanned, scannedCount, validation.valid, validation.isSolved, cubeStateKey, stopCamera]);

  useEffect(() => {
    if (!active) {
      const stopTimer = window.setTimeout(() => {
        stopCamera();
        setCameraState('idle');
      }, 1550);
      return () => {
        window.clearTimeout(stopTimer);
      };
    }
    // Keep camera closed once all 6 faces are validly scanned and ready to solve
    if (
      solutionReadyOpen ||
      (allScanned &&
        validation.valid &&
        !validation.isSolved &&
        lastAutoOfferedKeyRef.current === cubeStateKey)
    ) {
      stopCamera();
      setCameraState('idle');
      return;
    }
    const startTimer = window.setTimeout(() => {
      setVideoRotation(0);
      setVideoSize(null);
      startCamera(facingMode);
    }, 1400);
    return () => {
      window.clearTimeout(startTimer);
      stopCamera();
    };
  }, [
    active,
    facingMode,
    startCamera,
    stopCamera,
    solutionReadyOpen,
    allScanned,
    validation.valid,
    validation.isSolved,
    cubeStateKey,
  ]);

  // Keep viewportSize synced so the reticle, live crop, and snapshot review match pixel-for-pixel
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (loadedPhoto?.url) URL.revokeObjectURL(loadedPhoto.url);
    };
  }, [loadedPhoto]);

  const computeGridBox = (srcW: number, srcH: number) => {
    const size = Math.min(srcW, srcH) * RETICLE_RATIO;
    return {
      x: (srcW - size) / 2,
      y: (srcH - size) / 2,
      size,
    };
  };

  const commitCapture = useCallback((sample: ScannedFaceSample, overriddenIndices: number[] = []) => {
    onCaptureFaceRef.current(sample, overriddenIndices);
    setLastCapturedFace(sample.face);
    setFlashKey((k) => k + 1);
    setPendingReview(null);
    setLoadedPhoto(null);

    const nextSamples = { ...scannedSamplesRef.current, [sample.face]: sample };
    const currentIdx = SCAN_SEQUENCE.indexOf(sample.face);
    for (let step = 1; step <= SCAN_SEQUENCE.length; step++) {
      const candidate = SCAN_SEQUENCE[(currentIdx + step) % SCAN_SEQUENCE.length];
      if (!nextSamples[candidate]) {
        setActiveFace(candidate);
        return;
      }
    }
  }, []);

  const confirmPendingReview = useCallback(
    (solveImmediately = false) => {
      const rev = pendingReviewRef.current;
      if (!rev) return;
      const overriddenIndices: number[] = [];
      rev.overridden.forEach((flag, idx) => {
        if (flag) {
          overriddenIndices.push(idx);
        }
      });

      const savedColors = rev.colors.slice();

      // Safely remap the cube's physical color palette from verified face samples
      const buckets: Partial<Record<CubeColor, RGB[]>> = {};
      for (let i = 0; i < 9; i++) {
        const c = savedColors[i];
        const rgb = rev.rgbs[i];
        if (!rgb || !isReasonableCalibrationSample(rgb, c)) continue;
        // Skip unverified uncertain auto-reads so shadows don't poison the remapped palette
        if (rev.uncertain[i] && !rev.overridden[i]) continue;
        if (!buckets[c]) buckets[c] = [];
        buckets[c]!.push(rgb);
        // Give the flat center sticker extra weight when it is verified
        if (i === 4) {
          buckets[c]!.push(rgb);
        }
      }
      const nextCal: CalibratedPalette = { ...calibratedRef.current };
      let calChanged = false;
      const medChannel = (vals: number[]) => {
        const sorted = vals.slice().sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      };
      for (const c of COLOR_ORDER) {
        const samples = buckets[c];
        if (!samples || samples.length === 0) continue;
        const repRgb: RGB = {
          r: medChannel(samples.map((s) => s.r)),
          g: medChannel(samples.map((s) => s.g)),
          b: medChannel(samples.map((s) => s.b)),
        };
        nextCal[c] = blendRgb(nextCal[c], repRgb, 0.6);
        calChanged = true;
      }
      if (calChanged) {
        onUpdateCalibration(nextCal);
      }

      commitCapture(
        {
          face: rev.face,
          rgbs: rev.rgbs,
          labs: rev.labs,
          colors: savedColors,
          confidences: rev.confidences,
          capturedAt: Date.now(),
        },
        overriddenIndices,
      );

      if (solveImmediately) {
        onSolveSingleFace(rev.face, savedColors);
      }
    },
    [commitCapture, onSolveSingleFace, onUpdateCalibration],
  );

  const handleReviewTileClick = useCallback(
    (tileIdx: number) => {
      setPendingReview((prev) => {
        if (!prev) return null;
        const nextColors = prev.colors.slice();
        const nextOverridden = prev.overridden.slice();
        const nextUncertain = prev.uncertain.slice();
        // Paint selected brush; if it's already that color, cycle cleanly to the next color
        if (nextColors[tileIdx] === selectedBrush) {
          const curIdx = COLOR_ORDER.indexOf(nextColors[tileIdx]);
          nextColors[tileIdx] = COLOR_ORDER[(curIdx + 1) % COLOR_ORDER.length];
        } else {
          nextColors[tileIdx] = selectedBrush;
        }
        nextOverridden[tileIdx] = true;
        nextUncertain[tileIdx] = false;
        return {
          ...prev,
          colors: nextColors,
          overridden: nextOverridden,
          uncertain: nextUncertain,
        };
      });
    },
    [selectedBrush],
  );

  // Render uploaded photo onto preview canvas with pan/zoom and sample colors
  const renderAndSampleLoadedPhoto = useCallback(
    (photo: LoadedPhoto, openReview: boolean) => {
      const canvas = photoCanvasRef.current;
      if (!canvas) return;
      const vp = viewportSizeRef.current;
      const boxAspect = vp.w > 0 && vp.h > 0 ? vp.w / vp.h : 4 / 3;
      const cw = boxAspect >= 1 ? 720 : Math.round(720 * boxAspect);
      const ch = boxAspect >= 1 ? Math.round(720 / boxAspect) : 720;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 0, cw, ch);

      const rot = videoRotationRef.current;
      const isQuarter = rot === 90 || rot === 270;
      const natW = photo.img.naturalWidth;
      const natH = photo.img.naturalHeight;
      const orientedW = isQuarter ? natH : natW;
      const orientedH = isQuarter ? natW : natH;
      const imgAspect = orientedW / Math.max(1, orientedH);
      let drawOrientedW = cw;
      let drawOrientedH = ch;
      if (imgAspect > boxAspect) {
        drawOrientedH = ch * photo.zoom;
        drawOrientedW = drawOrientedH * imgAspect;
      } else {
        drawOrientedW = cw * photo.zoom;
        drawOrientedH = drawOrientedW / imgAspect;
      }
      const drawW = isQuarter ? drawOrientedH : drawOrientedW;
      const drawH = isQuarter ? drawOrientedW : drawOrientedH;
      const cx = cw / 2 + photo.offsetX * cw;
      const cy = ch / 2 + photo.offsetY * ch;
      ctx.save();
      ctx.translate(cx, cy);
      if (mirroredRef.current) ctx.scale(-1, 1);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(photo.img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const gridBox = computeGridBox(cw, ch);
      const { rgbs, labs, adaptedRgbs, adaptedLabs, lighting } = sampleGridFromCanvas(
        ctx,
        gridBox,
        false,
        lightingModeRef.current,
        calibratedRef.current,
      );
      const { labAnchors, rgbAnchors } = extractCenterAnchors(
        scannedSamplesRef.current,
        colorProfileRef.current,
        calibratedRef.current,
      );
      const { colors, confidences, uncertain, borderlines } = classifyFaceSamples(
        adaptedRgbs,
        adaptedLabs,
        labAnchors,
        rgbAnchors,
        colorProfileRef.current,
        calibratedRef.current,
      );
      setLiveLighting(lighting);

      if (openReview) {
        // Save lossless frozen snapshot pixels so lighting/profile/calibration changes can re-scan instantly
        const frozen = frozenCanvasRef.current;
        if (frozen) {
          frozen.width = cw;
          frozen.height = ch;
          const fctx = frozen.getContext('2d', { willReadFrequently: true });
          fctx?.drawImage(canvas, 0, 0);
        }
        setFlashKey((k) => k + 1);
        setLivePreview(null);
        liveHistoryRef.current = [];
        setPendingReview({
          face: activeFaceRef.current,
          snapshotDataUrl: canvas.toDataURL('image/jpeg', 0.92),
          rgbs,
          labs,
          colors,
          confidences,
          uncertain,
          borderlines,
          overridden: new Array(9).fill(false),
          lighting,
        });
      } else {
        setLivePreview({ colors, confidences, uncertain });
      }
    },
    [],
  );

  // Re-run precision classification on the frozen snapshot whenever lighting/profile/calibration changes
  const reanalyzeFrozenSnapshot = useCallback(() => {
    const rev = pendingReviewRef.current;
    const frozen = frozenCanvasRef.current;
    if (!rev || !frozen || frozen.width === 0 || frozen.height === 0) return;
    const fctx = frozen.getContext('2d', { willReadFrequently: true });
    if (!fctx) return;

    const gridBox = computeGridBox(frozen.width, frozen.height);
    const { rgbs, labs, adaptedRgbs, adaptedLabs, lighting } = sampleGridFromCanvas(
      fctx,
      gridBox,
      false,
      lightingModeRef.current,
      calibratedRef.current,
    );
    const { labAnchors, rgbAnchors } = extractCenterAnchors(
      scannedSamplesRef.current,
      colorProfileRef.current,
      calibratedRef.current,
    );
    const { colors, confidences, uncertain, borderlines } = classifyFaceSamples(
      adaptedRgbs,
      adaptedLabs,
      labAnchors,
      rgbAnchors,
      colorProfileRef.current,
      calibratedRef.current,
    );

    setLiveLighting(lighting);
    setPendingReview((prev) => {
      if (!prev) return null;
      // Preserve any tiles the user already manually overrode
      const nextColors = colors.map((c, idx) => (prev.overridden[idx] ? prev.colors[idx] : c));
      return {
        ...prev,
        rgbs,
        labs,
        colors: nextColors,
        confidences,
        uncertain: uncertain.map((u, idx) => (prev.overridden[idx] ? false : u)),
        borderlines: borderlines.map((b, idx) => (prev.overridden[idx] ? undefined : b)),
        lighting,
      };
    });
  }, []);

  useEffect(() => {
    liveHistoryRef.current = [];
    if (pendingReview) {
      reanalyzeFrozenSnapshot();
    } else if (loadedPhoto) {
      renderAndSampleLoadedPhoto(loadedPhoto, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calibratedPalette, colorProfile, lightingMode, activeFace, videoRotation, mirrored]);

  // Real-time deterministic live preview using a 5-frame majority vote to eliminate flicker
  useEffect(() => {
    if (!active || cameraState !== 'active' || pendingReview || loadedPhoto) {
      liveHistoryRef.current = [];
      if (!loadedPhoto) setLivePreview(null);
      return;
    }

    if (!liveCanvasRef.current) {
      liveCanvasRef.current = document.createElement('canvas');
    }

    const tick = () => {
      const video = videoRef.current;
      const canvas = liveCanvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return;

      const rot = videoRotationRef.current;
      const isQuarter = rot === 90 || rot === 270;
      const orientedW = isQuarter ? vh : vw;
      const orientedH = isQuarter ? vw : vh;

      const vp = viewportSizeRef.current;
      const destAspect = vp.w > 0 && vp.h > 0 ? vp.w / vp.h : orientedW / orientedH;
      const maxLongSide = 480;
      const w = destAspect >= 1 ? maxLongSide : Math.round(maxLongSide * destAspect);
      const h = destAspect >= 1 ? Math.round(maxLongSide / destAspect) : maxLongSide;

      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const coverScale = Math.max(w / orientedW, h / orientedH);
      const drawW = vw * coverScale;
      const drawH = vh * coverScale;
      ctx.fillStyle = '#0D0F14';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      if (mirroredRef.current) ctx.scale(-1, 1);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const gridBox = computeGridBox(w, h);
      const { adaptedRgbs, adaptedLabs, lighting } = sampleGridFromCanvas(
        ctx,
        gridBox,
        false,
        lightingModeRef.current,
        calibratedRef.current,
      );
      const { labAnchors, rgbAnchors } = extractCenterAnchors(
        scannedSamplesRef.current,
        colorProfileRef.current,
        calibratedRef.current,
      );
      const { colors, confidences, uncertain } = classifyFaceSamples(
        adaptedRgbs,
        adaptedLabs,
        labAnchors,
        rgbAnchors,
        colorProfileRef.current,
        calibratedRef.current,
      );

      setLiveLighting(lighting);

      const history = liveHistoryRef.current;
      history.push(colors);
      if (history.length > 5) history.shift();

      setLivePreview((prev) => {
        const stabilized = colors.map((latest, idx) => {
          const counts: Partial<Record<CubeColor, number>> = {};
          let bestColor: CubeColor = latest;
          let bestCount = 0;
          for (const frame of history) {
            const c = frame[idx];
            const nextCount = (counts[c] ?? 0) + 1;
            counts[c] = nextCount;
            if (nextCount > bestCount) {
              bestCount = nextCount;
              bestColor = c;
            }
          }
          // Require majority agreement across the rolling window before flipping a cell
          if (bestCount >= Math.ceil(history.length / 2)) return bestColor;
          return prev?.colors[idx] ?? bestColor;
        });
        return { colors: stabilized, confidences, uncertain };
      });
    };

    const id = window.setInterval(tick, 180);
    tick();
    return () => window.clearInterval(id);
  }, [cameraState, loadedPhoto, pendingReview]);

  useEffect(() => {
    if (loadedPhoto && !pendingReview) {
      renderAndSampleLoadedPhoto(loadedPhoto, false);
    }
  }, [loadedPhoto, pendingReview, renderAndSampleLoadedPhoto, videoRotation, mirrored, viewportSize]);

  const loadPhotoFromFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    setPendingReview(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setLoadedPhoto({ url, img, zoom: 1, offsetX: 0, offsetY: 0 });
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }, []);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) loadPhotoFromFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadPhotoFromFile(file);
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadPhotoFromFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadPhotoFromFile]);

  /** Capture a frozen frame for user review & manual override before saving. */
  const captureForReview = useCallback(() => {
    if (pendingReviewRef.current) {
      confirmPendingReview();
      return;
    }
    if (loadedPhotoRef.current) {
      renderAndSampleLoadedPhoto(loadedPhotoRef.current, true);
      return;
    }
    const video = videoRef.current;
    const canvas = sampleCanvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;

    const rot = videoRotationRef.current;
    const isQuarter = rot === 90 || rot === 270;
    const orientedW = isQuarter ? vh : vw;
    const orientedH = isQuarter ? vw : vh;

    // Match the exact visible viewport aspect ratio so object-cover crop & 3x3 reticle match pixel-for-pixel
    const vp = viewportSizeRef.current;
    const destAspect = vp.w > 0 && vp.h > 0 ? vp.w / vp.h : orientedW / orientedH;
    const maxLongSide = 960;
    const w = destAspect >= 1 ? maxLongSide : Math.round(maxLongSide * destAspect);
    const h = destAspect >= 1 ? Math.round(maxLongSide / destAspect) : maxLongSide;

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Apply exact same transform order as live <video>: rotate around center, then horizontal mirror in screen space
    const coverScale = Math.max(w / orientedW, h / orientedH);
    const drawW = vw * coverScale;
    const drawH = vh * coverScale;
    ctx.fillStyle = '#0D0F14';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (mirroredRef.current) {
      ctx.scale(-1, 1);
    }
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const gridBox = computeGridBox(w, h);
    // Already mirrored and rotated into canvas pixels above, so sample with mirrored=false
    const { rgbs, labs, adaptedRgbs, adaptedLabs, lighting } = sampleGridFromCanvas(
      ctx,
      gridBox,
      false,
      lightingModeRef.current,
      calibratedRef.current,
    );
    const { labAnchors, rgbAnchors } = extractCenterAnchors(
      scannedSamplesRef.current,
      colorProfileRef.current,
      calibratedRef.current,
    );
    const { colors, confidences, uncertain, borderlines } = classifyFaceSamples(
      adaptedRgbs,
      adaptedLabs,
      labAnchors,
      rgbAnchors,
      colorProfileRef.current,
      calibratedRef.current,
    );

    // Save lossless frozen snapshot pixels for instant re-analysis if user tweaks lighting/profile/calibration
    const frozen = frozenCanvasRef.current;
    if (frozen) {
      frozen.width = w;
      frozen.height = h;
      const fctx = frozen.getContext('2d', { willReadFrequently: true });
      fctx?.drawImage(canvas, 0, 0);
    }

    setLiveLighting(lighting);
    setFlashKey((k) => k + 1);
    setPendingReview({
      face: activeFaceRef.current,
      snapshotDataUrl: canvas.toDataURL('image/jpeg', 0.92),
      rgbs,
      labs,
      colors,
      confidences,
      uncertain,
      borderlines,
      overridden: new Array(9).fill(false),
      lighting,
    });
  }, [confirmPendingReview, renderAndSampleLoadedPhoto]);

  // Keyboard shortcuts: Space takes snapshot or confirms review; Enter confirms review
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && (cameraState === 'active' || loadedPhotoRef.current || pendingReviewRef.current)) {
        e.preventDefault();
        captureForReview();
      } else if (e.code === 'Enter' && pendingReviewRef.current) {
        e.preventDefault();
        confirmPendingReview();
      } else if (e.code === 'Escape' && solutionReadyOpen) {
        setSolutionReadyOpen(false);
      } else if (e.code === 'Escape' && pendingReviewRef.current) {
        setPendingReview(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, cameraState, captureForReview, confirmPendingReview, solutionReadyOpen]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSelectFace = (face: FaceKey) => {
    setPendingReview(null);
    setActiveFace(face);
  };

  const onPhotoPointerDown = (e: React.PointerEvent) => {
    if (!loadedPhoto || pendingReview) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setPhotoPanning(true);
    photoPanStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: loadedPhoto.offsetX,
      oy: loadedPhoto.offsetY,
    };
  };

  const onPhotoPointerMove = (e: React.PointerEvent) => {
    if (!photoPanning || !photoPanStartRef.current || !viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const dx = (e.clientX - photoPanStartRef.current.x) / Math.max(1, rect.width);
    const dy = (e.clientY - photoPanStartRef.current.y) / Math.max(1, rect.height);
    setLoadedPhoto((prev) =>
      prev
        ? {
            ...prev,
            offsetX: Math.max(-0.5, Math.min(0.5, photoPanStartRef.current!.ox + dx)),
            offsetY: Math.max(-0.5, Math.min(0.5, photoPanStartRef.current!.oy + dy)),
          }
        : null,
    );
  };

  const onPhotoPointerUp = () => {
    setPhotoPanning(false);
    photoPanStartRef.current = null;
  };

  const meta = FACE_META[activeFace];
  const faceText = t.faces[activeFace];
  const showingReticle = (cameraState === 'active' || Boolean(loadedPhoto)) && !pendingReview;
  const reviewUncertainCount = pendingReview ? pendingReview.uncertain.filter(Boolean).length : 0;
  const isQuarterTurn = videoRotation === 90 || videoRotation === 270;
  const effectiveVideoW = videoSize ? (isQuarterTurn ? videoSize.h : videoSize.w) : 4;
  const effectiveVideoH = videoSize ? (isQuarterTurn ? videoSize.w : videoSize.h) : 3;
  const isPortraitFeed =
    !loadedPhoto && cameraState === 'active' && Boolean(videoSize) && effectiveVideoH > effectiveVideoW * 1.05;
  const reticlePx =
    viewportSize.w > 0 && viewportSize.h > 0
      ? Math.floor(Math.min(viewportSize.w, viewportSize.h) * RETICLE_RATIO)
      : 0;
  const reviewGridPx = reticlePx > 0 ? Math.min(Math.max(reticlePx, 192), 320) : 0;

  return (
    <div className="h-full w-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      <div className="mx-auto max-w-[1280px] grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(350px,1fr)] gap-6 lg:gap-8 items-start">
        {/* Left: Optical Camera / Photo Alignment / Frozen Review */}
        <section className="flex flex-col gap-3.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[var(--studio-ink-muted)]">
                <span className="tabular-nums font-medium text-[var(--studio-ink)]">
                  {t.scanner.faceStep(SCAN_SEQUENCE.indexOf(activeFace) + 1)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{pendingReview ? t.scanner.reviewOverride : faceText.transitionHint}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--studio-ink)] mt-0.5">
                {pendingReview ? t.scanner.verifyFace(faceText.name) : t.scanner.scanFace(faceText.name)}
                <span className="ml-2 font-normal text-[var(--studio-ink-muted)] text-sm sm:text-base">
                  {t.scanner.centerLabel(t.colors[meta.defaultColor])}
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-2 text-xs text-[var(--studio-ink-muted)]">
              <span
                className="inline-block w-3.5 h-3.5 rounded-[4px] border shrink-0"
                style={{
                  backgroundColor: COLORS[meta.defaultColor].hex,
                  borderColor: COLORS[meta.defaultColor].borderHex,
                }}
              />
              <span>
                {pendingReview
                  ? t.scanner.pendingConfirm
                  : livePreview
                  ? t.scanner.liveReading
                  : scannedFacesMap[activeFace]
                  ? t.scanner.captured
                  : t.scanner.waitingCapture}
              </span>
            </div>
          </div>

          {/* Optical Viewport */}
          <div
            ref={viewportRef}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
            onPointerDown={onPhotoPointerDown}
            onPointerMove={onPhotoPointerMove}
            onPointerUp={onPhotoPointerUp}
            onPointerCancel={onPhotoPointerUp}
            className={`relative w-full overflow-hidden rounded-2xl bg-[#0D0F14] border transition-colors select-none ${
              isPortraitFeed ? 'aspect-[3/4] max-w-[440px] max-h-[68dvh] mx-auto' : 'aspect-[4/3]'
            } ${
              isDraggingFile ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-[var(--studio-border)]'
            } ${loadedPhoto && !pendingReview ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
          >
            {/* Live Camera Feed — exact centered rotate + screen-space mirror transform */}
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > 0) {
                  setVideoSize({ w: v.videoWidth, h: v.videoHeight });
                }
              }}
              onResize={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > 0) {
                  setVideoSize({ w: v.videoWidth, h: v.videoHeight });
                }
              }}
              style={{
                width:
                  isQuarterTurn && viewportSize.h > 0
                    ? `${viewportSize.h}px`
                    : '100%',
                height:
                  isQuarterTurn && viewportSize.w > 0
                    ? `${viewportSize.w}px`
                    : '100%',
                transform: `translate(-50%, -50%) scaleX(${mirrored ? -1 : 1}) rotate(${videoRotation}deg)`,
              }}
              className={`absolute left-1/2 top-1/2 max-w-none max-h-none object-cover transition-opacity duration-150 ${
                cameraState === 'active' && !loadedPhoto && !pendingReview
                  ? 'opacity-100'
                  : 'opacity-0 pointer-events-none'
              }`}
            />

            {/* Uploaded Photo Interactive Alignment Canvas */}
            <canvas
              ref={photoCanvasRef}
              className={`absolute inset-0 h-full w-full object-cover ${
                loadedPhoto && !pendingReview ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
            <canvas ref={sampleCanvasRef} className="hidden" aria-hidden="true" />
            <canvas ref={frozenCanvasRef} className="hidden" aria-hidden="true" />

            {/* Subtle shutter flash */}
            {flashKey > 0 && (
              <div
                key={flashKey}
                className="pointer-events-none absolute inset-0 bg-white"
                style={{ animation: 'shutterFlash 220ms ease-out forwards' }}
              />
            )}

            {/* Cancel uploaded photo button */}
            {loadedPhoto && !pendingReview && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLoadedPhoto(null);
                }}
                aria-label={t.scanner.closePhotoAria}
                className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-black/85 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                {t.scanner.cancel}
              </button>
            )}

            {/* FROZEN REVIEW OVERLAY — lets user verify and click any tile to override BEFORE saving (masked outside frame) */}
            {pendingReview && (
              <div className="absolute inset-0 z-20 bg-[#0B0D12] modal-backdrop-enter">
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                  <p className="text-xs font-medium text-white/95 mb-3 text-center">
                    {reviewUncertainCount > 0
                      ? t.scanner.flaggedPrompt(reviewUncertainCount)
                      : t.scanner.checkTilesPrompt}
                  </p>

                  {/* Interactive 3x3 Review Tiles */}
                  <div
                    style={reviewGridPx > 0 ? { width: `${reviewGridPx}px`, height: `${reviewGridPx}px` } : undefined}
                    className={`grid grid-cols-3 grid-rows-3 gap-2 sm:gap-2.5 aspect-square p-2 rounded-2xl bg-[#141720] border border-white/25 ${
                      reviewGridPx > 0 ? '' : 'w-[min(64%,280px)]'
                    }`}
                  >
                    {pendingReview.colors.map((c, idx) => {
                      const tileMeta = COLORS[c];
                      const isUncertain = pendingReview.uncertain[idx];
                      const isOverridden = pendingReview.overridden[idx];
                      const borderline = pendingReview.borderlines[idx];
                      const rawRgb = pendingReview.rgbs[idx];
                      const borderLabel =
                        !isOverridden && borderline === 'RO'
                          ? 'R/O?'
                          : !isOverridden && borderline === 'GY'
                          ? 'G/Y?'
                          : !isOverridden && borderline === 'WY'
                          ? 'W/Y?'
                          : null;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleReviewTileClick(idx)}
                          title={t.scanner.tileTitle(idx + 1, t.colors[c], t.colors[selectedBrush])}
                          style={{
                            backgroundColor: tileMeta.hex,
                            borderColor: isUncertain ? '#F59E0B' : tileMeta.borderHex,
                            color: tileMeta.textHex,
                          }}
                          className={`relative rounded-xl border-2 flex flex-col items-center justify-center transition-transform hover:scale-[1.05] active:scale-95 cursor-pointer ${
                            isUncertain ? 'border-dashed ring-2 ring-amber-400/70' : ''
                          }`}
                        >
                          <span className="font-mono text-sm font-bold leading-none">
                            {tileMeta.shortLabel}
                          </span>
                          {borderLabel && (
                            <span className="font-mono text-[9px] font-semibold opacity-85 mt-0.5 leading-none">
                              {borderLabel}
                            </span>
                          )}
                          {/* Small raw sampled color dot so user can compare detected vs actual pixel */}
                          <span
                            className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border border-white/90 shadow-sm"
                            style={{ backgroundColor: rgbToCss(rawRgb) }}
                            title={t.scanner.rawSampleTitle}
                          />
                          {isOverridden && (
                            <span
                              className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-blue-600 ring-1 ring-white"
                              title={t.scanner.overriddenTitle}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Clean Alignment 3x3 Reticle Overlay — Solidly Masked Outside Scan Frame */}
            {showingReticle && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  style={
                    reticlePx > 0
                      ? { width: `${reticlePx}px`, height: `${reticlePx}px` }
                      : { width: '60%', aspectRatio: '1 / 1' }
                  }
                  className="relative"
                >
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap text-[11px] font-medium text-white/90">
                    {faceText.scanGuideTop}
                  </div>
                  <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap text-[11px] font-medium text-white/90">
                    {faceText.scanGuideBottom}
                  </div>
                  <div className="hidden sm:block absolute top-1/2 -left-4 -translate-x-full -translate-y-1/2 z-10 whitespace-nowrap text-[11px] font-medium text-white/85">
                    {faceText.scanGuideLeft}
                  </div>
                  <div className="hidden sm:block absolute top-1/2 -right-4 translate-x-full -translate-y-1/2 z-10 whitespace-nowrap text-[11px] font-medium text-white/85">
                    {faceText.scanGuideRight}
                  </div>

                  <div className="relative z-0 grid h-full w-full grid-cols-3 grid-rows-3 gap-2 p-1.5 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_#0B0D12]">
                    {Array.from({ length: 9 }).map((_, idx) => {
                      const isCenter = idx === 4;
                      const detectedColor = livePreview?.colors[idx] ?? null;
                      const isUncertain = livePreview?.uncertain[idx] ?? false;
                      const badgeMeta = detectedColor
                        ? COLORS[detectedColor]
                        : isCenter
                        ? COLORS[meta.defaultColor]
                        : null;
                      return (
                        <div
                          key={idx}
                          className={`relative rounded-xl border ${
                            isUncertain
                              ? 'border-amber-400 border-2'
                              : isCenter
                              ? 'border-white/95 border-2'
                              : 'border-white/55'
                          } flex items-center justify-center`}
                        >
                          <span className="w-2 h-2 rounded-full border border-white/85 bg-white/25" />
                          {badgeMeta && (
                            <span
                              style={{
                                backgroundColor: badgeMeta.hex,
                                borderColor: isUncertain ? '#F59E0B' : badgeMeta.borderHex,
                                color: badgeMeta.textHex,
                              }}
                              className="absolute bottom-1 right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[5px] border font-mono text-[10px] font-bold leading-none shadow-sm"
                            >
                              {badgeMeta.shortLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="absolute bottom-2.5 left-3 right-3 z-10 mx-auto w-fit max-w-[calc(100%-24px)] rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-[11px] sm:text-xs text-white/95 text-center leading-snug">
                  {loadedPhoto
                    ? t.scanner.reticleDragPhoto
                    : livePreview
                    ? t.scanner.reticleLiveLocked
                    : t.scanner.reticleAlign}
                </div>
              </div>
            )}

            {/* Idle / Closed Camera Overlay */}
            {cameraState === 'idle' && !loadedPhoto && !pendingReview && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 bg-[#111318] text-white px-6 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                  {allScanned && validation.valid && !validation.isSolved ? (
                    <Check className="w-6 h-6" />
                  ) : (
                    <CameraOff className="w-6 h-6 text-white/70" />
                  )}
                </div>
                <div className="max-w-sm space-y-1">
                  <p className="text-sm font-semibold">{t.scanner.cameraClosedTitle}</p>
                  <p className="text-xs leading-relaxed text-white/70">{t.scanner.cameraClosedBody}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="inline-flex items-center gap-2 rounded-lg bg-white/15 border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {t.scanner.openCamera}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-medium text-white/90 hover:bg-white/15 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {t.scanner.uploadFacePhoto}
                  </button>
                </div>
              </div>
            )}

            {/* Loading state */}
            {cameraState === 'starting' && !loadedPhoto && !pendingReview && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#111318] text-white/85 px-6 text-center">
                <Camera className="w-7 h-7 opacity-80" />
                <p className="text-sm font-medium">{t.scanner.startingCamera}</p>
                <p className="text-xs text-white/55">{t.scanner.allowCameraPrompt}</p>
              </div>
            )}

            {/* Sandbox / Camera Unavailable Fallback */}
            {cameraState === 'error' && !loadedPhoto && !pendingReview && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#161922] text-white px-6 text-center">
                <CameraOff className="w-8 h-8 text-white/60" />
                <div className="max-w-md space-y-1.5">
                  <p className="text-sm font-semibold">
                    {sandboxBlocked ? t.scanner.sandboxBlocksCamera : t.scanner.cameraUnavailable}
                  </p>
                  <p className="text-xs leading-relaxed text-white/75">{cameraError}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {t.scanner.uploadFacePhoto}
                  </button>
                  {sandboxBlocked && (
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-100 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedUrl ? t.scanner.linkCopied : t.scanner.copyAppLink}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t.scanner.retry}
                  </button>
                </div>
                <p className="text-[11px] text-white/45">
                  {t.scanner.dropTip}
                </p>
              </div>
            )}

            {isDraggingFile && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-blue-950/70 text-white text-sm font-semibold">
                {t.scanner.dropHereOverlay}
              </div>
            )}
          </div>

          {/* Photo Zoom Slider */}
          {loadedPhoto && !pendingReview && (
            <div className="flex items-center gap-3 px-1">
              <span className="text-xs font-medium text-[var(--studio-ink-muted)] whitespace-nowrap">
                {t.scanner.zoomPhoto}
              </span>
              <input
                type="range"
                min={0.6}
                max={2.6}
                step={0.05}
                value={loadedPhoto.zoom}
                onChange={(e) =>
                  setLoadedPhoto((prev) =>
                    prev ? { ...prev, zoom: Number(e.target.value) } : null,
                  )
                }
                className="flex-1 accent-blue-600 cursor-pointer"
              />
              <span className="text-xs font-mono tabular-nums text-[var(--studio-ink-muted)] w-10 text-right">
                {loadedPhoto.zoom.toFixed(1)}×
              </span>
            </div>
          )}

          {/* Review-mode Quick Override Color Bar */}
          {pendingReview && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2.5 panel-content-enter">
              <span className="text-xs font-medium text-[var(--studio-ink-muted)]">
                {t.scanner.overrideBrushLabel}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {COLOR_ORDER.map((c) => {
                  const selected = selectedBrush === c;
                  const cName = t.colors[c];
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onSelectBrush(c)}
                      title={t.scanner.paintColorTitle(cName)}
                      aria-label={t.scanner.selectColorAria(cName)}
                      style={{
                        backgroundColor: COLORS[c].hex,
                        borderColor: selected ? '#3B82F6' : COLORS[c].borderHex,
                      }}
                      className={`w-7 h-7 rounded-md border-2 transition-transform cursor-pointer ${
                        selected ? 'scale-110 ring-2 ring-blue-500/40' : 'hover:scale-105'
                      }`}
                    />
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setPendingReview((prev) => {
                      if (!prev) return null;
                      const centerColor = prev.colors[4];
                      return {
                        ...prev,
                        colors: Array(9).fill(centerColor) as CubeColor[],
                        overridden: prev.overridden.map((flag, i) => flag || prev.colors[i] !== centerColor),
                        uncertain: Array(9).fill(false),
                        borderlines: Array(9).fill(undefined),
                      };
                    });
                  }}
                  title={t.scanner.allColorTitle(t.colors[pendingReview.colors[4]])}
                  className="ml-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--studio-ink)] hover:border-blue-500/50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.scanner.allColorBtn(t.colors[pendingReview.colors[4]])}
                </button>
              </div>
            </div>
          )}

          {/* Primary Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {pendingReview ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => confirmPendingReview(true)}
                  disabled={solving}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {t.scanner.saveAndSolve(faceText.shortName)}
                </button>
                <button
                  type="button"
                  onClick={() => confirmPendingReview(false)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {t.scanner.saveFaceOnly}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingReview(null)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.scanner.retake}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={captureForReview}
                  disabled={cameraState !== 'active' && !loadedPhoto}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  {loadedPhoto
                    ? t.scanner.scanSnapshot(faceText.shortName)
                    : scannedFacesMap[activeFace]
                    ? t.scanner.retakeSnapshot(faceText.shortName)
                    : t.scanner.takeSnapshot}
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {t.scanner.uploadPhoto}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Cube sticker dye profile selector (Classic vs Neon/Bright speedcubes) */}
              <div
                className="flex items-center p-0.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)]"
                role="group"
                aria-label={t.scanner.colorStyleAria}
              >
                {(
                  [
                    { id: 'auto', label: t.scanner.profileAuto, title: t.scanner.profileAutoTitle },
                    { id: 'classic', label: t.scanner.profileClassic, title: t.scanner.profileClassicTitle },
                    { id: 'neon', label: t.scanner.profileNeon, title: t.scanner.profileNeonTitle },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeColorProfile(opt.id)}
                    title={opt.title}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      colorProfile === opt.id
                        ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm'
                        : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Extreme lighting adaptation mode (instantly re-analyses frozen snapshots!) */}
              <select
                aria-label={t.scanner.lightingAria}
                value={lightingMode}
                onChange={(e) => onChangeLightingMode(e.target.value as LightingMode)}
                title={t.scanner.lightingTitle}
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-2 text-xs font-medium text-[var(--studio-ink)] cursor-pointer"
              >
                <option value="auto">{t.scanner.lightingOptions.auto}</option>
                <option value="dim">{t.scanner.lightingOptions.dim}</option>
                <option value="bright">{t.scanner.lightingOptions.bright}</option>
                <option value="warm">{t.scanner.lightingOptions.warm}</option>
                <option value="cool">{t.scanner.lightingOptions.cool}</option>
              </select>

              <button
                type="button"
                onClick={() => setVideoRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                aria-label={t.scanner.rotateCameraAria(videoRotation)}
                title={t.scanner.rotateCameraTitle(videoRotation)}
                className={`inline-flex items-center gap-1 p-2 rounded-lg border transition-colors cursor-pointer ${
                  videoRotation !== 0
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
              >
                <RotateCw className="w-4 h-4" />
                {videoRotation !== 0 && (
                  <span className="font-mono text-[10px] font-semibold leading-none">{videoRotation}°</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMirrored((m) => !m)}
                aria-label={t.scanner.mirrorCameraAria}
                title={t.scanner.mirrorCameraAria}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  mirrored
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
              >
                <FlipHorizontal2 className="w-4 h-4" />
              </button>

              {hasMultipleCameras && (
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  aria-label={t.scanner.switchCameraAria}
                  title={t.scanner.switchCameraAria}
                  className="p-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors cursor-pointer"
                >
                  <SwitchCamera className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* 1-Tap Center Calibration Bar — runs directly off the sharp frozen snapshot center pixel! */}
          {pendingReview?.rgbs?.[4] && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-[var(--studio-ink-muted)]">
                <span
                  className="w-3.5 h-3.5 rounded-[4px] border border-[var(--studio-border)] shrink-0"
                  style={{ backgroundColor: rgbToCss(pendingReview.rgbs[4]) }}
                />
                <span>
                  {t.scanner.calibrateBefore}
                  <span className="font-semibold text-[var(--studio-ink)]">{t.scanner.calibrateCenter}</span>
                  {t.scanner.calibrateAfter}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {(['R', 'O', 'Y', 'G', 'B', 'W'] as CubeColor[]).map((c) => {
                  const isCal = Boolean(calibratedPalette[c]);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        onUpdateCalibration({ ...calibratedPalette, [c]: pendingReview.rgbs[4] });
                      }}
                      title={t.scanner.calibrateSaveTitle(t.colors[c])}
                      style={{
                        backgroundColor: calibratedPalette[c]
                          ? normalizeScannedColorToHex(calibratedPalette[c]!, c)
                          : COLORS[c].hex,
                        borderColor: isCal ? '#3B82F6' : COLORS[c].borderHex,
                        color: COLORS[c].textHex,
                      }}
                      className={`h-6 w-6 rounded-md border font-mono text-[10px] font-bold transition-transform hover:scale-110 active:scale-95 cursor-pointer ${
                        isCal ? 'ring-1 ring-blue-500/40' : ''
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
                {Object.keys(calibratedPalette).length > 0 && (
                  <button
                    type="button"
                    onClick={onResetCalibration}
                    className="ml-1 text-[11px] font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] cursor-pointer whitespace-nowrap"
                  >
                    {t.scanner.reset}
                  </button>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-[var(--studio-ink-muted)] leading-relaxed">
            {faceText.scanInstruction} {t.scanner.snapshotTip}
          </p>
        </section>

        {/* Right: Scan Progress + Live Editable 2D Net (Manual Override Anytime) */}
        <aside className="flex flex-col gap-5 min-w-0">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-[var(--studio-ink)]">{t.scanner.capturedFaces}</h3>
              <span className="text-xs text-[var(--studio-ink-muted)] tabular-nums">
                {t.scanner.completeRatio(scannedCount)}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {SCAN_SEQUENCE.map((face) => {
                const isDone = Boolean(scannedSamples[face]);
                const isCurrent = activeFace === face;
                const fMeta = FACE_META[face];
                const centerColor = facelets[FACE_OFFSET[face] + 4] ?? fMeta.defaultColor;
                return (
                  <button
                    key={face}
                    type="button"
                    onClick={() => handleSelectFace(face)}
                    className={`flex flex-col items-center gap-1 rounded-xl py-2 px-1 border text-xs transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 dark:border-blue-500 text-blue-900 dark:text-blue-200 font-semibold'
                        : isDone
                        ? 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-ink)]'
                        : 'bg-[var(--studio-surface-subtle)] border-transparent text-[var(--studio-ink-muted)] hover:border-[var(--studio-border)]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-[4px] border flex items-center justify-center"
                      style={{
                        backgroundColor: COLORS[centerColor].hex,
                        borderColor: COLORS[centerColor].borderHex,
                      }}
                    >
                      {isDone && (
                        <Check
                          className="w-2.5 h-2.5 stroke-[3]"
                          style={{ color: COLORS[centerColor].textHex }}
                        />
                      )}
                    </span>
                    <span className="font-mono text-[11px]">{face}</span>
                  </button>
                );
              })}
            </div>

            {/* Compact Remapped Cube Palette indicator */}
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-3 py-2">
              <span className="text-[11px] font-medium text-[var(--studio-ink-muted)] whitespace-nowrap">
                {t.scanner.remappedColors}
              </span>
              <div className="flex items-center gap-1.5">
                {COLOR_ORDER.map((c) => {
                  const rgb = calibratedPalette[c];
                  const isMapped = Boolean(rgb);
                  const swatchHex = rgb ? normalizeScannedColorToHex(rgb, c) : COLORS[c].hex;
                  return (
                    <span
                      key={c}
                      title={
                        isMapped
                          ? t.scanner.remappedTitle(t.colors[c], swatchHex)
                          : t.scanner.defaultVividTitle(t.colors[c])
                      }
                      style={{
                        backgroundColor: swatchHex,
                        borderColor: isMapped ? '#3B82F6' : COLORS[c].borderHex,
                      }}
                      className={`w-4 h-4 rounded-full ${
                        isMapped ? 'border-2' : 'border border-dashed opacity-55'
                      }`}
                    />
                  );
                })}
                {Object.keys(calibratedPalette).length > 0 && (
                  <button
                    type="button"
                    onClick={onResetCalibration}
                    className="ml-1 text-[11px] font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] cursor-pointer whitespace-nowrap"
                  >
                    {t.scanner.reset}
                  </button>
                )}
              </div>
            </div>
          </div>

          <hr className="border-[var(--studio-border)]" />

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--studio-ink)]">{t.scanner.manualOverrideNet}</h3>
                {manualOverrideCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-[var(--studio-ink-muted)]">
                    {t.scanner.lockedCount(manualOverrideCount)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onResetScan}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.scanner.clearAll}
              </button>
            </div>

            <CubeNet2D
              facelets={facelets}
              editable
              selectedColor={selectedBrush}
              onStickerClick={onStickerClick}
              onRotateFace={onRotateFace}
              highlightedIndices={
                smartFix && smartFix.highlightIndices.length > 0
                  ? new Set(smartFix.highlightIndices)
                  : undefined
              }
              activeFace={activeFace}
              scannedFaces={scannedFacesMap}
              onFaceSelect={handleSelectFace}
              showLetters={showLetters}
              compact
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--studio-ink-muted)]">{t.scanner.selectColorTap}</span>
              <div className="flex items-center gap-1.5">
                {COLOR_ORDER.map((c) => {
                  const selected = selectedBrush === c;
                  const cName = t.colors[c];
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onSelectBrush(c)}
                      title={t.scanner.paintColorTitle(cName)}
                      aria-label={t.scanner.selectColorAria(cName)}
                      style={{
                        backgroundColor: COLORS[c].hex,
                        borderColor: selected ? '#3B82F6' : COLORS[c].borderHex,
                      }}
                      className={`w-7 h-7 rounded-md border-2 transition-transform cursor-pointer ${
                        selected ? 'scale-110 ring-2 ring-blue-500/40' : 'hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <hr className="border-[var(--studio-border)]" />

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums">
                {COLOR_ORDER.map((c) => {
                  const count = validation.counts[c];
                  const ok = count === 9;
                  return (
                    <span
                      key={c}
                      className={`inline-flex items-center gap-1 ${
                        ok
                          ? 'text-[var(--studio-ink)] font-medium'
                          : count > 9
                          ? 'text-red-600 dark:text-red-400 font-semibold'
                          : 'text-[var(--studio-ink-muted)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] border inline-block"
                        style={{
                          backgroundColor: COLORS[c].hex,
                          borderColor: COLORS[c].borderHex,
                        }}
                      />
                      {count}/9
                    </span>
                  );
                })}
              </div>

              {allScanned && (
                <button
                  type="button"
                  onClick={onAutoBalance}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap"
                  title={t.scanner.autoBalanceTitle}
                >
                  <Wand2 className="w-3 h-3" />
                  {t.scanner.autoBalance}
                </button>
              )}
            </div>

            {smartFix && !validation.valid && (
              <div className="rounded-xl border border-blue-200 dark:border-blue-500/35 bg-blue-50/90 dark:bg-blue-950/60 px-3 py-2.5 flex flex-col gap-2">
                <div className="text-xs leading-relaxed text-blue-950 dark:text-blue-100">
                  <span className="font-semibold">
                    {smartFix.exact ? t.scanner.fixDetected : t.scanner.orientationFix}
                  </span>
                  {smartFix.summary}
                </div>
                <button
                  type="button"
                  onClick={onApplySmartFix}
                  className="self-start inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {t.scanner.applyFix}
                </button>
              </div>
            )}

            {validation.message && !validation.valid && !smartFix && (
              <p
                className={`text-xs leading-relaxed ${
                  validation.errorCode === 'incomplete'
                    ? 'text-[var(--studio-ink-muted)]'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {canSolvePartial && validation.errorCode === 'incomplete'
                  ? (() => {
                      const complete = countCompleteFaces(facelets);
                      const target =
                        scannedSamples[activeFace]
                          ? activeFace
                          : lastCapturedFace && scannedSamples[lastCapturedFace]
                          ? lastCapturedFace
                          : activeFace;
                      const prog = getScannedFaceProgress(facelets, target);
                      const extra =
                        prog.filled === 9 && prog.center
                          ? t.scanner.partialExtra(t.faces[target].shortName, prog.matching, t.colors[prog.center])
                          : '';
                      return t.scanner.partialSolveReady(complete, extra);
                    })()
                  : validation.message}
              </p>
            )}

            {validation.valid && validation.isSolved && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {t.scanner.alreadySolvedMsg}
              </p>
            )}

            {solveError && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300 leading-relaxed">
                {solveError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {(() => {
                // Always target a face the user actually scanned instead of advancing onto stale default stickers
                const solveTargetFace: FaceKey = scannedSamples[activeFace]
                  ? activeFace
                  : lastCapturedFace && scannedSamples[lastCapturedFace]
                  ? lastCapturedFace
                  : activeFace;
                const targetProg = getScannedFaceProgress(facelets, solveTargetFace);
                const useSingleFace =
                  !validation.valid &&
                  targetProg.filled === 9 &&
                  (!canSolvePartial || (scannedCount === 1 && Boolean(scannedSamples[solveTargetFace])));

                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (useSingleFace) {
                        onSolveSingleFace(solveTargetFace);
                      } else {
                        onSolve();
                      }
                    }}
                    disabled={
                      (!validation.valid && !canSolvePartial && targetProg.filled < 9) ||
                      validation.isSolved ||
                      solving
                    }
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-[var(--studio-surface-subtle)] disabled:text-[var(--studio-ink-muted)] disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {solving
                      ? t.scanner.solving
                      : allScanned && validation.valid && !validation.isSolved
                      ? t.scanner.calculateSolution
                      : useSingleFace
                      ? t.scanner.solveFaceOnly(t.faces[solveTargetFace].shortName)
                      : canSolvePartial && !validation.valid
                      ? t.scanner.solvePartialBtn(Math.max(1, countCompleteFaces(facelets)))
                      : t.scanner.solveCube}
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors whitespace-nowrap cursor-pointer"
                title={t.scanner.tryDemoTitle}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.scanner.tryDemo}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Automatic Solution Ready Modal after all 6 faces are validly scanned */}
      {solutionReadyOpen && active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="solution-ready-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setSolutionReadyOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] shadow-2xl p-6 flex flex-col items-center text-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSolutionReadyOpen(false)}
              aria-label={t.scanner.reviewScan}
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Check className="w-6 h-6" strokeWidth={2.5} />
            </div>

            <div className="space-y-1.5">
              <h3
                id="solution-ready-title"
                className="text-xl font-bold tracking-tight text-[var(--studio-ink)]"
              >
                {t.scanner.solutionReadyTitle}
              </h3>
              <p className="text-sm text-[var(--studio-ink-muted)] leading-relaxed">
                {t.scanner.solutionReadyBody}
              </p>
            </div>

            <div className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-3 flex items-center justify-center">
              <CubeNet2D
                facelets={facelets}
                editable={false}
                showLetters={showLetters}
                compact
              />
            </div>

            <div className="w-full flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSolutionReadyOpen(false);
                  onSolve();
                }}
                disabled={solving}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {solving ? t.scanner.solving : t.scanner.viewSolution}
              </button>
              <button
                type="button"
                onClick={() => setSolutionReadyOpen(false)}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--studio-ink)] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.scanner.reviewScan}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
