import React, { useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  type CubeSkinState,
  DEFAULT_SKIN_STATE,
  type FacePhotoMode,
  hasAnySkin,
  resizeImageFileToDataUrl,
  type SkinFrameStyle,
} from '../cube/skinTexture';
import { COLOR_ORDER, COLORS, type FaceKey } from '../cube/types';
import { useI18n } from '../i18n/LanguageContext';

interface SkinPanelProps {
  skin: CubeSkinState;
  onChangeSkin: (next: CubeSkinState) => void;
  onClose: () => void;
  onFocusFront: () => void;
  onFocusBack: () => void;
  onFocusFace: (face: FaceKey) => void;
  isSolved: boolean;
  onResetSolved: () => void;
}

export const SkinPanel: React.FC<SkinPanelProps> = ({
  skin,
  onChangeSkin,
  onClose,
  onFocusFront,
  onFocusBack,
  onFocusFace,
  isSolved,
  onResetSolved,
}) => {
  const { t } = useI18n();
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);
  const faceInputRefs = useRef<Partial<Record<FaceKey, HTMLInputElement | null>>>({});

  const anyActive = hasAnySkin(skin);

  const handleGroupUpload = async (
    slot: 'frontGroup' | 'backGroup',
    file: File | undefined,
  ) => {
    if (!file) return;
    setError(null);
    setBusySlot(slot);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 768);
      onChangeSkin({
        ...skin,
        [slot]: dataUrl,
      });
      if (slot === 'frontGroup') onFocusFront();
      else onFocusBack();
    } catch {
      setError(t.skins.loadError);
    } finally {
      setBusySlot(null);
    }
  };

  const handleFaceUpload = async (face: FaceKey, file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusySlot(face);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 512);
      onChangeSkin({
        ...skin,
        faces: {
          ...(skin.faces ?? {}),
          [face]: dataUrl,
        },
      });
      onFocusFace(face);
    } catch {
      setError(t.skins.loadError);
    } finally {
      setBusySlot(null);
    }
  };

  const clearFace = (face: FaceKey) => {
    if (!skin.faces) return;
    const nextFaces = { ...skin.faces };
    delete nextFaces[face];
    onChangeSkin({
      ...skin,
      faces: Object.keys(nextFaces).length > 0 ? nextFaces : undefined,
    });
  };

  const setFrameStyle = (frameStyle: SkinFrameStyle) => {
    if (skin.frameStyle === frameStyle) return;
    onChangeSkin({ ...skin, frameStyle });
  };

  const setFaceMode = (faceMode: FacePhotoMode) => {
    if ((skin.faceMode ?? 'fill') === faceMode) return;
    onChangeSkin({ ...skin, faceMode });
  };

  return (
    <div
      role="dialog"
      aria-label={t.skins.dialogAria}
      className="w-full mb-2 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] shadow-[0_12px_32px_rgba(0,0,0,0.3)] p-3.5 sm:p-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--studio-border)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-xs sm:text-sm font-semibold text-[var(--studio-ink)]">
              {t.skins.title}
            </h3>
            {!isSolved && (
              <button
                type="button"
                onClick={onResetSolved}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] cursor-pointer"
                title={t.skins.alignSolvedTitle}
              >
                <RotateCcw className="w-2.5 h-2.5" />
                {t.skins.alignSolved}
              </button>
            )}
          </div>
          <p className="text-[11px] text-[var(--studio-ink-muted)] mt-0.5">
            {t.skins.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.skins.closeAria}
          className="p-1 rounded-lg text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main 2 Group Upload Slots: Recenter (U/F/R) & Back (D/B/L) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
        {/* Recenter / Front 3 Faces */}
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => (skin.frontGroup ? onFocusFront() : frontInputRef.current?.click())}
              className="w-11 h-11 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer hover:border-blue-500/50"
              title={skin.frontGroup ? t.skins.viewRecenterTitle : t.skins.uploadRecenterTitle}
            >
              {skin.frontGroup ? (
                <img src={skin.frontGroup} alt={t.skins.recenterAlt} className="w-full h-full object-cover" />
              ) : (
                <ImagePlus className="w-4 h-4 text-[var(--studio-ink-muted)]" />
              )}
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--studio-ink)] truncate">
                {t.skins.recenterPhoto}
              </p>
              <div className="flex items-center gap-1 mt-0.5 text-[10px] font-medium text-[var(--studio-ink-muted)]">
                <span
                  className="w-2 h-2 rounded-[2px] border"
                  style={{ backgroundColor: COLORS.W.hex, borderColor: COLORS.W.borderHex }}
                  title={t.skins.topWhiteHint}
                />
                <span
                  className="w-2 h-2 rounded-[2px] border"
                  style={{ backgroundColor: COLORS.G.hex, borderColor: COLORS.G.borderHex }}
                  title={t.skins.frontGreenHint}
                />
                <span
                  className="w-2 h-2 rounded-[2px] border"
                  style={{ backgroundColor: COLORS.R.hex, borderColor: COLORS.R.borderHex }}
                  title={t.skins.rightRedHint}
                />
                <span className="ml-0.5 truncate">{t.skins.recenterColors}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <input
              ref={frontInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleGroupUpload('frontGroup', e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => frontInputRef.current?.click()}
              disabled={busySlot === 'frontGroup'}
              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--studio-ink)] hover:border-blue-500/50 cursor-pointer whitespace-nowrap"
            >
              {busySlot === 'frontGroup' ? '…' : skin.frontGroup ? t.skins.replace : t.skins.upload}
            </button>
            {skin.frontGroup && (
              <button
                type="button"
                onClick={() => onChangeSkin({ ...skin, frontGroup: undefined })}
                aria-label={t.skins.removeRecenterAria}
                className="p-1.5 rounded-lg text-[var(--studio-ink-muted)] hover:text-red-500 hover:bg-[var(--studio-surface)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Back 3 Faces */}
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => (skin.backGroup ? onFocusBack() : backInputRef.current?.click())}
              className="w-11 h-11 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer hover:border-blue-500/50"
              title={skin.backGroup ? t.skins.viewBackTitle : t.skins.uploadBackTitle}
            >
              {skin.backGroup ? (
                <img src={skin.backGroup} alt={t.skins.backAlt} className="w-full h-full object-cover" />
              ) : (
                <ImagePlus className="w-4 h-4 text-[var(--studio-ink-muted)]" />
              )}
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--studio-ink)] truncate">
                {t.skins.backPhoto}
              </p>
              <div className="flex items-center gap-1 mt-0.5 text-[10px] font-medium text-[var(--studio-ink-muted)]">
                <span
                  className="w-2 h-2 rounded-[2px] border"
                  style={{ backgroundColor: COLORS.Y.hex, borderColor: COLORS.Y.borderHex }}
                  title={t.skins.bottomYellowHint}
                />
                <span
                  className="w-2 h-2 rounded-[2px] border"
                  style={{ backgroundColor: COLORS.B.hex, borderColor: COLORS.B.borderHex }}
                  title={t.skins.backBlueHint}
                />
                <span
                  className="w-2 h-2 rounded-[2px] border"
                  style={{ backgroundColor: COLORS.O.hex, borderColor: COLORS.O.borderHex }}
                  title={t.skins.leftOrangeHint}
                />
                <span className="ml-0.5 truncate">{t.skins.backColors}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <input
              ref={backInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleGroupUpload('backGroup', e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => backInputRef.current?.click()}
              disabled={busySlot === 'backGroup'}
              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--studio-ink)] hover:border-blue-500/50 cursor-pointer whitespace-nowrap"
            >
              {busySlot === 'backGroup' ? '…' : skin.backGroup ? t.skins.replace : t.skins.upload}
            </button>
            {skin.backGroup && (
              <button
                type="button"
                onClick={() => onChangeSkin({ ...skin, backGroup: undefined })}
                aria-label={t.skins.removeBackAria}
                className="p-1.5 rounded-lg text-[var(--studio-ink-muted)] hover:text-red-500 hover:bg-[var(--studio-surface)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Per-Color Photo Row + Tile / Fill Face + Frame Style */}
      <div className="flex flex-col gap-2.5 pt-3 mt-2.5 border-t border-[var(--studio-border)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-[11px] font-medium text-[var(--studio-ink-muted)] mr-0.5 shrink-0">
              {t.skins.perColor}
            </span>
            {COLOR_ORDER.map((colorKey) => {
              const color = COLORS[colorKey];
              const colorName = t.colors[colorKey];
              const face = color.defaultFace;
              const faceName = t.faces[face].name;
              const faceUrl = skin.faces?.[face];
              return (
                <div key={colorKey} className="relative shrink-0">
                  <input
                    ref={(el) => {
                      faceInputRefs.current[face] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleFaceUpload(face, e.target.files?.[0]);
                      e.currentTarget.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => faceInputRefs.current[face]?.click()}
                    disabled={busySlot === face}
                    title={t.skins.uploadColorTitle(colorName, faceName)}
                    className={`relative h-8 w-8 rounded-lg border overflow-hidden flex items-center justify-center cursor-pointer transition-colors ${
                      faceUrl
                        ? 'border-blue-500 ring-1 ring-blue-500/40'
                        : 'hover:opacity-90'
                    }`}
                    style={
                      !faceUrl
                        ? {
                            backgroundColor: color.hex,
                            borderColor: color.borderHex,
                            color: color.textHex,
                          }
                        : undefined
                    }
                  >
                    {faceUrl ? (
                      <>
                        <img src={faceUrl} alt={t.skins.colorAlt(colorName)} className="w-full h-full object-cover" />
                        <span
                          className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-[2px] border"
                          style={{ backgroundColor: color.hex, borderColor: color.borderHex }}
                        />
                      </>
                    ) : (
                      <span className="font-mono text-[11px] font-bold">
                        {color.shortLabel}
                      </span>
                    )}
                  </button>
                  {faceUrl && (
                    <button
                      type="button"
                      onClick={() => clearFace(face)}
                      aria-label={t.skins.removeColorAria(colorName)}
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--studio-surface)] border border-[var(--studio-border)] flex items-center justify-center text-[var(--studio-ink-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Tile vs Fill Face Toggle */}
            <div
              className="inline-flex rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-0.5"
              role="group"
              aria-label={t.skins.layoutAria}
            >
              <button
                type="button"
                onClick={() => setFaceMode('fill')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  (skin.faceMode ?? 'fill') === 'fill'
                    ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm'
                    : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
                title={t.skins.fillFaceTitle}
              >
                {t.skins.fillFace}
              </button>
              <button
                type="button"
                onClick={() => setFaceMode('tile')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  skin.faceMode === 'tile'
                    ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm'
                    : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
                title={t.skins.tileTitle}
              >
                {t.skins.tile}
              </button>
            </div>

            {/* Frame Style Toggle */}
            <div className="inline-flex rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-0.5">
              <button
                type="button"
                onClick={() => setFrameStyle('rim')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  skin.frameStyle === 'rim'
                    ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm'
                    : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
                title={t.skins.colorRimTitle}
              >
                {t.skins.colorRim}
              </button>
              <button
                type="button"
                onClick={() => setFrameStyle('photo')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  skin.frameStyle === 'photo'
                    ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm'
                    : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
                title={t.skins.fullPhotoTitle}
              >
                {t.skins.fullPhoto}
              </button>
            </div>

            {anyActive && (
              <button
                type="button"
                onClick={() =>
                  onChangeSkin({
                    ...DEFAULT_SKIN_STATE,
                    frameStyle: skin.frameStyle,
                    faceMode: skin.faceMode ?? 'fill',
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1.5 text-[11px] font-medium text-[var(--studio-ink-muted)] hover:text-red-500 cursor-pointer whitespace-nowrap"
                title={t.skins.clearTitle}
              >
                <Trash2 className="w-3 h-3" />
                {t.skins.clear}
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">
          {error}
        </p>
      )}
    </div>
  );
};
