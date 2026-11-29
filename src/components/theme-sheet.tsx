import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useGuide } from '@/lib/guide';
import { fonts, useColors, useThemePref, type ThemePref } from '@/lib/theme';

const OPTIONS: { value: ThemePref; label: string; sub: string }[] = [
  { value: 'dark', label: 'Dark', sub: 'Easy on the eyes, day and night' },
  { value: 'light', label: 'Light', sub: 'Bright and clear' },
  { value: 'system', label: 'Match my phone', sub: 'Follows your phone’s setting' },
];

/** Small round button for the home header that opens the appearance picker. */
export function ThemeButton({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Settings: appearance and sound"
      hitSlop={8}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: colors.card, opacity: pressed ? 0.8 : 1 }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        {colors.scheme === 'dark' ? (
          <Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill={colors.sun} />
        ) : (
          <>
            <Circle cx={12} cy={12} r={4.5} fill={colors.sun} />
            <Path
              d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"
              stroke={colors.sun}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </>
        )}
      </Svg>
    </Pressable>
  );
}

export function ThemeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useColors();
  const { pref, setPref } = useThemePref();
  const { prefs, setPrefs, play } = useGuide();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={[styles.sheet, { backgroundColor: colors.card }]} onPress={() => {}}>
          <Text style={[styles.title, { color: colors.text }]}>Appearance</Text>
          {OPTIONS.map((o) => {
            const active = pref === o.value;
            return (
              <Pressable
                key={o.value}
                onPress={() => setPref(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.option, { backgroundColor: active ? colors.raised : 'transparent', borderColor: active ? colors.accent : colors.border }]}>
                <View style={[styles.radio, { borderColor: active ? colors.accent : colors.muted }]}>
                  {active && <View style={[styles.radioDot, { backgroundColor: colors.accent }]} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: colors.text }]}>{o.label}</Text>
                  <Text style={[styles.sub, { color: colors.muted }]}>{o.sub}</Text>
                </View>
              </Pressable>
            );
          })}
          <Text style={[styles.title, { color: colors.text, marginTop: 10 }]}>Sound</Text>
          <ToggleRow
            label="Music"
            sub="Short music when you start a goal and reach milestones"
            value={prefs.music}
            onChange={(music) => {
              setPrefs({ ...prefs, music });
              if (music) play('tick');
            }}
          />
          <ToggleRow
            label="Spirit guide voice"
            sub="A calm voice that cheers you on at the big moments"
            value={prefs.voice}
            onChange={(voice) => setPrefs({ ...prefs, voice })}
          />
          <Pressable onPress={() => play('goalStart')} accessibilityRole="button" hitSlop={6} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
            <Text style={[styles.label, { color: colors.accent }]}>▶ Hear a sample</Text>
          </Pressable>
          <Pressable onPress={onClose} accessibilityRole="button" style={[styles.done, { backgroundColor: colors.accent }]}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ToggleRow({ label, sub, value, onChange }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  const colors = useColors();
  return (
    <View style={[styles.option, { borderColor: colors.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.sub, { color: colors.muted }]}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.accent, false: colors.track }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,12,28,0.55)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 32, gap: 10, maxHeight: '92%' },
  title: { fontFamily: fonts.display, fontSize: 22, marginBottom: 2 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1.5, borderRadius: 18, padding: 14 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  label: { fontFamily: fonts.heavy, fontSize: 16 },
  sub: { fontFamily: fonts.text, fontSize: 13 },
  done: { borderRadius: 18, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  doneText: { color: '#FFFFFF', fontFamily: fonts.heavy, fontSize: 16 },
});
