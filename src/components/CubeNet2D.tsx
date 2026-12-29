import React from 'react';
import { PaintBucket, RotateCw } from 'lucide-react';
import {
  COLORS,
  type CubeColor,
  type CubeFacelets,
  FACE_OFFSET,
  type FaceKey,
} from '../cube/types';
import { useI18n } from '../i18n/LanguageContext';

interface CubeNet2DProps {
  facelets: CubeFacelets;
  /** Currently selected brush color for click-to-paint editing. */
  selectedColor?: CubeColor;
  /** Enable clicking individual stickers to paint them. */
  editable?: boolean;
  onStickerClick?: (index: number) => void;
  /** Highlight a specific face (e.g. active scan target or current solve move face). */
  activeFace?: FaceKey | null;
  /** Optionally mark which faces have already been scanned. */
  scannedFaces?: Partial<Record<FaceKey, boolean>>;
  /** Callback when user clicks a face label to jump to scanning that face. */
  onFaceSelect?: (face: FaceKey) => void;
  /** Show subtle color letters inside stickers for color-blind accessibility. */
  showLetters?: boolean;
  /** Optional indices representing estimated (unscanned) stickers for partial solves. */
  estimatedIndices?: Set<number>;
  /** Optional indices to highlight (e.g. a suggested single-sticker fix). */
  highlightedIndices?: Set<number>;
  /** Optional callback to rotate a single face 90° clockwise manually. */
  onRotateFace?: (face: FaceKey) => void;
  /** Optional callback to fill all 9 stickers of a single face with the active brush color. */
  onFillFace?: (face: FaceKey) => void;
  /** Visual size preset. */
  compact?: boolean;
}

const NET_LAYOUT: { face: FaceKey; gridCol: number; gridRow: number }[] = [
  { face: 'U', gridCol: 2, gridRow: 1 },
  { face: 'L', gridCol: 1, gridRow: 2 },
  { face: 'F', gridCol: 2, gridRow: 2 },
  { face: 'R', gridCol: 3, gridRow: 2 },
  { face: 'B', gridCol: 4, gridRow: 2 },
  { face: 'D', gridCol: 2, gridRow: 3 },
];

