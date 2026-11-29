import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useCelebrate } from '@/components/celebrate';
import { planner } from '@/lib/ai';
import { canRest, localDay } from '@/lib/discipline';
import { useGoals } from '@/lib/goals-store';
import { useGuide } from '@/lib/guide';
import { formatMinutes, nextStep } from '@/lib/progress';
import { fonts, goalColor, useColors, type Colors } from '@/lib/theme';
import type { Feeling, Goal, Step } from '@/lib/types';

const FEELINGS: { value: Feeling; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'ok', label: 'OK' },
  { value: 'hard', label: 'Hard' },
];

/** How today looks across all goals, so a tick can say "that's 2 of 3". */
export type TodayContext = { open: number; moved: number; streakDays: number; streakToday: boolean };

/** One goal's next step for today: tick it, log a little effort, or take a rest day. */
export function TodayCard({ goal, today: ctx }: { goal: Goal; today: TodayContext }) {
  const { toggleStep, toggleEffortToday, toggleRestToday, reflect } = useGoals();
  const colors = useColors();
  const celebrate = useCelebrate();
  const guide = useGuide();
  const tint = goalColor(colors, goal.id);
  const [justDone, setJustDone] = useState<{ milestoneId: string; step: Step } | null>(null);
  const [note, setNote] = useState('');
  const [tiny, setTiny] = useState<{ stepId: string; text: string | null } | null>(null);

  const today = localDay(new Date());
  const steps = goal.milestones.flatMap((m) => m.steps);
  const next = nextStep(goal);
  const tickedToday = steps.some((s) => s.doneAt && localDay(new Date(s.doneAt)) === today);
  const littleToday = (goal.effortDays ?? []).includes(today);
  const restingToday = (goal.restDays ?? []).includes(today);
  const movedToday = tickedToday || littleToday;
  const hasHistory = steps.some((s) => s.doneAt) || (goal.effortDays ?? []).length > 0;
  const reflected = justDone ? steps.find((s) => s.id === justDone.step.id) : undefined;

  /** Celebrate a goal moving forward today (only the first time today for this goal). */
  const cheer = (what: string) => {
    // First move of the day gets a spoken line; a comeback after a gap gets a warmer one.
    guide.play(movedToday ? 'tick' : ctx.streakDays === 0 && !ctx.streakToday && hasHistory ? 'comeback' : 'firstTick');
    const moved = movedToday ? ctx.moved : ctx.moved + 1;
    const streakDays = ctx.streakToday ? ctx.streakDays : ctx.streakDays + 1;
    celebrate({
      kind: 'step',
      title: moved >= ctx.open ? 'That’s everything for today' : `Nice, that’s ${moved} of ${ctx.open}`,
      sub: `${what} · ${streakDays} day streak`,
    });
  };

  const onDone = () => {
    if (!next) return;
    const { milestone, step } = next;
    const finishesMilestone = milestone.steps.every((s) => s.id === step.id || s.doneAt);
    toggleStep(goal.id, milestone.id, step.id);
    setJustDone({ milestoneId: milestone.id, step });
    const finishesGoal = steps.every((s) => s.id === step.id || s.doneAt);
    if (finishesGoal) {
      guide.play('goalDone');
      celebrate({ kind: 'milestone', title: 'Goal complete', sub: goal.title });
    } else if (finishesMilestone) {
      guide.play('milestone');
      const index = goal.milestones.findIndex((m) => m.id === milestone.id);
      celebrate({
        kind: 'milestone',
        title: milestone.title,
        sub: `${goal.title} · milestone ${index + 1} of ${goal.milestones.length}`,
      });
    } else {
      cheer('Step done');
    }
  };

  const header = (
    <View style={styles.header}>
      <View style={[styles.dot, { backgroundColor: tint }]} />
      <Text style={[styles.goalTitle, { color: colors.muted }]} numberOfLines={1}>
        {goal.title}
      </Text>
      {movedToday && (
        <Text style={[styles.badge, { color: tint, borderColor: tint }]}>✓ Today</Text>
      )}
    </View>
  );

  const card = [styles.card, { backgroundColor: colors.card }];

  if (steps.length === 0) {
    return (
      <View style={card}>
        {header}
        <Link href={{ pathname: '/goal/[id]/plan', params: { id: goal.id } }} asChild>
          <Pressable accessibilityRole="button">
            <Text style={[styles.stepTitle, { color: colors.accent }]}>Get your step plan →</Text>
          </Pressable>
        </Link>
      </View>
    );
  }

  if (restingToday && !movedToday) {
    return (
      <View style={card}>
        {header}
        <Text style={[styles.stepTitle, { color: colors.text }]}>Resting today</Text>
        <Text style={[styles.meta, { color: colors.muted }]}>Your streak is safe. Back at it tomorrow.</Text>
        <TextButton colors={colors} label="Undo rest day" onPress={() => toggleRestToday(goal.id)} />
      </View>
    );
  }

  if (justDone && reflected) {
    return (
      <View style={card}>
        {header}
        <View style={styles.stepRow}>
          <Tick color={tint} done onPress={() => {}} label="Done" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.stepTitle, styles.struck, { color: colors.muted }]}>{reflected.title}</Text>
            <Text style={[styles.meta, { color: colors.text }]}>How did it feel?</Text>
          </View>
        </View>
        <View style={styles.row}>
          {FEELINGS.map((f) => (
            <Chip
              key={f.value}
              colors={colors}
              tint={tint}
              label={f.label}
              active={reflected.feeling === f.value}
              onPress={() => reflect(goal.id, reflected.id, { feeling: f.value })}
            />
          ))}
        </View>
        <TextInput
          style={[styles.noteInput, { color: colors.text, backgroundColor: colors.raised }]}
          value={note}
          onChangeText={setNote}
          placeholder="Add a note (optional)"
          placeholderTextColor={colors.muted}
          onSubmitEditing={() => {
            reflect(goal.id, reflected.id, { note: note.trim() });
            setJustDone(null);
            setNote('');
          }}
        />
        {reflected.feeling === 'hard' && (
          <Link href={{ pathname: '/goal/[id]/plan', params: { id: goal.id } }} asChild>
            <Pressable accessibilityRole="button">
              <Text style={[styles.meta, { color: colors.accent }]}>Steps feeling too big? Redo the plan with smaller steps →</Text>
            </Pressable>
          </Link>
        )}
        <TextButton
          colors={colors}
          label={next ? 'Show my next step' : 'Close'}
          onPress={() => {
            if (note.trim()) reflect(goal.id, reflected.id, { note: note.trim() });
            setJustDone(null);
            setNote('');
          }}
        />
      </View>
    );
  }

  if (!next) {
    return (
      <View style={card}>
        {header}
        <Text style={[styles.stepTitle, { color: colors.green }]}>Goal complete. Every step is done.</Text>
      </View>
    );
  }

  const showingTiny = tiny && tiny.stepId === next.step.id;

  return (
    <View style={card}>
      {header}
      <View style={styles.stepRow}>
        <Tick color={tint} done={false} onPress={onDone} label={`Mark "${next.step.title}" done`} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.stepTitle, { color: colors.text }]}>{next.step.title}</Text>
          {next.step.minutes || next.step.doneCheck ? (
            <Text style={[styles.meta, { color: colors.muted }]}>
              {[formatMinutes(next.step.minutes), next.step.doneCheck && `Done when: ${next.step.doneCheck}`]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
        </View>
      </View>

      {showingTiny && (
        <View style={[styles.tiny, { backgroundColor: colors.raised }]}>
          <Text style={[styles.tinyLabel, { color: tint }]}>5-minute version</Text>
          <Text style={[styles.tinyText, { color: colors.text }]}>{tiny.text ?? 'Shrinking this step…'}</Text>
          {tiny.text && (
            <View style={styles.row}>
              <Chip
                colors={colors}
                tint={tint}
                label={littleToday ? '✓ Did it' : 'Did it'}
                active={littleToday}
                onPress={() => {
                  if (!littleToday) cheer('5-minute version done');
                  toggleEffortToday(goal.id);
                }}
              />
              <TextButton colors={colors} label="Hide" muted onPress={() => setTiny(null)} />
            </View>
          )}
        </View>
      )}

      <View style={styles.row}>
        <Chip
          colors={colors}
          tint={tint}
          label={littleToday ? '✓ Did a little' : 'Did a little'}
          active={littleToday}
          onPress={() => {
            if (!movedToday) cheer('Did a little');
            toggleEffortToday(goal.id);
          }}
        />
        {!showingTiny && (
          <Chip
            colors={colors}
            tint={tint}
            label="Low energy? 5-min version"
            active={false}
            onPress={() => {
              setTiny({ stepId: next.step.id, text: null });
              planner
                .shrinkStep(
                  {
                    title: goal.title,
                    why: goal.why,
                    context: goal.context,
                    targetDate: goal.targetDate,
                    dailyMinutes: goal.dailyMinutes ?? null,
                  },
                  next.step
                )
                .then((text) => setTiny({ stepId: next.step.id, text }))
                .catch(() => setTiny(null));
            }}
          />
        )}
        {!movedToday && canRest(goal) && (
          <Chip colors={colors} tint={tint} label="Rest day" active={false} onPress={() => {
              guide.play('rest');
              toggleRestToday(goal.id);
            }} />
        )}
      </View>
    </View>
  );
}

/** The big round tick. It squashes and pops when pressed, then fills with the goal's colour. */
function Tick({ color, done, onPress, label }: { color: string; done: boolean; onPress: () => void; label: string }) {
  const scale = useSharedValue(1);
  const fill = useSharedValue(done ? 1 : 0);

  useEffect(() => {
    if (done) {
      fill.value = withTiming(1, { duration: 180 });
      scale.value = withSequence(withTiming(0.82, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 260 }));
    } else {
      fill.value = 0;
    }
  }, [done, fill, scale]);

  const ring = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const inner = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ scale: 0.4 + 0.6 * fill.value }] }));

  return (
    <Pressable
      onPress={done ? undefined : onPress}
      onPressIn={() => {
        if (!done) scale.value = withTiming(0.88, { duration: 80 });
      }}
      onPressOut={() => {
        if (!done) scale.value = withSpring(1);
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
      hitSlop={8}>
      <Animated.View style={[styles.tick, { borderColor: color }, ring]}>
        <Animated.View style={[styles.tickFill, { backgroundColor: color }, inner]}>
          <Text style={styles.tickMark}>✓</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

function Chip({
  colors,
  tint,
  label,
  active,
  onPress,
}: {
  colors: Colors;
  tint: string;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: active ? tint : colors.raised, opacity: pressed ? 0.8 : 1 },
      ]}>
      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function TextButton({ colors, label, onPress, muted }: { colors: Colors; label: string; onPress: () => void; muted?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.textButton} hitSlop={6}>
      <Text style={[styles.textButtonText, { color: muted ? colors.muted : colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 14, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  goalTitle: { fontFamily: fonts.bold, fontSize: 13, flex: 1 },
  badge: { fontFamily: fonts.heavy, fontSize: 12, borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepTitle: { fontFamily: fonts.heavy, fontSize: 17, lineHeight: 22 },
  struck: { textDecorationLine: 'line-through' },
  meta: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  tick: { width: 46, height: 46, borderRadius: 23, borderWidth: 3.5, alignItems: 'center', justifyContent: 'center' },
  tickFill: { position: 'absolute', top: -3.5, left: -3.5, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  tickMark: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: -1 },
  chip: { borderRadius: 16, paddingVertical: 8, paddingHorizontal: 12 },
  chipText: { fontFamily: fonts.bold, fontSize: 13 },
  noteInput: { fontFamily: fonts.text, fontSize: 15, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  tiny: { borderRadius: 16, padding: 12, gap: 8 },
  tinyLabel: { fontFamily: fonts.heavy, fontSize: 13 },
  tinyText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  textButton: { alignSelf: 'flex-start', paddingVertical: 2 },
  textButtonText: { fontFamily: fonts.heavy, fontSize: 15 },
});
