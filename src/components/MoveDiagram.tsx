import React from 'react';
import { parseMove } from '../cube/cubeMath';

interface MoveDiagramProps {
  notation: string;
  size?: number;
}

/** Crisp inline SVG face-turn icon showing which face and direction to rotate. */
export const MoveDiagram: React.FC<MoveDiagramProps> = ({ notation, size = 44 }) => {
  const parsed = parseMove(notation);
  if (!parsed) return null;

  const { face, turns } = parsed;

  // Determine which row/col strip is highlighted on a front-facing schematic 3x3 cube
  let highlightRect: { x: number; y: number; w: number; h: number } | null = null;
  let arrowPath = '';
  let arrowHead = '';

  if (face === 'R') {
    highlightRect = { x: 26, y: 6, w: 10, h: 32 };
    if (turns === 1) {
      arrowPath = 'M 31 32 L 31 12';
      arrowHead = 'M 27 16 L 31 11 L 35 16';
    } else if (turns === -1) {
      arrowPath = 'M 31 12 L 31 32';
      arrowHead = 'M 27 28 L 31 33 L 35 28';
    } else {
      arrowPath = 'M 31 34 L 31 10';
      arrowHead = 'M 27 14 L 31 9 L 35 14 M 27 30 L 31 35 L 35 30';
    }
  } else if (face === 'L') {
    highlightRect = { x: 8, y: 6, w: 10, h: 32 };
    if (turns === 1) {
      arrowPath = 'M 13 12 L 13 32';
      arrowHead = 'M 9 28 L 13 33 L 17 28';
    } else if (turns === -1) {
      arrowPath = 'M 13 32 L 13 12';
      arrowHead = 'M 9 16 L 13 11 L 17 16';
    } else {
      arrowPath = 'M 13 10 L 13 34';
      arrowHead = 'M 9 14 L 13 9 L 17 14 M 9 30 L 13 35 L 17 30';
    }
  } else if (face === 'U') {
    highlightRect = { x: 8, y: 6, w: 28, h: 10 };
    if (turns === 1) {
      arrowPath = 'M 32 11 L 12 11';
      arrowHead = 'M 16 7 L 11 11 L 16 15';
    } else if (turns === -1) {
      arrowPath = 'M 12 11 L 32 11';
      arrowHead = 'M 28 7 L 33 11 L 28 15';
    } else {
      arrowPath = 'M 10 11 L 34 11';
      arrowHead = 'M 14 7 L 9 11 L 14 15 M 30 7 L 35 11 L 30 15';
    }
  } else if (face === 'D') {
    highlightRect = { x: 8, y: 28, w: 28, h: 10 };
    if (turns === 1) {
      arrowPath = 'M 12 33 L 32 33';
      arrowHead = 'M 28 29 L 33 33 L 28 37';
    } else if (turns === -1) {
      arrowPath = 'M 32 33 L 12 33';
      arrowHead = 'M 16 29 L 11 33 L 16 37';
    } else {
      arrowPath = 'M 10 33 L 34 33';
      arrowHead = 'M 14 29 L 9 33 L 14 37 M 30 29 L 35 33 L 30 37';
    }
  } else if (face === 'F') {
    highlightRect = { x: 8, y: 6, w: 28, h: 32 };
    if (turns === 1) {
      arrowPath = 'M 15 16 A 9 9 0 0 1 30 22';
      arrowHead = 'M 26 20 L 30 23 L 32 18';
    } else if (turns === -1) {
      arrowPath = 'M 29 16 A 9 9 0 0 0 14 22';
      arrowHead = 'M 12 18 L 14 23 L 18 20';
    } else {
      arrowPath = 'M 14 18 A 9 9 0 1 1 28 27';
      arrowHead = 'M 24 27 L 29 28 L 28 23';
    }
  } else {
    // B (Back face): dashed border indicator
    highlightRect = { x: 8, y: 6, w: 28, h: 32 };
    if (turns === 1) {
      arrowPath = 'M 29 16 A 9 9 0 0 0 14 22';
      arrowHead = 'M 12 18 L 14 23 L 18 20';
    } else if (turns === -1) {
      arrowPath = 'M 15 16 A 9 9 0 0 1 30 22';
      arrowHead = 'M 26 20 L 30 23 L 32 18';
    } else {
      arrowPath = 'M 14 18 A 9 9 0 1 1 28 27';
      arrowHead = 'M 24 27 L 29 28 L 28 23';
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Base 3x3 face frame */}
      <rect
        x="8"
        y="6"
        width="28"
        height="32"
        rx="4"
        fill="var(--studio-surface-subtle)"
        stroke={face === 'B' ? 'var(--studio-ink-muted)' : 'var(--studio-border)'}
        strokeWidth="1.25"
        strokeDasharray={face === 'B' ? '3 2' : undefined}
      />
      {/* Highlighted slice */}
      {highlightRect && (
        <rect
          x={highlightRect.x}
          y={highlightRect.y}
          width={highlightRect.w}
          height={highlightRect.h}
          rx="3"
          fill={face === 'B' ? 'rgba(148,163,184,0.2)' : 'rgba(37,99,235,0.22)'}
          stroke={face === 'B' ? 'var(--studio-ink-muted)' : '#3B82F6'}
          strokeWidth="1.2"
          strokeDasharray={face === 'B' ? '3 2' : undefined}
        />
      )}
      {/* 3x3 subtle grid lines */}
      <path d="M 17.3 6 L 17.3 38 M 26.7 6 L 26.7 38 M 8 16.7 L 36 16.7 M 8 27.3 L 36 27.3" stroke="rgba(148,163,184,0.28)" strokeWidth="0.9" />
      {/* Rotation arrow */}
      <path
        d={arrowPath}
        stroke="#3B82F6"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={arrowHead}
        stroke="#3B82F6"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
