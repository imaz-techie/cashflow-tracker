export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export type AccentThemeId =
  | 'emerald'
  | 'ocean'
  | 'indigo'
  | 'amber'
  | 'rose'
  | 'slate';

/** Brand scale stored as space-separated RGB channels for Tailwind alpha support. */
export type BrandScale = {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
  950: string;
};

export type SurfaceScale = {
  canvas: string;
  surface: string;
  elevated: string;
  line: string;
  ink: string;
  muted: string;
};

export interface AccentTheme {
  id: AccentThemeId;
  label: string;
  description: string;
  /** Primary swatch shown in the picker. */
  swatch: string;
  /** Hex used by charts / theme-color meta. */
  brandHex: string;
  brandSoftHex: string;
  scale: BrandScale;
  /** Accent-tinted app surfaces so the whole UI changes with the theme. */
  surfaces: {
    light: SurfaceScale;
    dark: SurfaceScale;
  };
}

export const ACCENT_THEMES: AccentTheme[] = [
  {
    id: 'emerald',
    label: 'Emerald',
    description: 'Fresh finance green — the CashFlow default.',
    swatch: '#10b981',
    brandHex: '#10b981',
    brandSoftHex: '#6ee7b7',
    scale: {
      50: '236 253 245',
      100: '209 250 229',
      200: '167 243 208',
      300: '110 231 183',
      400: '52 211 153',
      500: '16 185 129',
      600: '5 150 105',
      700: '4 120 87',
      800: '6 95 70',
      900: '6 78 59',
      950: '2 44 34'
    },
    surfaces: {
      light: {
        canvas: '247 250 249',
        surface: '255 255 255',
        elevated: '255 255 255',
        line: '226 232 240',
        ink: '15 23 42',
        muted: '100 116 139'
      },
      dark: {
        canvas: '8 14 24',
        surface: '14 22 36',
        elevated: '19 29 45',
        line: '35 47 63',
        ink: '238 243 249',
        muted: '148 163 184'
      }
    }
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Calm sky-blue suited to ledgers and dashboards.',
    swatch: '#0ea5e9',
    brandHex: '#0ea5e9',
    brandSoftHex: '#7dd3fc',
    scale: {
      50: '240 249 255',
      100: '224 242 254',
      200: '186 230 253',
      300: '125 211 252',
      400: '56 189 248',
      500: '14 165 233',
      600: '2 132 199',
      700: '3 105 161',
      800: '7 89 133',
      900: '12 74 110',
      950: '8 47 73'
    },
    surfaces: {
      light: {
        canvas: '245 249 252',
        surface: '255 255 255',
        elevated: '255 255 255',
        line: '220 230 240',
        ink: '15 23 42',
        muted: '100 116 139'
      },
      dark: {
        canvas: '7 14 24',
        surface: '12 22 36',
        elevated: '17 30 48',
        line: '32 48 68',
        ink: '236 244 251',
        muted: '148 163 184'
      }
    }
  },
  {
    id: 'indigo',
    label: 'Indigo',
    description: 'Deep professional indigo for a sharper look.',
    swatch: '#6366f1',
    brandHex: '#6366f1',
    brandSoftHex: '#a5b4fc',
    scale: {
      50: '238 242 255',
      100: '224 231 255',
      200: '199 210 254',
      300: '165 180 252',
      400: '129 140 248',
      500: '99 102 241',
      600: '79 70 229',
      700: '67 56 202',
      800: '55 48 163',
      900: '49 46 129',
      950: '30 27 75'
    },
    surfaces: {
      light: {
        canvas: '246 247 252',
        surface: '255 255 255',
        elevated: '255 255 255',
        line: '226 228 240',
        ink: '15 23 42',
        muted: '100 116 139'
      },
      dark: {
        canvas: '10 11 24',
        surface: '16 18 36',
        elevated: '22 24 48',
        line: '40 42 70',
        ink: '238 240 255',
        muted: '148 163 184'
      }
    }
  },
  {
    id: 'amber',
    label: 'Amber',
    description: 'Warm gold accents for a softer workspace.',
    swatch: '#f59e0b',
    brandHex: '#f59e0b',
    brandSoftHex: '#fcd34d',
    scale: {
      50: '255 251 235',
      100: '254 243 199',
      200: '253 230 138',
      300: '252 211 77',
      400: '251 191 36',
      500: '245 158 11',
      600: '217 119 6',
      700: '180 83 9',
      800: '146 64 14',
      900: '120 53 15',
      950: '69 26 3'
    },
    surfaces: {
      light: {
        canvas: '252 249 244',
        surface: '255 255 255',
        elevated: '255 255 255',
        line: '234 226 214',
        ink: '28 25 23',
        muted: '120 113 108'
      },
      dark: {
        canvas: '16 12 8',
        surface: '28 22 16',
        elevated: '38 30 22',
        line: '58 48 36',
        ink: '250 245 235',
        muted: '168 162 158'
      }
    }
  },
  {
    id: 'rose',
    label: 'Rose',
    description: 'Bold rose for high-contrast cash tracking.',
    swatch: '#f43f5e',
    brandHex: '#f43f5e',
    brandSoftHex: '#fda4af',
    scale: {
      50: '255 241 242',
      100: '255 228 230',
      200: '254 205 211',
      300: '253 164 175',
      400: '251 113 133',
      500: '244 63 94',
      600: '225 29 72',
      700: '190 18 60',
      800: '159 18 57',
      900: '136 19 55',
      950: '76 5 25'
    },
    surfaces: {
      light: {
        canvas: '252 246 248',
        surface: '255 255 255',
        elevated: '255 255 255',
        line: '236 224 228',
        ink: '24 15 20',
        muted: '120 100 108'
      },
      dark: {
        canvas: '16 8 12',
        surface: '28 16 22',
        elevated: '40 22 30',
        line: '62 36 46',
        ink: '255 241 245',
        muted: '168 148 156'
      }
    }
  },
  {
    id: 'slate',
    label: 'Slate',
    description: 'Neutral graphite for a minimal monochrome UI.',
    swatch: '#64748b',
    brandHex: '#64748b',
    brandSoftHex: '#94a3b8',
    scale: {
      50: '248 250 252',
      100: '241 245 249',
      200: '226 232 240',
      300: '203 213 225',
      400: '148 163 184',
      500: '100 116 139',
      600: '71 85 105',
      700: '51 65 85',
      800: '30 41 59',
      900: '15 23 42',
      950: '2 6 23'
    },
    surfaces: {
      light: {
        canvas: '248 250 252',
        surface: '255 255 255',
        elevated: '255 255 255',
        line: '226 232 240',
        ink: '15 23 42',
        muted: '100 116 139'
      },
      dark: {
        canvas: '8 10 14',
        surface: '15 18 24',
        elevated: '22 26 34',
        line: '38 44 56',
        ink: '241 245 249',
        muted: '148 163 184'
      }
    }
  }
];

