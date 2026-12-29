import type { CubeColor, FaceKey, LightingMode } from '../cube/types';
import type { StudioThemeId } from '../theme/studioTheme';

export type AppLanguage = 'en' | 'vi';

export const LANGUAGE_STORAGE_KEY = 'ayeescube_lang_v1';

export function loadSavedLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === 'en' || raw === 'vi') return raw;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export interface FaceTranslation {
  name: string;
  shortName: string;
  scanGuideTop: string;
  scanGuideBottom: string;
  scanGuideLeft: string;
  scanGuideRight: string;
  scanInstruction: string;
  transitionHint: string;
}

export interface Translations {
  metaTitle: string;
  languageLabel: string;
  switchToEnglish: string;
  switchToVietnamese: string;
  colors: Record<CubeColor, string>;
  faces: Record<FaceKey, FaceTranslation>;
  themes: Record<StudioThemeId, string>;
  nav: {
    homeAria: string;
    primaryAria: string;
    mobileAria: string;
    studio: string;
    studioShort: string;
    scanner: string;
    scannerShort: string;
    net: string;
    netShort: string;
    guide: string;
    guideShort: string;
    trivia: string;
    triviaShort: string;
  };
  header: {
    chooseThemeAria: string;
    changeBackgroundTitle: string;
    backgroundOptionsAria: string;
    studioBackground: string;
    solving: string;
    solveCube: string;
    solvePartial: (facesCount: number) => string;
    scanCube: string;
    scanShort: string;
  };
  studio: {
    lockedTurning: (face: FaceKey) => string;
    lockedView: string;
    lockedViewTurn: string;
    dragHintMobile: string;
    dragHintDesktop: string;
    cubeSolved: string;
    readyToSolve: string;
    partialScan: (facesCount: number) => string;
    needsReview: string;
    legendTop: string;
    legendFront: string;
    legendRight: string;
    stepOf: (current: number, total: number, complete: boolean, partialFaces: number | null) => string;
    estSolveComplete: string;
    cubeSolvedExclaim: string;
    dragOrTapTurn: (notation: string) => string;
    solutionReady: string;
    stepByStepPlayback: string;
    noSolutionYet: string;
    followArrow: (expected: string) => string;
  };
  guide: {
    title: string;
    allStepsDone: (total: number) => string;
    guidingSlowly: string;
    pausedReady: string;
    hide: string;
    showGuide: string;
    holdPrefix: string;
    holdFocusedFace: (face: FaceKey) => string;
    holdDefault: string;
    turnPrefix: string;
    tipPrefix: string;
    tipBody: string;
    upNext: string;
    completePartialNote: string;
    completeFullNote: string;
    pauseGuide: string;
    replaySlowly: string;
    autoGuide: string;
    resetView: string;
    resetCameraTitle: string;
    shortcutsHint: string;
    movesDone: (total: number) => string;
    estimatedSolvedFooter: string;
    fullSolvedFooter: string;
    estimatedFrom: (facesCount: number) => string;
    scanNextFace: string;
    restartAria: string;
    restartTitle: string;
    prevAria: string;
    prevTitle: string;
    nextAria: string;
    nextTitle: string;
    previousCubeLabel: string;
    nextCubeLabel: string;
    prevCubeAria: (notation: string | null) => string;
    nextCubeAria: (notation: string | null) => string;
    pause: string;
    replay: string;
    play: string;
    speedAria: string;
    speedSlow: string;
    speedPractice: string;
    speedSteady: string;
    speedFast: string;
    speedTimerLabel: string;
    speedTimerDone: string;
    speedTimerMoves: (count: number) => string;
    speedTimerTps: (tps: string) => string;
    speedTimerResetAria: string;
    lightingOnTitle: string;
    lightingOffTitle: string;
    lightingOnAria: string;
    lightingOffAria: string;
    emptyPromptBefore: string;
    emptyPromptBold: string;
    emptyPromptAfter: string;
    openScanner: string;
    solveCurrentCube: string;
  };
  dock: {
    toggleTitle: string;
    hideControls: string;
    showControls: string;
    solveCube: string;
    solving: string;
    scramble: string;
    scrambleAria: string;
    undo: string;
    undoAria: string;
    reset: string;
    lightingOnTitle: string;
    lightingOffTitle: string;
    light3d: string;
    flat: string;
    scanned: string;
    vivid: string;
    scannedTitle: string;
    vividDisabledTitle: string;
    labels: string;
    labelsTitle: string;
    recenter: string;
    recenterTitle: string;
    back: string;
    backTitle: string;
    skin: string;
    skinTitle: string;
    muteAria: string;
    unmuteAria: string;
    turn: string;
  };
  netEditor: {
    title: string;
    subtitle: string;
    hideLetters: string;
    showLetters: string;
    loadScramble: string;
    clearAll: string;
    solvePartial: (facesCount: number) => string;
    solveCube: string;
    solving: string;
    fixDetected: string;
    orientationFix: string;
    applyFix: string;
    alreadySolved: string;
    validSolvable: string;
    netAria: string;
    stickerTitle: (
      faceShort: string,
      localNum: number,
      colorName: string | null,
      isEstimated: boolean,
      isHighlighted: boolean,
    ) => string;
    stickerAria: (
      faceShort: string,
      localNum: number,
      colorName: string | null,
      isEstimated: boolean,
    ) => string;
    rotateFaceTitle: (faceShort: string, face: FaceKey) => string;
    rotateFaceAria: (faceShort: string) => string;
    fillFaceTitle: (faceShort: string, face: FaceKey) => string;
    fillFaceAria: (faceShort: string) => string;
  };
  skins: {
    dialogAria: string;
    title: string;
    alignSolved: string;
    alignSolvedTitle: string;
    subtitle: string;
    closeAria: string;
    recenterPhoto: string;
    recenterColors: string;
    recenterAlt: string;
    viewRecenterTitle: string;
    uploadRecenterTitle: string;
    removeRecenterAria: string;
    backPhoto: string;
    backColors: string;
    backAlt: string;
    viewBackTitle: string;
    uploadBackTitle: string;
    removeBackAria: string;
    topWhiteHint: string;
    frontGreenHint: string;
    rightRedHint: string;
    bottomYellowHint: string;
    backBlueHint: string;
    leftOrangeHint: string;
    upload: string;
    replace: string;
    perColor: string;
    uploadColorTitle: (colorName: string, faceName: string) => string;
    removeColorAria: (colorName: string) => string;
    colorAlt: (colorName: string) => string;
    layoutAria: string;
    fillFace: string;
    fillFaceTitle: string;
    tile: string;
    tileTitle: string;
    colorRim: string;
    colorRimTitle: string;
    fullPhoto: string;
    fullPhotoTitle: string;
    clear: string;
    clearTitle: string;
    loadError: string;
  };
  scanner: {
    faceStep: (step: number) => string;
    reviewOverride: string;
    verifyFace: (faceName: string) => string;
    scanFace: (faceName: string) => string;
    centerLabel: (colorName: string) => string;
    pendingConfirm: string;
    liveReading: string;
    captured: string;
    waitingCapture: string;
    closePhotoAria: string;
    cancel: string;
    capturedAlt: (faceName: string) => string;
    flaggedPrompt: (count: number) => string;
    checkTilesPrompt: string;
    tileTitle: (idx: number, tileColor: string, brushColor: string) => string;
    rawSampleTitle: string;
    overriddenTitle: string;
    reticleDragPhoto: string;
    reticleLiveLocked: string;
    reticleAlign: string;
    startingCamera: string;
    allowCameraPrompt: string;
    sandboxBlocksCamera: string;
    cameraUnavailable: string;
    uploadFacePhoto: string;
    linkCopied: string;
    copyAppLink: string;
    retry: string;
    dropTip: string;
    dropHereOverlay: string;
    zoomPhoto: string;
    overrideBrushLabel: string;
    paintColorTitle: (colorName: string) => string;
    selectColorAria: (colorName: string) => string;
    allColorBtn: (colorName: string) => string;
    allColorTitle: (colorName: string) => string;
    saveAndSolve: (faceShort: string) => string;
    saveFaceOnly: string;
    retake: string;
    scanSnapshot: (faceShort: string) => string;
    retakeSnapshot: (faceShort: string) => string;
    takeSnapshot: string;
    uploadPhoto: string;
    colorStyleAria: string;
    profileAuto: string;
    profileClassic: string;
    profileNeon: string;
    profileAutoTitle: string;
    profileClassicTitle: string;
    profileNeonTitle: string;
    lightingAria: string;
    lightingTitle: string;
    lightingOptions: Record<LightingMode, string>;
    rotateCameraAria: (deg: number) => string;
    rotateCameraTitle: (deg: number) => string;
    mirrorCameraAria: string;
    switchCameraAria: string;
    calibrateBefore: string;
    calibrateCenter: string;
    calibrateAfter: string;
    calibrateSaveTitle: (colorName: string) => string;
    reset: string;
    snapshotTip: string;
    capturedFaces: string;
    completeRatio: (count: number) => string;
    remappedColors: string;
    remappedTitle: (colorName: string, hex: string) => string;
    defaultVividTitle: (colorName: string) => string;
    manualOverrideNet: string;
    lockedCount: (count: number) => string;
    clearAll: string;
    selectColorTap: string;
    autoBalance: string;
    autoBalanceTitle: string;
    fixDetected: string;
    orientationFix: string;
    applyFix: string;
    partialSolveReady: (complete: number, extra: string) => string;
    partialExtra: (faceShort: string, matching: number, colorName: string) => string;
    alreadySolvedMsg: string;
    solving: string;
    calculateSolution: string;
    solveFaceOnly: (faceShort: string) => string;
    solvePartialBtn: (facesCount: number) => string;
    solveCube: string;
    tryDemo: string;
    tryDemoTitle: string;
    solutionReadyTitle: string;
    solutionReadyBody: string;
    viewSolution: string;
    reviewScan: string;
    cameraClosedTitle: string;
    cameraClosedBody: string;
    openCamera: string;
    errors: {
      acquireStream: string;
      policyBlocked: string;
      iframeNoMedia: string;
      noMediaHttps: string;
      iframeDenied: string;
      denied: string;
      iframeNoCamera: string;
      noCamera: string;
      busy: string;
      iframeGeneric: string;
      generic: string;
    };
  };
  pwa: {
    installAppAria: string;
    installShort: string;
    installIOSAria: string;
    installIOSTitle: string;
    iosGuideTitle: string;
    closeGuideAria: string;
    iosStep1Before: string;
    iosStep1Bold: string;
    iosStep1After: string;
    iosStep2Before: string;
    iosStep2Bold: string;
    iosStep2After: string;
    iosStep3Before: string;
    iosStep3Bold: string;
    iosStep3After: string;
    gotIt: string;
  };
  androidUpdate: {
    title: string;
    subtitle: string;
    download: string;
    later: string;
  };
  splash: {
    didYouKnow: string;
    nextFact: string;
    readyCta: string;
  };
  triviaPage: {
    title: string;
    subtitle: string;
    allCategories: string;
    searchPlaceholder: string;
    randomFact: string;
    showingRange: (start: number, end: number, total: number) => string;
    noResults: string;
    clearFilters: string;
    prevPage: string;
    nextPage: string;
    pageLabel: (page: number, totalPages: number) => string;
  };
  offline: string;
  webglLost: string;
  solver: {
    unableEstimate: string;
    fixHighlighted: string;
    alreadySolved: string;
    partialFaceSolved: string;
    unableSolveState: string;
    finishNineStickers: (face: FaceKey) => string;
    unableGenerateFace: string;
    singleFaceAlreadySolved: string;
    unableSolveFace: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    metaTitle: "Ayee'sCube - Rubik's Cube Scanner & Solver",
    languageLabel: 'Language',
    switchToEnglish: 'English (UK)',
    switchToVietnamese: 'Vietnamese (Tiếng Việt)',
    colors: {
      W: 'White',
      Y: 'Yellow',
      G: 'Green',
      B: 'Blue',
      R: 'Red',
      O: 'Orange',
    },
    faces: {
      F: {
        name: 'Front Face',
        shortName: 'Front',
        scanGuideTop: 'White on top',
        scanGuideBottom: 'Yellow on bottom',
        scanGuideLeft: 'Orange left',
        scanGuideRight: 'Red right',
        scanInstruction: 'Hold the cube with the Green center facing the camera and White on top.',
        transitionHint: 'Starting position',
      },
      R: {
        name: 'Right Face',
        shortName: 'Right',
        scanGuideTop: 'White on top',
        scanGuideBottom: 'Yellow on bottom',
        scanGuideLeft: 'Green left',
        scanGuideRight: 'Blue right',
        scanInstruction: 'Keep White on top and turn the cube 90° left to show the Red center.',
        transitionHint: 'Turn cube left once',
      },
      B: {
        name: 'Back Face',
        shortName: 'Back',
        scanGuideTop: 'White on top',
        scanGuideBottom: 'Yellow on bottom',
        scanGuideLeft: 'Red left',
        scanGuideRight: 'Orange right',
        scanInstruction: 'Keep White on top and turn the cube 90° left to show the Blue center.',
        transitionHint: 'Turn cube left once',
      },
      L: {
        name: 'Left Face',
        shortName: 'Left',
        scanGuideTop: 'White on top',
        scanGuideBottom: 'Yellow on bottom',
        scanGuideLeft: 'Blue left',
        scanGuideRight: 'Green right',
        scanInstruction: 'Keep White on top and turn the cube 90° left to show the Orange center.',
        transitionHint: 'Turn cube left once',
      },
      U: {
        name: 'Top Face',
        shortName: 'Top',
        scanGuideTop: 'Blue on top',
        scanGuideBottom: 'Green on bottom',
        scanGuideLeft: 'Orange left',
        scanGuideRight: 'Red right',
        scanInstruction:
          'Hold Green facing you first (NOT Orange), then tilt Top down so Blue is at the top edge and Green is at the bottom edge.',
        transitionHint: 'From Green, tilt top toward you (Blue top)',
      },
      D: {
        name: 'Bottom Face',
        shortName: 'Bottom',
        scanGuideTop: 'Green on top',
        scanGuideBottom: 'Blue on bottom',
        scanGuideLeft: 'Orange left',
        scanGuideRight: 'Red right',
        scanInstruction:
          'Roll the top edge away from you twice from White (keep Orange left, Red right) so Green is on top and Yellow faces you.',
        transitionHint: 'Roll top away twice (Green top, Blue bottom)',
      },
    },
    themes: {
      obsidian: 'Obsidian',
      midnight: 'Midnight',
      kinetic: 'Kinetic',
      slate: 'Slate',
      cloud: 'Light',
    },
    nav: {
      homeAria: "Ayee'sCube home",
      primaryAria: 'Primary',
      mobileAria: 'Mobile navigation',
      studio: '3D Cube',
      studioShort: 'Cube',
      scanner: 'Scanner',
      scannerShort: 'Scan',
      net: 'Net Editor',
      netShort: 'Net',
      guide: 'Solve Guide',
      guideShort: 'Guide',
      trivia: 'Trivia',
      triviaShort: 'Trivia',
    },
    header: {
      chooseThemeAria: 'Choose background theme',
      changeBackgroundTitle: 'Change background',
      backgroundOptionsAria: 'Background options',
      studioBackground: 'Studio Background',
      solving: 'Solving…',
      solveCube: 'Solve Cube',
      solvePartial: (n) => `Solve (${n}/6)`,
      scanCube: 'Scan Cube',
      scanShort: 'Scan',
    },
    studio: {
      lockedTurning: (face) => `Locked on ${face} · Release to snap`,
      lockedView: 'View locked · Drag to turn face',
      lockedViewTurn: 'View locked · Drag to turn',
      dragHintMobile: 'Drag face to turn · Outside to orbit',
      dragHintDesktop: 'Drag face to turn · Drag outside to orbit',
      cubeSolved: 'Cube solved',
      readyToSolve: 'Ready to solve',
      partialScan: (n) => `Partial scan (${n}/6 faces)`,
      needsReview: 'Needs review in Net Editor',
      legendTop: 'Top: White (U)',
      legendFront: 'Front: Green (F)',
      legendRight: 'Right: Red (R)',
      stepOf: (cur, total, complete, partialFaces) =>
        `Step ${cur} / ${total}${complete ? ' · Complete' : ''}${partialFaces !== null ? ` · Est. (${partialFaces}/6)` : ''}`,
      estSolveComplete: 'Estimated solve complete',
      cubeSolvedExclaim: 'Cube solved!',
      dragOrTapTurn: (notation) => `Drag or tap to turn ${notation}`,
      solutionReady: 'Solution ready',
      stepByStepPlayback: 'Step-by-step playback',
      noSolutionYet: 'No solution loaded yet',
      followArrow: (expected) => `Follow the arrow: turn ${expected}`,
    },
    guide: {
      title: 'Practice Guide',
      allStepsDone: (total) => `All ${total} step${total === 1 ? '' : 's'} done`,
      guidingSlowly: 'Guiding slowly — tap Pause anytime',
      pausedReady: 'Paused — turn your cube when ready',
      hide: 'Hide',
      showGuide: 'Show Guide',
      holdPrefix: '1. Hold: ',
      holdFocusedFace: (face) => `Start facing the scanned ${face} face, keeping White on top.`,
      holdDefault: 'Hold White on top (U), Green facing you (F), Red on your right (R).',
      turnPrefix: '2. Turn: ',
      tipPrefix: '3. Tip: ',
      tipBody: 'Follow the blue curved arrow on the 3D cube — move slowly at your own pace.',
      upNext: 'Up next: ',
      completePartialNote:
        'Estimated solve complete! Scan all 6 faces if you want the exact solution for the rest of your cube.',
      completeFullNote: 'Great job — every step is complete and your cube is solved.',
      pauseGuide: 'Pause Guide',
      replaySlowly: 'Replay Slowly',
      autoGuide: 'Auto-Guide',
      resetView: 'Reset View',
      resetCameraTitle: 'Reset camera angle',
      shortcutsHint: 'Space: Play/Pause · ← / →: Prev / Next · H: Hide dock',
      movesDone: (total) => `${total} / ${total} moves done`,
      estimatedSolvedFooter: 'Estimated faces solved — scan all 6 for exact solution.',
      fullSolvedFooter: 'Every step complete — cube solved.',
      estimatedFrom: (n) => `Estimated from ${n}/6 scanned.`,
      scanNextFace: 'Scan next face',
      restartAria: 'Restart solution',
      restartTitle: 'Restart',
      prevAria: 'Previous move',
      prevTitle: 'Previous (←)',
      nextAria: 'Next move',
      nextTitle: 'Next (→)',
      previousCubeLabel: 'Previous',
      nextCubeLabel: 'Next Move',
      prevCubeAria: (notation) =>
        notation ? `Undo previous move ${notation}` : 'No previous move',
      nextCubeAria: (notation) =>
        notation ? `Play next move ${notation}` : 'All moves complete',
      pause: 'Pause',
      replay: 'Replay',
      play: 'Play',
      speedAria: 'Guide speed',
      speedSlow: 'Slow',
      speedPractice: 'Practice',
      speedSteady: 'Steady',
      speedFast: 'Speed',
      speedTimerLabel: 'Speed Solve',
      speedTimerDone: 'Solved in',
      speedTimerMoves: (count) => `${count} moves`,
      speedTimerTps: (tps) => `${tps} TPS`,
      speedTimerResetAria: 'Reset speed timer and cube to start',
      lightingOnTitle: '3D lighting ON — tap for flat pure colors (no specular)',
      lightingOffTitle: 'Flat true colors ON — tap to turn 3D lighting back on',
      lightingOnAria: 'Turn off 3D lighting and specular effects',
      lightingOffAria: 'Turn on 3D lighting',
      emptyPromptBefore: 'Scan your cube or tap ',
      emptyPromptBold: 'Solve Cube',
      emptyPromptAfter: ' to generate step-by-step moves.',
      openScanner: 'Open Scanner',
      solveCurrentCube: 'Solve Current Cube',
    },
    dock: {
      toggleTitle: 'Toggle controls (H)',
      hideControls: 'Hide Controls',
      showControls: 'Show Controls',
      solveCube: 'Solve Cube',
      solving: 'Solving…',
      scramble: 'Scramble',
      scrambleAria: 'Scramble cube',
      undo: 'Undo',
      undoAria: 'Undo last turn',
      reset: 'Reset',
      lightingOnTitle: '3D lighting ON — tap to turn off specular & 3D shading for pure flat colors',
      lightingOffTitle: 'Flat true colors ON (3D lighting & specular OFF) — tap to turn 3D lighting back on',
      light3d: '3D Light',
      flat: 'Flat',
      scanned: 'Scanned',
      vivid: 'Vivid',
      scannedTitle: "Switch between your scanned cube's remapped colors and default vivid colors",
      vividDisabledTitle: 'Scan a cube face first to unlock your scanned colors',
      labels: 'Labels',
      labelsTitle: 'Show color letters on tiles',
      recenter: 'Recenter',
      recenterTitle: 'Reset to Front 3 faces (White, Green, Red)',
      back: 'Back',
      backTitle: 'Flip to Back 3 faces (Yellow, Blue, Orange)',
      skin: 'Skin',
      skinTitle: 'Upload photo skins for Recenter, Back, or individual faces',
      muteAria: 'Mute sound',
      unmuteAria: 'Unmute sound',
      turn: 'Turn',
    },
    netEditor: {
      title: 'Cube Net Editor',
      subtitle: 'Pick a color below, then tap any tile on the unfolded net to correct or paint stickers manually.',
      hideLetters: 'Hide Letters',
      showLetters: 'Show Letters',
      loadScramble: 'Load Scramble',
      clearAll: 'Clear All',
      solvePartial: (n) => `Solve Partial (${n}/6)`,
      solveCube: 'Solve Cube',
      solving: 'Solving…',
      fixDetected: 'Fix detected: ',
      orientationFix: 'Orientation fix: ',
      applyFix: 'Apply Fix',
      alreadySolved: 'This cube is already solved.',
      validSolvable: 'Cube state is valid and mathematically solvable.',
      netAria: "Unfolded 2D Rubik's cube net",
      stickerTitle: (faceShort, localNum, colorName, isEst, isHl) =>
        `${faceShort} · sticker ${localNum}${
          colorName
            ? ` (${colorName}${isEst ? ' — estimated' : ''}${isHl ? ' — suggested fix' : ''})`
            : ' (empty)'
        }`,
      stickerAria: (faceShort, localNum, colorName, isEst) =>
        `${faceShort} sticker ${localNum}: ${colorName ?? 'empty'}${isEst ? ' (estimated)' : ''}`,
      rotateFaceTitle: (faceShort, face) => `Rotate ${faceShort} (${face}) 90° clockwise`,
      rotateFaceAria: (faceShort) => `Rotate ${faceShort} face 90 degrees clockwise`,
      fillFaceTitle: (faceShort, face) => `Fill ${faceShort} (${face}) with selected color`,
      fillFaceAria: (faceShort) => `Fill ${faceShort} face with selected color`,
    },
    skins: {
      dialogAria: 'Cube photo skins',
      title: 'Photo Skins',
      alignSolved: 'Align (Solved)',
      alignSolvedTitle: 'Reset cube to solved so uploaded photos align seamlessly',
      subtitle: 'Map one photo across the Recenter 3 faces or Back 3 faces, or override individual sides.',
      closeAria: 'Close photo skins',
      recenterPhoto: 'Recenter Photo',
      recenterColors: 'White · Green · Red',
      recenterAlt: 'Recenter skin',
      viewRecenterTitle: 'View Recenter photo',
      uploadRecenterTitle: 'Upload Recenter photo',
      removeRecenterAria: 'Remove Recenter photo',
      backPhoto: 'Back Photo',
      backColors: 'Yellow · Blue · Orange',
      backAlt: 'Back skin',
      viewBackTitle: 'View Back photo',
      uploadBackTitle: 'Upload Back photo',
      removeBackAria: 'Remove Back photo',
      topWhiteHint: 'Top White (U)',
      frontGreenHint: 'Front Green (F)',
      rightRedHint: 'Right Red (R)',
      bottomYellowHint: 'Bottom Yellow (D)',
      backBlueHint: 'Back Blue (B)',
      leftOrangeHint: 'Left Orange (L)',
      upload: 'Upload',
      replace: 'Replace',
      perColor: 'Per Color',
      uploadColorTitle: (colorName, faceName) => `Upload photo for ${colorName} (${faceName})`,
      removeColorAria: (colorName) => `Remove ${colorName} photo`,
      colorAlt: (colorName) => `${colorName} skin`,
      layoutAria: 'Per color image layout',
      fillFace: 'Fill Face',
      fillFaceTitle: 'Fill Face: stretch 1 photo cleanly across all 9 stickers of that face',
      tile: 'Tile',
      tileTitle: 'Tile: repeat the full photo onto each individual sticker of that color',
      colorRim: 'Color Rim',
      colorRimTitle: 'Keep thin colored borders so the cube stays solvable',
      fullPhoto: 'Full Photo',
      fullPhotoTitle: 'Fill every tile edge-to-edge with your photo',
      clear: 'Clear',
      clearTitle: 'Remove all uploaded photo skins',
      loadError: 'Could not load that image. Try a JPG, PNG, or WebP photo.',
    },
    scanner: {
      faceStep: (step) => `Face ${step} of 6`,
      reviewOverride: 'Review & override colors',
      verifyFace: (faceName) => `Verify ${faceName}`,
      scanFace: (faceName) => `Scan ${faceName}`,
      centerLabel: (colorName) => `(${colorName} center)`,
      pendingConfirm: 'Pending confirmation',
      liveReading: 'Live reading · Ready to capture',
      captured: 'Captured',
      waitingCapture: 'Waiting to capture',
      closePhotoAria: 'Close photo',
      cancel: 'Cancel',
      capturedAlt: (faceName) => `Captured ${faceName}`,
      flaggedPrompt: (count) =>
        `${count} tile${count === 1 ? '' : 's'} flagged — tap any tile to override before saving`,
      checkTilesPrompt: 'Check each tile against your cube — tap any tile to fix before saving',
      tileTitle: (idx, tileColor, brushColor) =>
        `Tile ${idx}: ${tileColor} — click to paint ${brushColor} (or cycle)`,
      rawSampleTitle: 'Actual sampled pixel color',
      overriddenTitle: 'Manually overridden',
      reticleDragPhoto: 'Drag photo to align 9 stickers, then tap Scan Snapshot',
      reticleLiveLocked: 'Live colors locked — tap Take Snapshot to freeze & confirm',
      reticleAlign: 'Align 9 stickers inside grid, then tap Take Snapshot',
      startingCamera: 'Starting camera…',
      allowCameraPrompt: 'Allow camera permission when prompted.',
      sandboxBlocksCamera: 'Preview sandbox blocks camera',
      cameraUnavailable: 'Camera unavailable',
      uploadFacePhoto: 'Upload Face Photo',
      linkCopied: 'Link Copied',
      copyAppLink: 'Copy App Link',
      retry: 'Retry',
      dropTip: 'Tip: You can drag and drop a photo here, paste a screenshot (Ctrl+V), or plot colors manually on the net.',
      dropHereOverlay: 'Drop cube face photo to align & scan',
      zoomPhoto: 'Zoom photo',
      overrideBrushLabel: 'Override brush (tap tiles above):',
      paintColorTitle: (colorName) => `Paint ${colorName}`,
      selectColorAria: (colorName) => `Select ${colorName} brush`,
      allColorBtn: (colorName) => `All ${colorName}`,
      allColorTitle: (colorName) => `Fill all 9 tiles with ${colorName} to calibrate a solid face`,
      saveAndSolve: (faceShort) => `Save & Solve ${faceShort}`,
      saveFaceOnly: 'Save Face Only',
      retake: 'Retake',
      scanSnapshot: (faceShort) => `Scan ${faceShort} Snapshot`,
      retakeSnapshot: (faceShort) => `Retake ${faceShort} Snapshot`,
      takeSnapshot: 'Take Snapshot',
      uploadPhoto: 'Upload Photo',
      colorStyleAria: 'Cube color style',
      profileAuto: 'Auto',
      profileClassic: 'Classic',
      profileNeon: 'Neon',
      profileAutoTitle: 'Balanced detection for both classic and bright speedcubes',
      profileClassicTitle: "Tuned for classic matte/glossy Rubik's brand colors",
      profileNeonTitle: 'Tuned for bright / fluorescent speedcubes (neon lime-green & reddish-orange)',
      lightingAria: 'Lighting adaptation',
      lightingTitle: 'Adapt white balance and exposure for extreme lighting (updates frozen snapshot immediately)',
      lightingOptions: {
        auto: 'Light: Auto',
        dim: 'Light: Low / Dim',
        bright: 'Light: Bright / Glare',
        warm: 'Light: Warm Bulb',
        cool: 'Light: Cool LED',
      },
      rotateCameraAria: (deg) => `Rotate camera 90 degrees (currently ${deg} degrees)`,
      rotateCameraTitle: (deg) => (deg === 0 ? 'Rotate camera 90°' : `Rotated ${deg}° — tap to rotate 90°`),
      mirrorCameraAria: 'Mirror camera preview',
      switchCameraAria: 'Switch camera',
      calibrateBefore: 'Calibrate snapshot ',
      calibrateCenter: 'center',
      calibrateAfter: ' pixel as:',
      calibrateSaveTitle: (colorName) => `Save frozen center pixel as your cube's exact ${colorName}`,
      reset: 'Reset',
      snapshotTip:
        'Snap a still frame first for accurate color sampling — adjust Light or Auto/Classic/Neon right on the frozen snapshot without retaking it.',
      capturedFaces: 'Captured Faces',
      completeRatio: (count) => `${count} / 6 complete`,
      remappedColors: 'Remapped Colors',
      remappedTitle: (colorName, hex) => `${colorName} remapped from your scan (${hex})`,
      defaultVividTitle: (colorName) => `${colorName} using default vivid color`,
      manualOverrideNet: 'Manual Override Net',
      lockedCount: (count) => `${count} locked`,
      clearAll: 'Clear all',
      selectColorTap: 'Select color & tap tile:',
      autoBalance: 'Auto-Balance',
      autoBalanceTitle: 'Rebalance unlocked stickers to exact 9 per color using the 6 captured center colors',
      fixDetected: 'Fix detected: ',
      orientationFix: 'Orientation fix: ',
      applyFix: 'Apply Fix',
      partialSolveReady: (complete, extra) =>
        `Ready for partial solve (${complete}/6 faces scanned)${extra}. Hidden faces will be estimated — scan all 6 for an exact solve.`,
      partialExtra: (faceShort, matching, colorName) =>
        ` (${faceShort}: ${matching}/9 matching ${colorName})`,
      alreadySolvedMsg: 'Your cube is already solved. Rotate faces or scramble to test the solver.',
      solving: 'Solving…',
      calculateSolution: 'Calculate Solution',
      solveFaceOnly: (faceShort) => `Solve ${faceShort} Face Only`,
      solvePartialBtn: (facesCount) => `Solve Partial (${facesCount}/6)`,
      solveCube: 'Solve Cube',
      tryDemo: 'Try Demo',
      tryDemoTitle: 'Fill a valid scrambled cube to try the 3D solver right away',
      solutionReadyTitle: 'Solution is Ready',
      solutionReadyBody: 'All 6 faces scanned and verified. Your camera has been closed.',
      viewSolution: 'View Solution',
      reviewScan: 'Review Scan',
      cameraClosedTitle: 'Camera closed',
      cameraClosedBody: 'All 6 faces are ready. Open the camera anytime to rescan a face.',
      openCamera: 'Open Camera',
      errors: {
        acquireStream: 'Unable to acquire camera stream.',
        policyBlocked:
          'This preview window blocks live camera access. Copy the app link to open it in a standalone browser tab for live scanning, or upload/drop a photo of each face below.',
        iframeNoMedia:
          'Live camera is unavailable inside this embedded preview sandbox. Open the app URL directly in a browser tab, or upload/drop face photos below.',
        noMediaHttps:
          'Camera access is not available in this browser (requires HTTPS). Upload or drop photos of each face below.',
        iframeDenied:
          'This preview sandbox blocked camera access. Copy the app link to open it in a full browser tab, or upload/drop a photo of each face right here.',
        denied:
          'Camera permission was denied. Allow camera access in your browser bar and tap Retry, or upload/drop face photos below.',
        iframeNoCamera:
          'No camera is exposed to this sandbox preview. Copy the app link to open it directly in your browser, or upload/drop face photos right here.',
        noCamera: 'No camera was detected on this device. Upload, drop, or paste photos of each cube face below.',
        busy: 'Your camera is busy in another app or tab. Close the other camera app and tap Retry, or upload face photos below.',
        iframeGeneric:
          'The preview sandbox could not connect to your camera. Open the app URL directly in a browser tab, or upload/drop face photos below.',
        generic: 'Unable to start the camera. Tap Retry or upload/drop photos of each face.',
      },
    },
    pwa: {
      installAppAria: "Install Ayee'sCube app",
      installShort: 'Install',
      installIOSAria: 'Install on iPhone or iPad',
      installIOSTitle: 'Install on iOS',
      iosGuideTitle: 'Install on iPhone / iPad',
      closeGuideAria: 'Close guide',
      iosStep1Before: '1. Tap the ',
      iosStep1Bold: 'Share',
      iosStep1After: " button in Safari's toolbar.",
      iosStep2Before: '2. Scroll down and tap ',
      iosStep2Bold: 'Add to Home Screen',
      iosStep2After: '.',
      iosStep3Before: '3. Tap ',
      iosStep3Bold: 'Add',
      iosStep3After: " to launch Ayee'sCube full-screen like an app.",
      gotIt: 'Got it',
    },
    androidUpdate: {
      title: 'New update available',
      subtitle: "Download the latest Ayee'sCube APK from GitHub Releases to get the newest features.",
      download: 'Download APK',
      later: 'Later',
    },
    splash: {
      didYouKnow: 'Did you know?',
      nextFact: 'Another fact',
      readyCta: "Ready to Ayee'sCube?",
    },
    triviaPage: {
      title: "Ayee'sCube Trivia",
      subtitle: '100 curated facts about history, math, mechanics, speedcubing, and patterns.',
      allCategories: 'All',
      searchPlaceholder: 'Search facts…',
      randomFact: 'Surprise fact',
      showingRange: (start, end, total) => `Showing ${start}–${end} of ${total}`,
      noResults: 'No trivia facts matched your search.',
      clearFilters: 'Clear filters',
      prevPage: 'Previous',
      nextPage: 'Next',
      pageLabel: (page, totalPages) => `Page ${page} of ${totalPages}`,
    },
    offline: 'Offline mode — solver works locally',
    webglLost: 'WebGL display context was interrupted — restoring 3D view…',
    solver: {
      unableEstimate: 'Unable to estimate missing stickers.',
      fixHighlighted: 'Fix the highlighted stickers before solving.',
      alreadySolved: 'This cube is already solved.',
      partialFaceSolved:
        'The scanned face is already solved (all stickers match its center). Scan another face or scramble to generate moves.',
      unableSolveState: 'Unable to solve this cube state.',
      finishNineStickers: (face) => `Finish all 9 stickers on the ${face} face first.`,
      unableGenerateFace: 'Unable to generate a solve from this face.',
      singleFaceAlreadySolved:
        'This face is already solved (9/9 matching). Scan a scrambled face to generate moves.',
      unableSolveFace: 'Unable to solve this face.',
    },
  },
  vi: {
    metaTitle: "Ayee'sCube — Máy Quét & Giải Khối Rubik",
    languageLabel: 'Ngôn ngữ',
    switchToEnglish: 'Tiếng Anh (UK)',
    switchToVietnamese: 'Tiếng Việt (VN)',
    colors: {
      W: 'Trắng',
      Y: 'Vàng',
      G: 'Xanh lá',
      B: 'Xanh dương',
      R: 'Đỏ',
      O: 'Cam',
    },
    faces: {
      F: {
        name: 'Mặt trước',
        shortName: 'Trước',
        scanGuideTop: 'Trắng ở trên',
        scanGuideBottom: 'Vàng ở dưới',
        scanGuideLeft: 'Cam bên trái',
        scanGuideRight: 'Đỏ bên phải',
        scanInstruction: 'Giữ khối Rubik sao cho tâm Xanh lá hướng vào camera và mặt Trắng ở trên.',
        transitionHint: 'Vị trí bắt đầu',
      },
      R: {
        name: 'Mặt phải',
        shortName: 'Phải',
        scanGuideTop: 'Trắng ở trên',
        scanGuideBottom: 'Vàng ở dưới',
        scanGuideLeft: 'Xanh lá bên trái',
        scanGuideRight: 'Xanh dương bên phải',
        scanInstruction: 'Giữ Trắng ở trên và xoay cả khối 90° sang trái để thấy tâm Đỏ.',
        transitionHint: 'Xoay cả khối sang trái 1 lần',
      },
      B: {
        name: 'Mặt sau',
        shortName: 'Sau',
        scanGuideTop: 'Trắng ở trên',
        scanGuideBottom: 'Vàng ở dưới',
        scanGuideLeft: 'Đỏ bên trái',
        scanGuideRight: 'Cam bên phải',
        scanInstruction: 'Giữ Trắng ở trên và xoay cả khối 90° sang trái để thấy tâm Xanh dương.',
        transitionHint: 'Xoay cả khối sang trái 1 lần',
      },
      L: {
        name: 'Mặt trái',
        shortName: 'Trái',
        scanGuideTop: 'Trắng ở trên',
        scanGuideBottom: 'Vàng ở dưới',
        scanGuideLeft: 'Xanh dương bên trái',
        scanGuideRight: 'Xanh lá bên phải',
        scanInstruction: 'Giữ Trắng ở trên và xoay cả khối 90° sang trái để thấy tâm Cam.',
        transitionHint: 'Xoay cả khối sang trái 1 lần',
      },
      U: {
        name: 'Mặt trên',
        shortName: 'Trên',
        scanGuideTop: 'Xanh dương ở trên',
        scanGuideBottom: 'Xanh lá ở dưới',
        scanGuideLeft: 'Cam bên trái',
        scanGuideRight: 'Đỏ bên phải',
        scanInstruction:
          'Hướng mặt Xanh lá về phía bạn trước (KHÔNG phải Cam), rồi nghiêng mặt Trên xuống để Xanh dương ở cạnh trên và Xanh lá ở cạnh dưới.',
        transitionHint: 'Từ Xanh lá, nghiêng mặt trên về phía bạn',
      },
      D: {
        name: 'Mặt dưới',
        shortName: 'Dưới',
        scanGuideTop: 'Xanh lá ở trên',
        scanGuideBottom: 'Xanh dương ở dưới',
        scanGuideLeft: 'Cam bên trái',
        scanGuideRight: 'Đỏ bên phải',
        scanInstruction:
          'Lật cạnh trên ra xa bạn hai lần từ mặt Trắng (giữ Cam bên trái, Đỏ bên phải) để Xanh lá ở trên và Vàng hướng vào bạn.',
        transitionHint: 'Lật ra xa 2 lần (Xanh lá trên, Xanh dương dưới)',
      },
    },
    themes: {
      obsidian: 'Than chì',
      midnight: 'Đêm xanh',
      kinetic: 'Động lực',
      slate: 'Xám đá',
      cloud: 'Sáng',
    },
    nav: {
      homeAria: "Trang chủ Ayee'sCube",
      primaryAria: 'Điều hướng chính',
      mobileAria: 'Điều hướng di động',
      studio: 'Khối 3D',
      studioShort: 'Khối 3D',
      scanner: 'Quét Camera',
      scannerShort: 'Quét',
      net: 'Bảng Màu 2D',
      netShort: 'Bảng 2D',
      guide: 'Hướng Dẫn Giải',
      guideShort: 'Giải',
      trivia: 'Khám Phá',
      triviaShort: 'Trivia',
    },
    header: {
      chooseThemeAria: 'Chọn giao diện nền',
      changeBackgroundTitle: 'Đổi màu nền',
      backgroundOptionsAria: 'Tùy chọn màu nền',
      studioBackground: 'Nền Studio',
      solving: 'Đang giải…',
      solveCube: 'Giải Rubik',
      solvePartial: (n) => `Giải (${n}/6)`,
      scanCube: 'Quét Khối',
      scanShort: 'Quét',
    },
    studio: {
      lockedTurning: (face) => `Đang khóa mặt ${face} · Thả để khớp`,
      lockedView: 'Đã khóa góc nhìn · Kéo để xoay mặt',
      lockedViewTurn: 'Đã khóa góc nhìn · Kéo để xoay',
      dragHintMobile: 'Kéo mặt để xoay · Kéo ngoài để xoay góc',
      dragHintDesktop: 'Kéo mặt để xoay · Kéo vùng ngoài để xoay góc nhìn',
      cubeSolved: 'Đã giải xong',
      readyToSolve: 'Sẵn sàng giải',
      partialScan: (n) => `Quét một phần (${n}/6 mặt)`,
      needsReview: 'Cần kiểm tra lại ở Bảng 2D',
      legendTop: 'Trên: Trắng (U)',
      legendFront: 'Trước: Xanh lá (F)',
      legendRight: 'Phải: Đỏ (R)',
      stepOf: (cur, total, complete, partialFaces) =>
        `Bước ${cur} / ${total}${complete ? ' · Hoàn tất' : ''}${partialFaces !== null ? ` · Ước tính (${partialFaces}/6)` : ''}`,
      estSolveComplete: 'Hoàn tất giải ước tính',
      cubeSolvedExclaim: 'Giải xong khối Rubik!',
      dragOrTapTurn: (notation) => `Kéo hoặc chạm để xoay ${notation}`,
      solutionReady: 'Lời giải đã sẵn sàng',
      stepByStepPlayback: 'Phát từng bước giải',
      noSolutionYet: 'Chưa có lời giải nào',
      followArrow: (expected) => `Theo mũi tên: xoay ${expected}`,
    },
    guide: {
      title: 'Hướng Dẫn Tập Giải',
      allStepsDone: (total) => `Đã xong cả ${total} bước`,
      guidingSlowly: 'Đang hướng dẫn chậm — bấm Tạm dừng bất cứ lúc nào',
      pausedReady: 'Đã tạm dừng — xoay khối của bạn khi sẵn sàng',
      hide: 'Ẩn',
      showGuide: 'Hiện Hướng Dẫn',
      holdPrefix: '1. Cầm khối: ',
      holdFocusedFace: (face) => `Hướng mặt ${face} vừa quét về phía bạn, giữ Trắng ở trên.`,
      holdDefault: 'Giữ Trắng ở trên (U), Xanh lá hướng về bạn (F), Đỏ bên phải (R).',
      turnPrefix: '2. Xoay: ',
      tipPrefix: '3. Mẹo: ',
      tipBody: 'Làm theo mũi tên cong màu xanh trên khối 3D — xoay chậm rãi theo nhịp của bạn.',
      upNext: 'Tiếp theo: ',
      completePartialNote:
        'Đã hoàn tất giải ước tính! Quét đủ 6 mặt nếu bạn muốn lời giải chính xác cho toàn bộ khối.',
      completeFullNote: 'Tuyệt vời — mọi bước đã hoàn tất và khối Rubik của bạn đã được giải.',
      pauseGuide: 'Tạm dừng',
      replaySlowly: 'Phát lại chậm',
      autoGuide: 'Tự động hướng dẫn',
      resetView: 'Đặt lại góc',
      resetCameraTitle: 'Đặt lại góc nhìn camera',
      shortcutsHint: 'Space: Phát/Tạm dừng · ← / →: Trước / Sau · H: Ẩn thanh dưới',
      movesDone: (total) => `Đã xong ${total} / ${total} bước`,
      estimatedSolvedFooter: 'Đã giải xong các mặt ước tính — quét đủ 6 mặt để giải chính xác.',
      fullSolvedFooter: 'Hoàn tất mọi bước — khối Rubik đã được giải.',
      estimatedFrom: (n) => `Ước tính từ ${n}/6 mặt đã quét.`,
      scanNextFace: 'Quét mặt tiếp theo',
      restartAria: 'Quay lại từ đầu',
      restartTitle: 'Làm lại từ đầu',
      prevAria: 'Bước trước',
      prevTitle: 'Bước trước (←)',
      nextAria: 'Bước tiếp theo',
      nextTitle: 'Bước tiếp theo (→)',
      previousCubeLabel: 'Bước trước',
      nextCubeLabel: 'Bước tiếp',
      prevCubeAria: (notation) =>
        notation ? `Hoàn tác bước trước ${notation}` : 'Chưa có bước trước đó',
      nextCubeAria: (notation) =>
        notation ? `Thực hiện bước tiếp theo ${notation}` : 'Đã hoàn thành tất cả bước',
      pause: 'Tạm dừng',
      replay: 'Phát lại',
      play: 'Phát',
      speedAria: 'Tốc độ hướng dẫn',
      speedSlow: 'Chậm',
      speedPractice: 'Luyện tập',
      speedSteady: 'Vừa',
      speedFast: 'Tốc độ',
      speedTimerLabel: 'Giải Tốc Độ',
      speedTimerDone: 'Hoàn thành trong',
      speedTimerMoves: (count) => `${count} bước`,
      speedTimerTps: (tps) => `${tps} bước/s`,
      speedTimerResetAria: 'Đặt lại đồng hồ tốc độ và đưa khối về đầu',
      lightingOnTitle: 'Đèn 3D đang BẬT — chạm để chuyển sang màu phẳng không bóng',
      lightingOffTitle: 'Màu phẳng đang BẬT — chạm để bật lại ánh sáng 3D',
      lightingOnAria: 'Tắt ánh sáng 3D và hiệu ứng phản chiếu',
      lightingOffAria: 'Bật ánh sáng 3D',
      emptyPromptBefore: 'Quét khối Rubik hoặc bấm ',
      emptyPromptBold: 'Giải Rubik',
      emptyPromptAfter: ' để tạo các bước giải chi tiết.',
      openScanner: 'Mở Máy Quét',
      solveCurrentCube: 'Giải Khối Hiện Tại',
    },
    dock: {
      toggleTitle: 'Ẩn/hiện bảng điều khiển (H)',
      hideControls: 'Ẩn Điều Khiển',
      showControls: 'Hiện Điều Khiển',
      solveCube: 'Giải Rubik',
      solving: 'Đang giải…',
      scramble: 'Trộn khối',
      scrambleAria: 'Trộn ngẫu nhiên khối Rubik',
      undo: 'Hoàn tác',
      undoAria: 'Hoàn tác nước đi vừa rồi',
      reset: 'Đặt lại',
      lightingOnTitle: 'Đèn 3D đang BẬT — chạm để tắt bóng và xem màu phẳng chuẩn',
      lightingOffTitle: 'Màu phẳng đang BẬT — chạm để bật lại ánh sáng 3D',
      light3d: 'Đèn 3D',
      flat: 'Phẳng',
      scanned: 'Màu quét',
      vivid: 'Màu chuẩn',
      scannedTitle: 'Chuyển đổi giữa màu thực tế vừa quét và bảng màu tiêu chuẩn',
      vividDisabledTitle: 'Hãy quét ít nhất một mặt để mở khóa màu quét thực tế',
      labels: 'Ký hiệu',
      labelsTitle: 'Hiện chữ cái viết tắt của màu trên từng ô',
      recenter: 'Mặt trước',
      recenterTitle: 'Đưa về 3 mặt chính diện (Trắng, Xanh lá, Đỏ)',
      back: 'Mặt sau',
      backTitle: 'Xoay sang 3 mặt phía sau (Vàng, Xanh dương, Cam)',
      skin: 'Ảnh dán',
      skinTitle: 'Tải ảnh lên để dán lên mặt trước, mặt sau hoặc từng màu',
      muteAria: 'Tắt âm thanh',
      unmuteAria: 'Bật âm thanh',
      turn: 'Xoay',
    },
    netEditor: {
      title: 'Bảng Chỉnh Màu 2D',
      subtitle: 'Chọn một màu bên dưới, rồi chạm vào ô bất kỳ trên sơ đồ trải phẳng để tô hoặc sửa màu thủ công.',
      hideLetters: 'Ẩn Chữ Cái',
      showLetters: 'Hiện Chữ Cái',
      loadScramble: 'Nạp Thế Trộn Mẫu',
      clearAll: 'Xóa Hết',
      solvePartial: (n) => `Giải Một Phần (${n}/6)`,
      solveCube: 'Giải Rubik',
      solving: 'Đang giải…',
      fixDetected: 'Phát hiện lỗi sửa được: ',
      orientationFix: 'Gợi ý xoay hướng: ',
      applyFix: 'Áp Dụng Sửa',
      alreadySolved: 'Khối Rubik này đã được giải sẵn.',
      validSolvable: 'Trạng thái khối hợp lệ và có thể giải được.',
      netAria: 'Sơ đồ trải phẳng 2D của khối Rubik',
      stickerTitle: (faceShort, localNum, colorName, isEst, isHl) =>
        `${faceShort} · ô số ${localNum}${
          colorName
            ? ` (${colorName}${isEst ? ' — ước tính' : ''}${isHl ? ' — gợi ý sửa' : ''})`
            : ' (trống)'
        }`,
      stickerAria: (faceShort, localNum, colorName, isEst) =>
        `${faceShort} ô số ${localNum}: ${colorName ?? 'trống'}${isEst ? ' (ước tính)' : ''}`,
      rotateFaceTitle: (faceShort, face) => `Xoay mặt ${faceShort} (${face}) 90° theo chiều kim đồng hồ`,
      rotateFaceAria: (faceShort) => `Xoay mặt ${faceShort} 90 độ theo chiều kim đồng hồ`,
      fillFaceTitle: (faceShort, face) => `Tô toàn bộ mặt ${faceShort} (${face}) bằng màu đang chọn`,
      fillFaceAria: (faceShort) => `Tô toàn bộ mặt ${faceShort} bằng màu đang chọn`,
    },
    skins: {
      dialogAria: 'Ảnh dán bề mặt khối Rubik',
      title: 'Ảnh Bề Mặt',
      alignSolved: 'Căn thẳng (Đã giải)',
      alignSolvedTitle: 'Đặt lại khối về trạng thái hoàn chỉnh để ảnh tải lên khớp liền mạch',
      subtitle: 'Phủ 1 ảnh lên 3 mặt chính diện hoặc 3 mặt sau, hoặc chọn ảnh riêng cho từng màu.',
      closeAria: 'Đóng bảng ảnh bề mặt',
      recenterPhoto: 'Ảnh Mặt Chính Diện',
      recenterColors: 'Trắng · Xanh lá · Đỏ',
      recenterAlt: 'Ảnh 3 mặt trước',
      viewRecenterTitle: 'Xem 3 mặt chính diện',
      uploadRecenterTitle: 'Tải ảnh cho 3 mặt chính diện',
      removeRecenterAria: 'Xóa ảnh mặt chính diện',
      backPhoto: 'Ảnh Mặt Phía Sau',
      backColors: 'Vàng · Xanh dương · Cam',
      backAlt: 'Ảnh 3 mặt sau',
      viewBackTitle: 'Xem 3 mặt phía sau',
      uploadBackTitle: 'Tải ảnh cho 3 mặt sau',
      removeBackAria: 'Xóa ảnh mặt sau',
      topWhiteHint: 'Trên Trắng (U)',
      frontGreenHint: 'Trước Xanh lá (F)',
      rightRedHint: 'Phải Đỏ (R)',
      bottomYellowHint: 'Dưới Vàng (D)',
      backBlueHint: 'Sau Xanh dương (B)',
      leftOrangeHint: 'Trái Cam (L)',
      upload: 'Tải lên',
      replace: 'Thay ảnh',
      perColor: 'Theo Màu',
      uploadColorTitle: (colorName, faceName) => `Tải ảnh cho màu ${colorName} (${faceName})`,
      removeColorAria: (colorName) => `Xóa ảnh màu ${colorName}`,
      colorAlt: (colorName) => `Ảnh màu ${colorName}`,
      layoutAria: 'Bố cục ảnh theo từng màu',
      fillFace: 'Phủ Toàn Mặt',
      fillFaceTitle: 'Phủ Toàn Mặt: trải liền mạch 1 ảnh qua cả 9 ô của mặt đó',
      tile: 'Lặp Từng Ô',
      tileTitle: 'Lặp Từng Ô: lặp lại nguyên ảnh lên từng ô nhỏ của màu đó',
      colorRim: 'Viền Màu',
      colorRimTitle: 'Giữ đường viền màu mỏng để bạn vẫn nhìn ra cách giải khối',
      fullPhoto: 'Tràn Ảnh',
      fullPhotoTitle: 'Phủ ảnh tràn viền trên từng ô vuông',
      clear: 'Xóa hết',
      clearTitle: 'Gỡ bỏ toàn bộ ảnh bề mặt đã tải lên',
      loadError: 'Không thể đọc tệp ảnh đó. Hãy thử ảnh JPG, PNG hoặc WebP.',
    },
    scanner: {
      faceStep: (step) => `Mặt ${step} / 6`,
      reviewOverride: 'Kiểm tra & chỉnh sửa màu',
      verifyFace: (faceName) => `Xác nhận ${faceName}`,
      scanFace: (faceName) => `Quét ${faceName}`,
      centerLabel: (colorName) => `(tâm ${colorName})`,
      pendingConfirm: 'Chờ xác nhận',
      liveReading: 'Đang nhận diện · Sẵn sàng chụp',
      captured: 'Đã quét',
      waitingCapture: 'Chờ chụp ảnh',
      closePhotoAria: 'Đóng ảnh',
      cancel: 'Hủy',
      capturedAlt: (faceName) => `Ảnh đã chụp ${faceName}`,
      flaggedPrompt: (count) =>
        `Có ${count} ô chưa chắc chắn — chạm vào ô để sửa màu trước khi lưu`,
      checkTilesPrompt: 'Đối chiếu từng ô với khối thật — chạm vào ô bất kỳ để sửa trước khi lưu',
      tileTitle: (idx, tileColor, brushColor) =>
        `Ô ${idx}: ${tileColor} — bấm để tô ${brushColor} (hoặc đổi vòng)`,
      rawSampleTitle: 'Màu điểm ảnh thực tế camera thu được',
      overriddenTitle: 'Đã chỉnh màu thủ công',
      reticleDragPhoto: 'Kéo ảnh để khớp 9 ô, rồi bấm Quét Ảnh Chụp',
      reticleLiveLocked: 'Đã khóa màu trực tiếp — bấm Chụp Ảnh để giữ hình & xác nhận',
      reticleAlign: 'Căn 9 ô nằm gọn trong khung lưới, rồi bấm Chụp Ảnh',
      startingCamera: 'Đang bật camera…',
      allowCameraPrompt: 'Vui lòng cho phép quyền truy cập camera khi trình duyệt hỏi.',
      sandboxBlocksCamera: 'Cửa sổ xem trước chặn camera',
      cameraUnavailable: 'Không dùng được camera',
      uploadFacePhoto: 'Tải Ảnh Mặt Rubik',
      linkCopied: 'Đã Sao Chép Liên Kết',
      copyAppLink: 'Sao Chép Liên Kết',
      retry: 'Thử lại',
      dropTip: 'Mẹo: Bạn có thể kéo thả ảnh vào đây, dán ảnh chụp màn hình (Ctrl+V), hoặc tô màu thủ công ở bảng 2D.',
      dropHereOverlay: 'Thả ảnh mặt Rubik để căn chỉnh & quét',
      zoomPhoto: 'Thu phóng ảnh',
      overrideBrushLabel: 'Cọ sửa màu (chạm ô phía trên):',
      paintColorTitle: (colorName) => `Tô màu ${colorName}`,
      selectColorAria: (colorName) => `Chọn cọ màu ${colorName}`,
      allColorBtn: (colorName) => `Tất cả ${colorName}`,
      allColorTitle: (colorName) => `Tô cả 9 ô bằng màu ${colorName} để hiệu chỉnh mặt đồng màu`,
      saveAndSolve: (faceShort) => `Lưu & Giải Mặt ${faceShort}`,
      saveFaceOnly: 'Chỉ Lưu Mặt Này',
      retake: 'Chụp lại',
      scanSnapshot: (faceShort) => `Quét Mặt ${faceShort}`,
      retakeSnapshot: (faceShort) => `Chụp Lại ${faceShort}`,
      takeSnapshot: 'Chụp Ảnh',
      uploadPhoto: 'Tải Ảnh Lên',
      colorStyleAria: 'Hệ màu khối Rubik',
      profileAuto: 'Tự động',
      profileClassic: 'Cổ điển',
      profileNeon: 'Neon',
      profileAutoTitle: 'Nhận diện cân bằng cho cả khối cổ điển và khối thi đấu màu sáng',
      profileClassicTitle: 'Tối ưu cho màu Rubik truyền thống nhám/bóng',
      profileNeonTitle: 'Tối ưu cho khối Rubik thi đấu màu dạ quang sáng (xanh lá non & cam đỏ)',
      lightingAria: 'Cân bằng ánh sáng',
      lightingTitle: 'Điều chỉnh cân bằng trắng và độ sáng theo môi trường (cập nhật tức thì lên ảnh vừa chụp)',
      lightingOptions: {
        auto: 'Ánh sáng: Tự động',
        dim: 'Ánh sáng: Tối / Thiếu sáng',
        bright: 'Ánh sáng: Chói / Lóa',
        warm: 'Ánh sáng: Đèn vàng',
        cool: 'Ánh sáng: Đèn LED trắng',
      },
      rotateCameraAria: (deg) => `Xoay camera 90 độ (hiện tại ${deg} độ)`,
      rotateCameraTitle: (deg) => (deg === 0 ? 'Xoay camera 90°' : `Đã xoay ${deg}° — chạm để xoay thêm 90°`),
      mirrorCameraAria: 'Lật gương hình ảnh camera',
      switchCameraAria: 'Đổi camera trước / sau',
      calibrateBefore: 'Hiệu chỉnh điểm ',
      calibrateCenter: 'tâm',
      calibrateAfter: ' ảnh thành màu:',
      calibrateSaveTitle: (colorName) => `Lưu điểm ảnh tâm vừa chụp làm màu ${colorName} chuẩn của khối`,
      reset: 'Đặt lại',
      snapshotTip:
        'Chụp tĩnh từng mặt để lấy mẫu màu chuẩn nhất — có thể đổi chế độ Ánh sáng hoặc Tự động/Cổ điển/Neon ngay trên ảnh vừa chụp mà không cần chụp lại.',
      capturedFaces: 'Các Mặt Đã Quét',
      completeRatio: (count) => `Đã xong ${count} / 6`,
      remappedColors: 'Bảng Màu Đã Hiệu Chỉnh',
      remappedTitle: (colorName, hex) => `${colorName} đã hiệu chỉnh theo khối của bạn (${hex})`,
      defaultVividTitle: (colorName) => `${colorName} đang dùng màu chuẩn mặc định`,
      manualOverrideNet: 'Bảng 2D Chỉnh Tay',
      lockedCount: (count) => `Đã khóa ${count}`,
      clearAll: 'Xóa hết',
      selectColorTap: 'Chọn màu & chạm vào ô:',
      autoBalance: 'Tự Cân Bằng',
      autoBalanceTitle: 'Cân bằng lại các ô chưa khóa về đúng 9 ô mỗi màu dựa theo 6 tâm đã quét',
      fixDetected: 'Phát hiện lỗi sửa được: ',
      orientationFix: 'Gợi ý xoay hướng: ',
      applyFix: 'Áp Dụng Sửa',
      partialSolveReady: (complete, extra) =>
        `Sẵn sàng giải một phần (đã quét ${complete}/6 mặt)${extra}. Các mặt ẩn sẽ được ước tính — quét đủ 6 mặt để giải chính xác.`,
      partialExtra: (faceShort, matching, colorName) =>
        ` (${faceShort}: ${matching}/9 ô cùng màu ${colorName})`,
      alreadySolvedMsg: 'Khối Rubik đã ở trạng thái hoàn chỉnh. Hãy xoay hoặc trộn để thử giải.',
      solving: 'Đang giải…',
      calculateSolution: 'Tính Lời Giải',
      solveFaceOnly: (faceShort) => `Chỉ Giải Mặt ${faceShort}`,
      solvePartialBtn: (facesCount) => `Giải Một Phần (${facesCount}/6)`,
      solveCube: 'Giải Khối Rubik',
      tryDemo: 'Thử Mẫu',
      tryDemoTitle: 'Nạp một thế trộn hợp lệ để thử ngay trình giải 3D',
      solutionReadyTitle: 'Lời Giải Đã Sẵn Sàng',
      solutionReadyBody: 'Đã quét và xác minh đủ 6 mặt. Camera đã được đóng.',
      viewSolution: 'Xem Lời Giải',
      reviewScan: 'Xem Lại Bản Quét',
      cameraClosedTitle: 'Đã đóng camera',
      cameraClosedBody: 'Đã quét đủ 6 mặt. Bạn có thể mở lại camera bất cứ lúc nào để quét lại.',
      openCamera: 'Mở Camera',
      errors: {
        acquireStream: 'Không thể kết nối luồng camera.',
        policyBlocked:
          'Cửa sổ xem trước này chặn quyền dùng camera trực tiếp. Hãy sao chép liên kết để mở trên tab trình duyệt riêng, hoặc tải ảnh từng mặt lên bên dưới.',
        iframeNoMedia:
          'Không thể dùng camera trực tiếp trong khung xem trước. Hãy mở địa chỉ ứng dụng ở tab trình duyệt riêng, hoặc tải ảnh lên bên dưới.',
        noMediaHttps:
          'Trình duyệt không hỗ trợ truy cập camera (cần HTTPS). Hãy tải lên hoặc kéo thả ảnh từng mặt bên dưới.',
        iframeDenied:
          'Khung xem trước đã chặn quyền camera. Sao chép liên kết để mở ở tab trình duyệt đầy đủ, hoặc tải ảnh từng mặt trực tiếp tại đây.',
        denied:
          'Quyền truy cập camera đã bị từ chối. Hãy cấp quyền trên thanh địa chỉ trình duyệt và bấm Thử lại, hoặc tải ảnh từng mặt bên dưới.',
        iframeNoCamera:
          'Không tìm thấy camera trong khung xem trước. Sao chép liên kết để mở trực tiếp trên trình duyệt, hoặc tải ảnh từng mặt tại đây.',
        noCamera:
          'Không phát hiện thấy camera trên thiết bị này. Hãy tải lên, kéo thả hoặc dán ảnh từng mặt Rubik bên dưới.',
        busy: 'Camera đang được dùng bởi ứng dụng hoặc tab khác. Hãy đóng ứng dụng đó và bấm Thử lại, hoặc tải ảnh lên bên dưới.',
        iframeGeneric:
          'Khung xem trước không thể kết nối tới camera của bạn. Hãy mở liên kết ở tab trình duyệt mới, hoặc tải ảnh từng mặt bên dưới.',
        generic: 'Không thể bật camera. Bấm Thử lại hoặc tải lên / thả ảnh từng mặt.',
      },
    },
    pwa: {
      installAppAria: "Cài đặt ứng dụng Ayee'sCube",
      installShort: 'Cài đặt',
      installIOSAria: 'Cài đặt trên iPhone hoặc iPad',
      installIOSTitle: 'Cài đặt trên iOS',
      iosGuideTitle: 'Cài đặt trên iPhone / iPad',
      closeGuideAria: 'Đóng hướng dẫn',
      iosStep1Before: '1. Chạm vào nút ',
      iosStep1Bold: 'Chia sẻ (Share)',
      iosStep1After: ' trên thanh công cụ Safari.',
      iosStep2Before: '2. Cuộn xuống và chọn ',
      iosStep2Bold: 'Thêm vào MH chính',
      iosStep2After: '.',
      iosStep3Before: '3. Chọn ',
      iosStep3Bold: 'Thêm',
      iosStep3After: " để mở Ayee'sCube toàn màn hình như một ứng dụng thực thụ.",
      gotIt: 'Đã hiểu',
    },
    androidUpdate: {
      title: 'Có bản cập nhật mới',
      subtitle: "Tải file Ayee'sCube APK mới nhất từ GitHub Releases để nhận các tính năng mới.",
      download: 'Tải APK',
      later: 'Để sau',
    },
    splash: {
      didYouKnow: 'Bạn có biết?',
      nextFact: 'Sự thật khác',
      readyCta: "Sẵn sàng cùng Ayee'sCube?",
    },
    triviaPage: {
      title: "Ayee'sCube Trivia",
      subtitle: '100 sự thật thú vị về lịch sử, toán học, cấu tạo, thi đấu và các mẫu hình Rubik.',
      allCategories: 'Tất cả',
      searchPlaceholder: 'Tìm kiếm sự thật…',
      randomFact: 'Ngẫu nhiên',
      showingRange: (start, end, total) => `Hiển thị ${start}–${end} / ${total}`,
      noResults: 'Không tìm thấy sự thật phù hợp với từ khóa.',
      clearFilters: 'Xóa bộ lọc',
      prevPage: 'Trước',
      nextPage: 'Sau',
      pageLabel: (page, totalPages) => `Trang ${page} / ${totalPages}`,
    },
    offline: 'Chế độ ngoại tuyến — trình giải hoạt động trên máy',
    webglLost: 'Kết nối đồ họa WebGL bị gián đoạn — đang khôi phục chế độ 3D…',
    solver: {
      unableEstimate: 'Không thể ước tính các ô còn thiếu.',
      fixHighlighted: 'Hãy sửa các ô được đánh dấu trước khi giải.',
      alreadySolved: 'Khối Rubik này đã được giải sẵn.',
      partialFaceSolved:
        'Mặt vừa quét đã hoàn chỉnh (cùng màu với tâm). Hãy quét thêm mặt khác hoặc trộn khối để tạo lời giải.',
      unableSolveState: 'Không thể giải trạng thái khối Rubik này.',
      finishNineStickers: (face) => `Hãy hoàn thành đủ 9 ô trên mặt ${face} trước.`,
      unableGenerateFace: 'Không thể tạo lời giải từ mặt này.',
      singleFaceAlreadySolved:
        'Mặt này đã hoàn chỉnh (9/9 khớp màu). Hãy quét một mặt bị trộn để tạo các bước giải.',
      unableSolveFace: 'Không thể giải mặt này.',
    },
  },
};
