import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { CelebrationProvider } from '@/components/celebrate';
import { Gauge } from '@/components/gauge';
import { Logo } from '@/components/logo';
import { ThemeButton, ThemeSheet } from '@/components/theme-sheet';
import { TodayCard, type TodayContext } from '@/components/today-card';
import { TodayRing } from '@/components/today-ring';
import { bandOf, canRest, disciplineScore, localDay, movedToday, streak, type Band } from '@/lib/discipline';
import { useGoals } from '@/lib/goals-store';
import { formatTargetDate, goalProgress, nextStep, overallProgress } from '@/lib/progress';
import { fonts, goalColor, useColors } from '@/lib/theme';
import type { Goal } from '@/lib/types';

export default function HomeScreen() {
  const { loaded, goals, profile } = useGoals();
  const colors = useColors();

  if (loaded && !profile.onboarded) {
    return <Redirect href="/welcome" />;
  }

  if (!loaded) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <CelebrationProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <FlatList
          data={goals}
          keyExtractor={(g) => g.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <GoalCard goal={item} />}
          ListHeaderComponent={<HomeHeader goals={goals} name={profile.name} />}
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>What do you want to make happen?</Text>
              <Text style={[styles.body, { color: colors.muted, textAlign: 'center' }]}>
                Add your first goal and Keeptrak will turn it into small daily steps.
              </Text>
            </View>
          }
        />
        <Link href="/new-goal" asChild>
          <Pressable
            style={StyleSheet.flatten([styles.fab, { backgroundColor: colors.accent }])}
            accessibilityRole="button">
            <Text style={styles.fabText}>+ New goal</Text>
          </Pressable>
        </Link>
      </SafeAreaView>
    </CelebrationProvider>
  );
}

function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'Evening';
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

function isOpen(goal: Goal): boolean {
  const p = goalProgress(goal);
  return p.total === 0 || p.done < p.total;
}

function HomeHeader({ goals, name }: { goals: Goal[]; name: string }) {
  const colors = useColors();
  const { addStarterGoal } = useGoals();
  const [themeOpen, setThemeOpen] = useState(false);
  const now = new Date();
  const today = localDay(now);
  const open = goals.filter(isOpen);
  const planned = open.filter((g) => g.milestones.some((m) => m.steps.length > 0));
  const keptToday = (g: Goal) => movedToday(g, now) || (g.restDays ?? []).includes(today);
  const kept = planned.filter(keptToday).length;
  const s = streak(goals, now);
  const ctx: TodayContext = { open: planned.length, moved: kept, streakDays: s.days, streakToday: s.today };
  const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });

  const sub =
    goals.length === 0
      ? `${weekday}. Let’s set your first goal.`
      : open.length === 0
        ? 'Every goal is complete. Time for a new one?'
        : planned.length === 0
          ? `${weekday}. Make a plan to get your first steps.`
          : kept === planned.length
            ? `${weekday}. All done for today. Nice work.`
            : `${weekday}. ${planned.length - kept} small ${planned.length - kept === 1 ? 'step' : 'steps'} to go today.`;

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.brandRow}>
        {/* A long-press on the logo adds the Keeptrak build goal (for the app's owner). */}
        <Pressable onLongPress={addStarterGoal} delayLongPress={800} style={styles.brandPress}>
          <Logo colors={colors} size={26} />
          <Text style={[styles.brand, { color: colors.text }]}>Keeptrak</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <ThemeButton onPress={() => setThemeOpen(true)} />
      </View>
      <ThemeSheet visible={themeOpen} onClose={() => setThemeOpen(false)} />

      <View style={{ gap: 2 }}>
        <Text style={[styles.h1, { color: colors.text }]}>
          {greeting(now)}
          {name ? `, ${name}` : ''}
        </Text>
        <Text style={[styles.body, { color: colors.muted }]}>{sub}</Text>
      </View>

      {planned.length > 0 && (
        <View style={styles.hero}>
          <TodayRing
            size={148}
            parts={planned.map((g) => ({ color: goalColor(colors, g.id), filled: keptToday(g) }))}
          />
          <StreakCard days={s.days} doneToday={s.today} restLeft={planned.some((g) => canRest(g, now))} />
        </View>
      )}

      {open.length > 0 && <Text style={[styles.section, { color: colors.text }]}>Today</Text>}
      {open.map((g) => (
        <TodayCard key={g.id} goal={g} today={ctx} />
      ))}
      {goals.length > 0 && <SummaryCard goals={goals} />}
      {goals.length > 0 && <Text style={[styles.section, { color: colors.text }]}>Your goals</Text>}
    </View>
  );
}

function Flame({ size, color, lit }: { size: number; color: string; lit: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2c1 3.5 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9z"
        fill={color}
        opacity={lit ? 1 : 0.35}
      />
      <Path d="M12 13c1.2 1.4 2 2.4 2 3.6a2 2 0 0 1-4 0c0-1.2.8-2.2 2-3.6z" fill="#FFF4D6" opacity={lit ? 0.9 : 0.4} />
    </Svg>
  );
}

