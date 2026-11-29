import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { fonts, useColors } from '@/lib/theme';

type Win =
  | { kind: 'step'; title: string; sub?: string }
  | { kind: 'milestone'; title: string; sub?: string };

type CelebrateFn = (win: Win) => void;

const CelebrateContext = createContext<CelebrateFn>(() => {});

export function useCelebrate(): CelebrateFn {
  return useContext(CelebrateContext);
}

function buzz(kind: Win['kind']) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  if (kind === 'milestone') {
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 180);
  }
}

/** Confetti, a small buzz and a toast for each tick; a bigger card for a finished milestone. */
export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [burst, setBurst] = useState<{ id: number; count: number } | null>(null);
  const [toast, setToast] = useState<{ id: number; title: string; sub?: string } | null>(null);
  const [milestone, setMilestone] = useState<{ title: string; sub?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const celebrate = useCallback<CelebrateFn>((win) => {
    const id = Date.now();
    buzz(win.kind);
    setBurst({ id, count: win.kind === 'milestone' ? 60 : 28 });
    if (win.kind === 'milestone') {
      setMilestone({ title: win.title, sub: win.sub });
    } else {
      setToast({ id, title: win.title, sub: win.sub });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 2600);
    }
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <CelebrateContext.Provider value={celebrate}>
      {children}
      {toast && <Toast key={toast.id} title={toast.title} sub={toast.sub} />}
      {burst && <Confetti key={burst.id} count={burst.count} onDone={() => setBurst(null)} />}
      <MilestoneCard win={milestone} onClose={() => setMilestone(null)} />
    </CelebrateContext.Provider>
  );
}

function Toast({ title, sub }: { title: string; sub?: string }) {
  const colors = useColors();
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(14)}
      exiting={FadeOutDown}
      pointerEvents="none"
      style={[styles.toast, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.toastTitle, { color: colors.text }]}>{title}</Text>
      {sub ? <Text style={[styles.toastSub, { color: colors.muted }]}>{sub}</Text> : null}
    </Animated.View>
  );
}

function MilestoneCard({ win, onClose }: { win: { title: string; sub?: string } | null; onClose: () => void }) {
  const colors = useColors();
  return (
    <Modal visible={!!win} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.mCard, { backgroundColor: colors.card }]}>
          <View style={[styles.star, { backgroundColor: colors.sun }]}>
            <Text style={styles.starText}>★</Text>
          </View>
          <Text style={[styles.mKicker, { color: colors.sunText }]}>Milestone reached</Text>
          <Text style={[styles.mTitle, { color: colors.text }]}>{win?.title}</Text>
          {win?.sub ? <Text style={[styles.mSub, { color: colors.muted }]}>{win.sub}</Text> : null}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [styles.mButton, { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 }]}>
            <Text style={styles.mButtonText}>Keep going</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const PIECE_COLORS = ['#FF6B4A', '#FFC93C', '#2F6FEB', '#3CC383', '#F472B6', '#A78BFA'];

function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function Confetti({ count, onDone }: { count: number; onDone: () => void }) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [rand] = useState(() => seeded(Date.now()));
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      i,
      x: rand() * width,
      drift: (rand() - 0.5) * 120,
      size: 7 + rand() * 7,
      round: rand() > 0.5,
      color: PIECE_COLORS[i % PIECE_COLORS.length],
      delay: rand() * 250,
      fall: height * (0.55 + rand() * 0.4),
      spin: (rand() - 0.5) * 900,
      duration: 1300 + rand() * 700,
    }))
  );

  useEffect(() => {
    const t = setTimeout(onDone, reduced ? 0 : 2400);
    return () => clearTimeout(t);
  }, [onDone, reduced]);

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p) => (
        <Piece key={p.i} {...p} />
      ))}
    </View>
  );
}

function Piece(p: {
  x: number;
  drift: number;
  size: number;
  round: boolean;
  color: string;
  delay: number;
  fall: number;
  spin: number;
  duration: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(p.delay, withTiming(1, { duration: p.duration, easing: Easing.out(Easing.quad) }));
  }, [t, p.delay, p.duration]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.75 ? 1 : 1 - (t.value - 0.75) * 4,
    transform: [
      { translateX: p.x + p.drift * t.value },
      { translateY: -30 + p.fall * t.value },
      { rotate: `${p.spin * t.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: p.size, height: p.round ? p.size : p.size * 0.5 },
        { backgroundColor: p.color, borderRadius: p.round ? p.size / 2 : 2 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 100,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 18,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  toastTitle: { fontFamily: fonts.display, fontSize: 20 },
  toastSub: { fontFamily: fonts.text, fontSize: 14, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,12,28,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  mCard: { width: '100%', maxWidth: 360, borderRadius: 28, padding: 24, alignItems: 'center', gap: 8 },
  star: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  starText: { fontSize: 38, color: '#141A33', marginTop: -2 },
  mKicker: { fontFamily: fonts.heavy, fontSize: 14 },
  mTitle: { fontFamily: fonts.display, fontSize: 26, textAlign: 'center', lineHeight: 30 },
  mSub: { fontFamily: fonts.text, fontSize: 15, textAlign: 'center' },
  mButton: { marginTop: 12, borderRadius: 18, paddingVertical: 14, alignSelf: 'stretch', alignItems: 'center' },
  mButtonText: { color: '#FFFFFF', fontFamily: fonts.heavy, fontSize: 16 },
});
