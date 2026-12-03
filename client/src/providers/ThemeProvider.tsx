import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';
import {
  applyAccentTheme,
  DEFAULT_ACCENT,
  getAccentTheme,
  isAccentThemeId,
  type AccentTheme,
  type AccentThemeId,
  type ResolvedTheme,
  type ThemeMode
} from '../lib/themes';

interface ThemeContextValue {
  theme: ThemeMode;
  resolved: ResolvedTheme;
  setTheme: (theme: ThemeMode) => void;
  accent: AccentThemeId;
  accentTheme: AccentTheme;
  setAccent: (accent: AccentThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const MODE_STORAGE_KEY = 'cashflow-theme';
const ACCENT_STORAGE_KEY = 'cashflow-accent';

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredTheme(): ThemeMode {
  const stored = localStorage.getItem(MODE_STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

function readStoredAccent(): AccentThemeId {
  const stored = localStorage.getItem(ACCENT_STORAGE_KEY);
  return isAccentThemeId(stored) ? stored : DEFAULT_ACCENT;
}

function resolveMode(theme: ThemeMode, systemTheme: ResolvedTheme): ResolvedTheme {
  return theme === 'system' ? systemTheme : theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());
  const [accent, setAccentState] = useState<AccentThemeId>(() => readStoredAccent());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());

  const resolved: ResolvedTheme = resolveMode(theme, systemTheme);
  const accentTheme = useMemo(() => getAccentTheme(accent), [accent]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (event: MediaQueryListEvent) =>
      setSystemTheme(event.matches ? 'dark' : 'light');
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  // Apply before paint so the whole UI (not just charts) updates immediately.
  useLayoutEffect(() => {
    applyAccentTheme(accentTheme, resolved);
  }, [accentTheme, resolved]);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      localStorage.setItem(MODE_STORAGE_KEY, next);
      applyAccentTheme(accentTheme, resolveMode(next, getSystemTheme()));
    },
    [accentTheme]
  );

  const setAccent = useCallback(
    (next: AccentThemeId) => {
      const nextAccent = getAccentTheme(next);
      setAccentState(next);
      localStorage.setItem(ACCENT_STORAGE_KEY, next);
      applyAccentTheme(nextAccent, resolved);
    },
    [resolved]
  );

  const value = useMemo(
    () => ({ theme, resolved, setTheme, accent, accentTheme, setAccent }),
    [theme, resolved, setTheme, accent, accentTheme, setAccent]
  );

  return (
    <ThemeContext.Provider value={value}>
      <div className="min-h-full bg-canvas text-ink transition-colors duration-200" data-accent={accent} data-theme={resolved}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