function StreakCard({ days, doneToday, restLeft }: { days: number; doneToday: boolean; restLeft: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.streak, { backgroundColor: colors.sunSoft }]}>
      <View style={styles.streakTop}>
        <Flame size={30} color="#FF8A1F" lit={doneToday} />
        <Text style={[styles.streakNum, { color: colors.sunText }]}>{days}</Text>
      </View>
      <Text style={[styles.streakLabel, { color: colors.text }]}>day streak</Text>
      <Text style={[styles.small, { color: colors.muted }]}>
        {days === 0
          ? 'Tick one step to start it.'
          : !doneToday
            ? 'Tick a step to keep it going.'
            : restLeft
              ? 'A rest day is free this week.'
              : 'Rest day used this week.'}
      </Text>
    </View>
  );
}

const BAND_TEXT: Record<Band, string> = {
  red: 'Slipping',
  yellow: 'Getting there',
  green: 'On track',
};

function SummaryCard({ goals }: { goals: Goal[] }) {
  const colors = useColors();
  const overall = overallProgress(goals);
  const score = disciplineScore(goals);
  const tone = (band: Band | null) => (band ? colors[band] : colors.track);
  const dayLetter = (day: string) => ['S', 'M', 'T', 'W', 'T', 'F', 'S'].at(new Date(`${day}T12:00:00`).getDay());

  return (
    <View style={[styles.summary, { backgroundColor: colors.card }]}>
      <View style={styles.gauges}>
        <View style={styles.gaugeBox}>
          <Text style={[styles.label, { color: colors.muted }]}>All goals</Text>
          <Gauge ratio={overall.ratio} size={124} label="Overall progress across all goals" />
          <Text style={[styles.small, { color: colors.muted }]}>
            {overall.stepsDone}/{overall.stepsTotal} steps
          </Text>
        </View>
        <View style={styles.gaugeBox}>
          <Text style={[styles.label, { color: colors.muted }]}>Discipline</Text>
          <Gauge
            ratio={score.ratio ?? 0}
            size={124}
            color={tone(score.band)}
            centerText={score.ratio === null ? '–' : undefined}
            label="Discipline score, last 7 days"
          />
          <Text style={[styles.small, { color: score.band ? colors[score.band] : colors.muted, fontFamily: fonts.heavy }]}>
            {score.band ? BAND_TEXT[score.band] : 'Starts with your first tick'}
          </Text>
        </View>
      </View>
      <View style={styles.days}>
        {score.days.map((d) => (
          <View key={d.day} style={styles.day}>
            <View
              style={[styles.dot, { backgroundColor: d.active === 0 ? colors.track : tone(bandOf(d.hit / d.active)) }]}
            />
            <Text style={[styles.small, { color: colors.muted }]}>{dayLetter(d.day)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const colors = useColors();
  const progress = goalProgress(goal);
  const next = nextStep(goal);
  const tint = goalColor(colors, goal.id);

  return (
    <Link href={{ pathname: '/goal/[id]', params: { id: goal.id } }} asChild>
      <Pressable style={StyleSheet.flatten([styles.card, { backgroundColor: colors.card }])} accessibilityRole="button">
        <Gauge ratio={progress.ratio} size={84} color={tint} label={`${goal.title} progress`} />
        <View style={styles.cardBody}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
            {goal.title}
          </Text>
          <Text style={[styles.small, { color: colors.muted }]}>
            {progress.done} of {progress.total} steps · {formatTargetDate(goal.targetDate)}
          </Text>
          {!next && progress.total > 0 ? (
            <Text style={[styles.small, { color: colors.green, fontFamily: fonts.heavy }]}>Complete</Text>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, gap: 12, paddingBottom: 110 },
  h1: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36 },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  brandPress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { fontFamily: fonts.display, fontSize: 20 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  streak: { flex: 1, borderRadius: 22, padding: 14, gap: 2 },
  streakTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  streakNum: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38 },
  streakLabel: { fontFamily: fonts.heavy, fontSize: 15 },
  emptyCard: { borderRadius: 22, padding: 24, gap: 8, alignItems: 'center', marginTop: 8 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 20, textAlign: 'center' },
  summary: { borderRadius: 22, padding: 14, gap: 12, marginTop: 8 },
  gauges: { flexDirection: 'row', justifyContent: 'space-around' },
  gaugeBox: { alignItems: 'center', gap: 6 },
  label: { fontFamily: fonts.heavy, fontSize: 13 },
  days: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  day: { alignItems: 'center', gap: 4 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  section: { fontFamily: fonts.display, fontSize: 22, marginTop: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22 },
  cardBody: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.heavy, fontSize: 16 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    paddingHorizontal: 22,
    paddingVertical: 15,
    borderRadius: 30,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { color: '#FFFFFF', fontFamily: fonts.heavy, fontSize: 16 },
});
