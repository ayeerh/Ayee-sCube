import React, { useState } from 'react';
import triviaHistoryImg from '../assets/images/trivia_history_prototype_1798549792912.jpg';
import triviaNumbersImg from '../assets/images/trivia_numbers_cosmos_1798549792810.jpg';
import triviaMathImg from '../assets/images/trivia_math_geometry_1798549793472.jpg';
import triviaAnatomyImg from '../assets/images/trivia_anatomy_exploded_1798549793865.jpg';
import triviaSpeedImg from '../assets/images/trivia_speedcubing_hands_1798549792502.jpg';
import triviaCollectionImg from '../assets/images/trivia_cube_collection_1798549794407.jpg';

const CATEGORY_PHOTOS: Record<number, string> = {
  1: triviaHistoryImg,
  2: triviaNumbersImg,
  3: triviaMathImg,
  4: triviaAnatomyImg,
  5: triviaSpeedImg,
  6: triviaCollectionImg,
};

const CUBE_PALETTE = ['#F5F7FA', '#F2C94C', '#27AE60', '#2F80ED', '#EB5757', '#F2994A'];

/**
 * Renders a small isometric 3x3 Rubik's cube with deterministic sticker colors.
 */
const IsoCubeSvg: React.FC<{
  cx: number;
  cy: number;
  size: number;
  top: string[];
  left: string[];
  right: string[];
  stroke?: string;
}> = ({ cx, cy, size, top, left, right, stroke = '#0b0e14' }) => {
  const cos30 = 0.866;
  const sin30 = 0.5;
  const u = (x: number, y: number, z: number) => {
    const px = cx + (x - y) * cos30 * size;
    const py = cy + (x + y) * sin30 * size - z * size;
    return `${px.toFixed(1)},${py.toFixed(1)}`;
  };
  const cell = 1 / 3;
  const gap = 0.032;
  const poly = (pts: string[]) => pts.join(' ');

  return (
    <g>
      {/* Top face (z = 1) */}
      {top.map((fill, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const x0 = c * cell + gap;
        const x1 = (c + 1) * cell - gap;
        const y0 = r * cell + gap;
        const y1 = (r + 1) * cell - gap;
        return (
          <polygon
            key={`t-${idx}`}
            points={poly([u(x0, y0, 1), u(x1, y0, 1), u(x1, y1, 1), u(x0, y1, 1)])}
            fill={fill}
            stroke={stroke}
            strokeWidth={0.65}
            strokeLinejoin="round"
          />
        );
      })}
      {/* Left face (y = 1) */}
      {left.map((fill, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const x0 = c * cell + gap;
        const x1 = (c + 1) * cell - gap;
        const z1 = 1 - (r * cell + gap);
        const z0 = 1 - ((r + 1) * cell - gap);
        return (
          <polygon
            key={`l-${idx}`}
            points={poly([u(x0, 1, z1), u(x1, 1, z1), u(x1, 1, z0), u(x0, 1, z0)])}
            fill={fill}
            stroke={stroke}
            strokeWidth={0.65}
            strokeLinejoin="round"
          />
        );
      })}
      {/* Right face (x = 1) */}
      {right.map((fill, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const y0 = 1 - (c * cell + gap);
        const y1 = 1 - ((c + 1) * cell - gap);
        const z1 = 1 - (r * cell + gap);
        const z0 = 1 - ((r + 1) * cell - gap);
        return (
          <polygon
            key={`r-${idx}`}
            points={poly([u(1, y0, z1), u(1, y1, z1), u(1, y1, z0), u(1, y0, z0)])}
            fill={fill}
            stroke={stroke}
            strokeWidth={0.65}
            strokeLinejoin="round"
          />
        );
      })}
    </g>
  );
};

