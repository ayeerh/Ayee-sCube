export type StudioThemeId = 'obsidian' | 'midnight' | 'kinetic' | 'slate' | 'cloud';

export interface StudioThemeOption {
  id: StudioThemeId;
  label: string;
  isDark: boolean;
  canvasHex: string;
  surfaceHex: string;
  surfaceSubtleHex: string;
  borderHex: string;
  inkHex: string;
  inkMutedHex: string;
  swatchHex: string;
  swatchGradient?: string;
  hasKineticBackdrop?: boolean;
  sceneBg: number;
  fogColor: number;
  shadowColor: string;
  hemiGround: number;
}

export const STUDIO_THEMES: Record<StudioThemeId, StudioThemeOption> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    isDark: true,
    canvasHex: '#111318',
    surfaceHex: '#1A1D24',
    surfaceSubtleHex: '#222630',
    borderHex: '#2D323E',
    inkHex: '#F3F4F6',
    inkMutedHex: '#9CA3AF',
    swatchHex: '#111318',
    sceneBg: 0x111318,
    fogColor: 0x111318,
    shadowColor: 'rgba(0, 0, 0, 0.52)',
    hemiGround: 0x1f2430,
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    isDark: true,
    canvasHex: '#0F172A',
    surfaceHex: '#17223B',
    surfaceSubtleHex: '#1E2C49',
    borderHex: '#293B5E',
    inkHex: '#F1F5F9',
    inkMutedHex: '#94A3B8',
    swatchHex: '#0F172A',
    sceneBg: 0x0f172a,
    fogColor: 0x0f172a,
    shadowColor: 'rgba(2, 6, 23, 0.58)',
    hemiGround: 0x1e293b,
  },
  kinetic: {
    id: 'kinetic',
    label: 'Kinetic',
    isDark: true,
    canvasHex: '#090B10',
    surfaceHex: '#12161F',
    surfaceSubtleHex: '#1A1F2C',
    borderHex: '#262D3D',
    inkHex: '#F5F7FA',
    inkMutedHex: '#9AA3B2',
    swatchHex: '#090B10',
    swatchGradient:
      'linear-gradient(135deg, #10b981 0%, #090b10 48%, #ef4444 100%)',
    hasKineticBackdrop: true,
    sceneBg: 0x090b10,
    fogColor: 0x090b10,
    shadowColor: 'rgba(0, 0, 0, 0.62)',
    hemiGround: 0x151b26,
  },
  slate: {
    id: 'slate',
    label: 'Slate',
    isDark: true,
    canvasHex: '#23262C',
    surfaceHex: '#2C3038',
    surfaceSubtleHex: '#353A44',
    borderHex: '#424854',
    inkHex: '#F4F4F5',
    inkMutedHex: '#A1A1AA',
    swatchHex: '#2E323B',
    sceneBg: 0x23262c,
    fogColor: 0x23262c,
    shadowColor: 'rgba(0, 0, 0, 0.42)',
    hemiGround: 0x333842,
  },
  cloud: {
    id: 'cloud',
    label: 'Light',
    isDark: false,
    canvasHex: '#EAEEF3',
    surfaceHex: '#FFFFFF',
    surfaceSubtleHex: '#F4F6F8',
    borderHex: '#D8DEE6',
    inkHex: '#111827',
    inkMutedHex: '#525866',
    swatchHex: '#EAEEF3',
    sceneBg: 0xeaeef3,
    fogColor: 0xeaeef3,
    shadowColor: 'rgba(17, 24, 39, 0.24)',
    hemiGround: 0xcbd5e1,
  },
};

export const STUDIO_THEME_ORDER: StudioThemeId[] = [
  'obsidian',
  'midnight',
  'kinetic',
  'slate',
  'cloud',
];
export const THEME_STORAGE_KEY = 'ayeescube_studio_theme_v1';

export function loadSavedTheme(): StudioThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (
      raw === 'obsidian' ||
      raw === 'midnight' ||
      raw === 'kinetic' ||
      raw === 'slate' ||
      raw === 'cloud'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'obsidian';
}
