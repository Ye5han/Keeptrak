import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

const light = {
  scheme: 'light' as 'light' | 'dark',
  background: '#F4F6FF',
  card: '#FFFFFF',
  raised: '#EEF2FF',
  text: '#141A33',
  muted: '#5B6382',
  border: '#E3E7F7',
  accent: '#2F6FEB',
  onAccent: '#FFFFFF',
  track: '#E3E7F7',
  done: '#16A37F',
  danger: '#C8372D',
  red: '#D64541',
  yellow: '#E0A100',
  green: '#16A37F',
  coral: '#FF6B4A',
  sun: '#FFC93C',
  sunSoft: '#FFF4D6',
  sunText: '#B86200',
};

const dark: typeof light = {
  scheme: 'dark',
  background: '#0F1424',
  card: '#1A2138',
  raised: '#232B47',
  text: '#EEF1FF',
  muted: '#A9B1D6',
  border: '#2A3354',
  accent: '#5B8DF5',
  onAccent: '#FFFFFF',
  track: '#2A3354',
  done: '#3CC383',
  danger: '#F06A5F',
  red: '#F06A5F',
  yellow: '#F2C14E',
  green: '#3CC383',
  coral: '#FF7A5C',
  sun: '#FFC93C',
  sunSoft: '#3A3020',
  sunText: '#FFC93C',
};

export type Colors = typeof light;

/** One colour per goal, so goals are easy to tell apart on the ring and the Today list. */
const GOAL_COLORS = {
  light: ['#FF6B4A', '#2F6FEB', '#16A37F', '#8B5CF6', '#E8559A', '#F59E0B'],
  dark: ['#FF7A5C', '#5B8DF5', '#3CC383', '#A78BFA', '#F472B6', '#FBBF24'],
};

export function goalColor(colors: Colors, goalId: string): string {
  let h = 0;
  for (const ch of goalId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const list = GOAL_COLORS[colors.scheme];
  return list[h % list.length];
}

/** Font families, loaded in the root layout. */
export const fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  text: 'Nunito_500Medium',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
};

export type ThemePref = 'dark' | 'light' | 'system';

const THEME_KEY = 'keeptrak.theme.v1';

type ThemeState = { pref: ThemePref; setPref: (pref: ThemePref) => void };

const ThemeContext = createContext<ThemeState>({ pref: 'dark', setPref: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Dark is the default look; people can switch to light or follow the phone.
  const [pref, setPrefState] = useState<ThemePref>('dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((v) => {
        if (v === 'dark' || v === 'light' || v === 'system') setPrefState(v);
      })
      .catch(() => {});
  }, []);

  const setPref = (next: ThemePref) => {
    setPrefState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  };

  return <ThemeContext.Provider value={{ pref, setPref }}>{children}</ThemeContext.Provider>;
}

export function useThemePref(): ThemeState {
  return useContext(ThemeContext);
}

export function useColors(): Colors {
  const { pref } = useContext(ThemeContext);
  const system = useColorScheme();
  const scheme = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  return scheme === 'dark' ? dark : light;
}