const PatternsArtwork: React.FC<{ className?: string }> = ({ className }) => {
  const checker = (a: string, b: string) =>
    Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? a : b));
  const dot = (edge: string, center: string) =>
    Array.from({ length: 9 }, (_, i) => (i === 4 ? center : edge));
  const superflip = (base: string, alt1: string, alt2: string) => [
    base, alt1, base,
    alt2, base, alt2,
    base, alt1, base,
  ];
  return (
    <svg
      viewBox="0 0 640 360"
      className={className}
      role="img"
      aria-label="Checkerboard, Center Dot, and Superflip Rubik's cube patterns"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="triv-pat-bg" cx="50%" cy="48%" r="72%">
          <stop offset="0%" stopColor="#17202e" />
          <stop offset="100%" stopColor="#090c12" />
        </radialGradient>
        <linearGradient id="triv-pat-glow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#triv-pat-bg)" />
      <rect width="640" height="360" fill="url(#triv-pat-glow)" />
      <g opacity="0.18" stroke="#64748b" strokeWidth="1">
        <line x1="0" y1="268" x2="640" y2="268" />
        <line x1="160" y1="0" x2="160" y2="360" strokeDasharray="4 8" />
        <line x1="480" y1="0" x2="480" y2="360" strokeDasharray="4 8" />
      </g>
      <IsoCubeSvg
        cx={145}
        cy={190}
        size={68}
        top={checker('#F5F7FA', '#F2C94C')}
        left={checker('#27AE60', '#2F80ED')}
        right={checker('#EB5757', '#F2994A')}
      />
      <IsoCubeSvg
        cx={320}
        cy={170}
        size={82}
        top={dot('#2F80ED', '#F2C94C')}
        left={dot('#EB5757', '#F5F7FA')}
        right={dot('#27AE60', '#F2994A')}
      />
      <IsoCubeSvg
        cx={495}
        cy={190}
        size={68}
        top={superflip('#F5F7FA', '#EB5757', '#27AE60')}
        left={superflip('#27AE60', '#F2C94C', '#2F80ED')}
        right={superflip('#EB5757', '#F5F7FA', '#F2994A')}
      />
      <g fontFamily="ui-monospace, SFMono-Regular, monospace" fontSize="11" fill="#94a3b8" textAnchor="middle" letterSpacing="2">
        <text x="145" y="302">CHECKER</text>
        <text x="320" y="302" fill="#e2e8f0">SUPERFLIP</text>
        <text x="495" y="302">DOT</text>
      </g>
    </svg>
  );
};

const BrainArtwork: React.FC<{ className?: string }> = ({ className }) => {
  const nodes = [
    { x: 130, y: 120, r: 6, c: '#10b981' },
    { x: 225, y: 80, r: 5, c: '#38bdf8' },
    { x: 320, y: 180, r: 10, c: '#10b981' },
    { x: 215, y: 245, r: 6, c: '#f59e0b' },
    { x: 430, y: 95, r: 6, c: '#ef4444' },
    { x: 420, y: 265, r: 5, c: '#38bdf8' },
    { x: 515, y: 165, r: 7, c: '#10b981' },
  ];
  const edges = [
    [0, 1], [0, 2], [1, 2], [0, 3], [2, 3],
    [1, 4], [2, 4], [2, 5], [3, 5], [4, 6], [5, 6], [2, 6],
  ];
  return (
    <svg
      viewBox="0 0 640 360"
      className={className}
      role="img"
      aria-label="Spatial memory graph connecting isometric cube mental models"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="triv-brain-bg" cx="50%" cy="50%" r="72%">
          <stop offset="0%" stopColor="#14232c" />
          <stop offset="100%" stopColor="#090c12" />
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#triv-brain-bg)" />
      <g fill="none" stroke="#10b981" strokeOpacity="0.16" strokeWidth="1.2">
        <circle cx="320" cy="180" r="95" strokeDasharray="5 7" />
        <circle cx="320" cy="180" r="148" stroke="#94a3b8" strokeOpacity="0.14" />
        <ellipse cx="320" cy="180" rx="215" ry="72" stroke="#38bdf8" strokeOpacity="0.16" transform="rotate(-14 320 180)" />
      </g>
      <g stroke="#cbd5e1" strokeOpacity="0.28" strokeWidth="1.5">
        {edges.map(([a, b], i) => (
          <line key={i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} />
        ))}
      </g>
      <IsoCubeSvg
        cx={145}
        cy={190}
        size={40}
        top={Array(9).fill('#10b981').map((c, i) => (i % 2 ? '#1e293b' : c))}
        left={Array(9).fill('#0f172a').map((c, i) => (i === 4 ? '#38bdf8' : c))}
        right={Array(9).fill('#1e293b').map((c, i) => (i % 3 === 1 ? '#10b981' : c))}
        stroke="#0b0e14"
      />
      <IsoCubeSvg
        cx={320}
        cy={175}
        size={56}
        top={Array(9).fill('#F5F7FA').map((c, i) => (i === 4 ? '#10b981' : c))}
        left={Array(9).fill('#2F80ED').map((c, i) => (i === 0 || i === 8 ? '#F2C94C' : c))}
        right={Array(9).fill('#EB5757').map((c, i) => (i === 2 || i === 6 ? '#27AE60' : c))}
        stroke="#0b0e14"
      />
      <IsoCubeSvg
        cx={495}
        cy={190}
        size={40}
        top={Array(9).fill('#F2C94C')}
        left={Array(9).fill('#27AE60')}
        right={Array(9).fill('#2F80ED')}
        stroke="#0b0e14"
      />
      {nodes.map((n, i) => (
        <g key={i}>
          <circle cx={n.x} cy={n.y} r={n.r + 5} fill={n.c} fillOpacity="0.16" />
          <circle cx={n.x} cy={n.y} r={n.r * 0.72} fill={n.c} />
        </g>
      ))}
    </svg>
  );
};