export const CubeNet2D: React.FC<CubeNet2DProps> = ({
  facelets,
  editable = false,
  onStickerClick,
  activeFace = null,
  scannedFaces,
  onFaceSelect,
  showLetters = false,
  estimatedIndices,
  highlightedIndices,
  onRotateFace,
  onFillFace,
  compact = false,
}) => {
  const { t } = useI18n();
  const gap = compact ? 'gap-[3px]' : 'gap-1';
  const tileRadius = compact ? 'rounded-[4px]' : 'rounded-[6px]';
  const gridGap = compact ? 'gap-1.5' : 'gap-2.5';
  const pad = compact ? 'p-1' : 'p-1.5';

  return (
    <div
      className={`grid grid-cols-4 grid-rows-3 ${gridGap} select-none w-full ${
        compact ? 'max-w-[320px]' : 'max-w-[540px]'
      } mx-auto`}
      role="group"
      aria-label={t.netEditor.netAria}
    >
      {NET_LAYOUT.map(({ face, gridCol, gridRow }) => {
        const offset = FACE_OFFSET[face];
        const isActive = activeFace === face;
        const isScanned = scannedFaces ? Boolean(scannedFaces[face]) : false;
        const faceShort = t.faces[face].shortName;

        return (
          <div
            key={face}
            style={{ gridColumn: gridCol, gridRow }}
            className={`relative ${pad} rounded-lg transition-all duration-150 ${
              isActive
                ? 'bg-blue-50/90 dark:bg-blue-950/60 ring-2 ring-blue-600 dark:ring-blue-500'
                : isScanned
                ? 'bg-white dark:bg-white/10 ring-1 ring-gray-200 dark:ring-white/15'
                : 'bg-gray-200/60 dark:bg-white/5 ring-1 ring-gray-200/80 dark:ring-white/10'
            }`}
          >
            <div className={`grid grid-cols-3 ${gap}`}>
              {Array.from({ length: 9 }).map((_, localIdx) => {
                const index = offset + localIdx;
                const colorKey = facelets[index];
                const colorMeta = colorKey ? COLORS[colorKey] : null;
                const isCenter = localIdx === 4;
                const isEstimated = Boolean(estimatedIndices?.has(index));
                const isHighlighted = Boolean(highlightedIndices?.has(index));

                return (
                  <button
                    key={index}
                    type="button"
                    disabled={!editable && !onFaceSelect}
                    onClick={(e) => {
                      if (editable && onStickerClick) {
                        e.stopPropagation();
                        onStickerClick(index);
                      } else if (onFaceSelect) {
                        onFaceSelect(face);
                      }
                    }}
                    title={t.netEditor.stickerTitle(
                      faceShort,
                      localIdx + 1,
                      colorKey ? t.colors[colorKey] : null,
                      isEstimated,
                      isHighlighted,
                    )}
                    aria-label={t.netEditor.stickerAria(
                      faceShort,
                      localIdx + 1,
                      colorKey ? t.colors[colorKey] : null,
                      isEstimated,
                    )}
                    style={
                      colorMeta
                        ? {
                            backgroundColor: colorMeta.hex,
                            borderColor: isHighlighted ? '#1D4ED8' : colorMeta.borderHex,
                            color: colorMeta.textHex,
                          }
                        : undefined
                    }
                    className={`aspect-square w-full ${tileRadius} border flex items-center justify-center transition-transform duration-100 ${
                      colorMeta
                        ? isEstimated
                          ? 'opacity-70 border-dashed'
                          : isHighlighted
                          ? 'ring-2 ring-blue-600 ring-offset-1 border-2 z-10'
                          : ''
                        : 'bg-gray-100 dark:bg-white/10 border-dashed border-gray-300 dark:border-white/25 text-gray-400 dark:text-slate-400'
                    } ${
                      editable
                        ? 'cursor-pointer hover:scale-[1.06] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600'
                        : onFaceSelect
                        ? 'cursor-pointer'
                        : 'cursor-default'
                    }`}
                  >
                    {showLetters && colorMeta ? (
                      <span
                        className={`font-mono font-semibold leading-none ${
                          compact ? 'text-[9px]' : 'text-[11px]'
                        }`}
                      >
                        {colorMeta.shortLabel}
                      </span>
                    ) : isCenter && !colorMeta ? (
                      <span
                        className={`font-mono font-semibold leading-none ${
                          compact ? 'text-[9px]' : 'text-[11px]'
                        }`}
                      >
                        {face}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-1 flex items-center justify-center gap-1">
              {onFaceSelect ? (
                <button
                  type="button"
                  onClick={() => onFaceSelect(face)}
                  className={`font-mono leading-none transition-colors cursor-pointer ${
                    compact ? 'text-[10px]' : 'text-[11px]'
                  } ${
                    isActive
                      ? 'font-semibold text-blue-700 dark:text-blue-400'
                      : 'text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {face}
                  {scannedFaces ? (isScanned ? ' ·' : '') : ''}
                </button>
              ) : (
                <span
                  className={`font-mono leading-none ${
                    compact ? 'text-[10px]' : 'text-[11px]'
                  } ${isActive ? 'font-semibold text-blue-700 dark:text-blue-400' : 'text-gray-500 dark:text-slate-400'}`}
                >
                  {face}
                </span>
              )}
              {onRotateFace && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRotateFace(face);
                  }}
                  title={t.netEditor.rotateFaceTitle(faceShort, face)}
                  aria-label={t.netEditor.rotateFaceAria(faceShort)}
                  className="p-0.5 rounded text-gray-400 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/15 transition-colors cursor-pointer"
                >
                  <RotateCw className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
                </button>
              )}
              {onFillFace && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFillFace(face);
                  }}
                  title={t.netEditor.fillFaceTitle(faceShort, face)}
                  aria-label={t.netEditor.fillFaceAria(faceShort)}
                  className="p-0.5 rounded text-gray-400 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/15 transition-colors cursor-pointer"
                >
                  <PaintBucket className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