export const DEFAULT_ACCENT: AccentThemeId = 'emerald';

export function getAccentTheme(id: AccentThemeId | string | null | undefined): AccentTheme {
  return ACCENT_THEMES.find((theme) => theme.id === id) ?? ACCENT_THEMES[0];
}

export function isAccentThemeId(value: string | null | undefined): value is AccentThemeId {
  return ACCENT_THEMES.some((theme) => theme.id === value);
}

const BRAND_SHADES: Array<keyof BrandScale> = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950
];

const SURFACE_KEYS: Array<keyof SurfaceScale> = [
  'canvas',
  'surface',
  'elevated',
  'line',
  'ink',
  'muted'
];

/** Apply brand + surface tokens so buttons, chrome, and charts all follow the theme. */
export function applyAccentTheme(accent: AccentTheme, resolved: ResolvedTheme = 'light'): void {
  const root = document.documentElement;
  root.dataset.accent = accent.id;
  root.dataset.theme = resolved;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;

  BRAND_SHADES.forEach((shade) => {
    root.style.setProperty(`--brand-${shade}`, accent.scale[shade]);
  });
  root.style.setProperty('--brand-glow', accent.brandHex);

  const surfaces = accent.surfaces[resolved];
  SURFACE_KEYS.forEach((key) => {
    root.style.setProperty(`--${key}`, surfaces[key]);
  });

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', accent.brandHex);
}

/** Boot theme before React mounts to avoid a flash of the default emerald skin. */
export function bootstrapThemeFromStorage(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const storedMode = localStorage.getItem('cashflow-theme');
  const mode: ThemeMode =
    storedMode === 'light' || storedMode === 'dark' || storedMode === 'system'
      ? storedMode
      : 'system';
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved: ResolvedTheme =
    mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  const storedAccent = localStorage.getItem('cashflow-accent');
  applyAccentTheme(getAccentTheme(storedAccent), resolved);
}