const FunNetArtwork: React.FC<{ className?: string }> = ({ className }) => {
  const faces = [
    { gx: 1, gy: 0, fill: '#F5F7FA', label: 'U' },
    { gx: 0, gy: 1, fill: '#F2994A', label: 'L' },
    { gx: 1, gy: 1, fill: '#27AE60', label: 'F' },
    { gx: 2, gy: 1, fill: '#EB5757', label: 'R' },
    { gx: 3, gy: 1, fill: '#2F80ED', label: 'B' },
    { gx: 1, gy: 2, fill: '#F2C94C', label: 'D' },
  ];
  const cell = 64;
  const startX = 76;
  const startY = 82;
  return (
    <svg
      viewBox="0 0 640 360"
      className={className}
      role="img"
      aria-label="Unfolded 2D cube net folding into an isometric 3D cube"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="triv-fun-bg" cx="55%" cy="50%" r="75%">
          <stop offset="0%" stopColor="#1e1c24" />
          <stop offset="100%" stopColor="#090b10" />
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#triv-fun-bg)" />
      {/* Subtle Blueprint Grid */}
      <g stroke="#94a3b8" strokeOpacity="0.08" strokeWidth="1">
        {[90, 180, 270].map((y) => <line key={`h-${y}`} x1="0" y1={y} x2="640" y2={y} />)}
        {[128, 256, 384, 512].map((x) => <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="360" />)}
      </g>
      {/* 2D unfolded net */}
      {faces.map((f) => {
        const x = startX + f.gx * cell;
        const y = startY + f.gy * cell;
        return (
          <g key={f.label}>
            <rect
              x={x + 2}
              y={y + 2}
              width={cell - 4}
              height={cell - 4}
              rx="6"
              fill={f.fill}
              stroke="#090b10"
              strokeWidth="2"
            />
            {[1, 2].map((n) => (
              <React.Fragment key={n}>
                <line x1={x + (n * cell) / 3} y1={y + 4} x2={x + (n * cell) / 3} y2={y + cell - 4} stroke="#090b10" strokeOpacity="0.45" strokeWidth="1.2" />
                <line x1={x + 4} y1={y + (n * cell) / 3} x2={x + cell - 4} y2={y + (n * cell) / 3} stroke="#090b10" strokeOpacity="0.45" strokeWidth="1.2" />
              </React.Fragment>
            ))}
          </g>
        );
      })}
      {/* Dashed fold arrow */}
      <path
        d="M 342 178 C 380 142, 412 142, 442 162"
        fill="none"
        stroke="#e2e8f0"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeDasharray="6 6"
      />
      <polygon points="448,166 436,166 441,155" fill="#e2e8f0" fillOpacity="0.7" />
      {/* 3D folded result */}
      <IsoCubeSvg
        cx={500}
        cy={196}
        size={82}
        top={Array(9).fill('#F5F7FA')}
        left={Array(9).fill('#27AE60')}
        right={Array(9).fill('#EB5757')}
      />
    </svg>
  );
};

