import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppThemeId = 'sage-burgundy' | 'orchid-violet';

export interface ThemeDefinition {
  id: AppThemeId;
  nameAr: string;
  shortNameAr: string;
  descriptionAr: string;
  swatches: {
    canvas: string;
    ink: string;
    accent: string;
  };
}

export const APP_THEMES: Record<AppThemeId, ThemeDefinition> = {
  'sage-burgundy': {
    id: 'sage-burgundy',
    nameAr: 'المريمي والعنابي',
    shortNameAr: 'المريمي',
    descriptionAr: 'رمادي مريمي هادئ 60% · عنابي عميق 30% · كريمي دافئ 10%',
    swatches: {
      canvas: '#A5A79B',
      ink: '#590907',
      accent: '#E8D2B5',
    },
  },
  'orchid-violet': {
    id: 'orchid-violet',
    nameAr: 'الأوركيد والبنفسجي',
    shortNameAr: 'الأوركيد',
    descriptionAr: 'وردي أوركيد 60% · بنفسجي عميق 30% · برتقالي ساطع 10%',
    swatches: {
      canvas: '#E7B0DE',
      ink: '#400849',
      accent: '#FF5A0A',
    },
  },
};

export const DEFAULT_THEME_ID: AppThemeId = 'sage-burgundy';
const THEME_STORAGE_KEY = 'aesthetica_theme_id_v2';

function readInitialTheme(): AppThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'sage-burgundy' || saved === 'orchid-violet') {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted iframes
  }
  return DEFAULT_THEME_ID;
}

interface ThemeContextValue {
  theme: AppThemeId;
  themeMeta: ThemeDefinition;
  setTheme: (next: AppThemeId) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppThemeId>(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const setTheme = (next: AppThemeId) => {
    setThemeState(next);
  };

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'sage-burgundy' ? 'orchid-violet' : 'sage-burgundy'));
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMeta: APP_THEMES[theme],
      setTheme,
      toggleTheme,
    }),
    [theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