const AdvancedGodsArtwork: React.FC<{ className?: string }> = ({ className }) => {
  const rings = [46, 82, 118, 152, 186];
  return (
    <svg
      viewBox="0 0 640 360"
      className={className}
      role="img"
      aria-label="God's Number 20 orbital distance diagram"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="triv-adv-bg" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#122726" />
          <stop offset="58%" stopColor="#0b1118" />
          <stop offset="100%" stopColor="#07090e" />
        </radialGradient>
        <linearGradient id="triv-adv-ring" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="50%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#triv-adv-bg)" />
      {rings.map((r, i) => (
        <circle
          key={r}
          cx="320"
          cy="180"
          r={r}
          fill="none"
          stroke={i === 3 ? 'url(#triv-adv-ring)' : '#94a3b8'}
          strokeOpacity={i === 3 ? 0.8 : 0.18 + i * 0.03}
          strokeWidth={i === 3 ? 2 : 1}
          strokeDasharray={i % 2 === 1 ? '4 6' : undefined}
        />
      ))}
      <g stroke="#10b981" strokeOpacity="0.22" strokeWidth="1">
        <ellipse cx="320" cy="180" rx="220" ry="62" fill="none" transform="rotate(-18 320 180)" />
        <ellipse cx="320" cy="180" rx="220" ry="62" fill="none" transform="rotate(18 320 180)" stroke="#ef4444" strokeOpacity="0.22" />
      </g>
      <circle cx="320" cy="180" r="64" fill="#090d14" stroke="#10b981" strokeOpacity="0.55" strokeWidth="1.5" />
      <text
        x="320"
        y="194"
        textAnchor="middle"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
        fontSize="58"
        fontWeight="700"
        fill="#f8fafc"
        letterSpacing="-2"
      >
        20
      </text>
      <text
        x="320"
        y="218"
        textAnchor="middle"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
        fontSize="9.5"
        fontWeight="600"
        fill="#10b981"
        letterSpacing="2.4"
      >
        MAX MOVES
      </text>
      {[
        { x: 168, y: 180, c: '#10b981' },
        { x: 472, y: 180, c: '#ef4444' },
        { x: 320, y: 28, c: '#f59e0b' },
        { x: 320, y: 332, c: '#38bdf8' },
      ].map((dot, i) => (
        <circle key={i} cx={dot.x} cy={dot.y} r="4.5" fill={dot.c} />
      ))}
    </svg>
  );
};

interface TriviaVisualProps {
  categoryId: number;
  alt: string;
  className?: string;
  variant?: 'hero' | 'card' | 'thumb';
}

export const TriviaVisual: React.FC<TriviaVisualProps> = ({
  categoryId,
  alt,
  className = '',
  variant = 'card',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const photo = CATEGORY_PHOTOS[categoryId];

  const renderSvgFallback = () => {
    switch (categoryId) {
      case 7:
        return <PatternsArtwork className={`w-full h-full object-cover ${className}`} />;
      case 8:
        return <BrainArtwork className={`w-full h-full object-cover ${className}`} />;
      case 9:
        return <FunNetArtwork className={`w-full h-full object-cover ${className}`} />;
      case 10:
      default:
        return <AdvancedGodsArtwork className={`w-full h-full object-cover ${className}`} />;
    }
  };

  if (photo && !imgFailed) {
    return (
      <div className={`relative w-full h-full overflow-hidden bg-[#0c1018] ${className}`}>
        <img
          src={photo}
          alt={alt}
          loading={variant === 'hero' ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        {variant === 'card' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
          />
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#0c1018] ${className}`}>
      {renderSvgFallback()}
      {variant === 'card' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
        />
      )}
    </div>
  );
};

/**
 * Compact isometric Rubik's cube thumbnail with deterministic color pattern seeded per fact.
 */
export const TriviaMiniCube: React.FC<{
  seed: number;
  className?: string;
}> = ({ seed, className = '' }) => {
  const pick = (offset: number) => CUBE_PALETTE[(seed * 7 + offset * 13) % CUBE_PALETTE.length];
  const mode = seed % 4;

  const makeFace = (primary: string, secondary: string, tertiary: string) => {
    if (mode === 0) {
      // Checkerboard
      return Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? primary : secondary));
    }
    if (mode === 1) {
      // Center dot
      return Array.from({ length: 9 }, (_, i) => (i === 4 ? secondary : primary));
    }
    if (mode === 2) {
      // Cross
      return Array.from({ length: 9 }, (_, i) =>
        i === 1 || i === 3 || i === 4 || i === 5 || i === 7 ? secondary : primary,
      );
    }
    // Asymmetric scramble
    return [primary, secondary, tertiary, secondary, primary, tertiary, tertiary, primary, secondary];
  };

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#141925] to-[#0a0d14] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 80" className="w-[82%] h-[82%]">
        <IsoCubeSvg
          cx={40}
          cy={41}
          size={26}
          top={makeFace(pick(0), pick(1), pick(2))}
          left={makeFace(pick(3), pick(0), pick(4))}
          right={makeFace(pick(5), pick(2), pick(1))}
          stroke="#0b0e14"
        />
      </svg>
    </div>
  );
};
