/**
 * The spirit guide: a calm voice and original music at the big moments.
 *
 * - Music cues are made by scripts/make-sounds.py (original, no licences needed).
 * - The voice uses the phone's own text-to-speech for now, so nothing has to be recorded.
 *   Studio-quality AI voice files can replace it later: one MP3 per line in SCRIPT.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type Moment = 'goalStart' | 'tick' | 'firstTick' | 'comeback' | 'milestone' | 'goalDone' | 'rest';

/** The guide's lines. Original writing: calm, warm, a little poetic, never guilt-tripping. */
export const SCRIPT: Record<Exclude<Moment, 'tick'>, string[]> = {
  goalStart: [
    'Every path begins with one small step. Today, you take yours.',
    'You have named what matters. Now we walk toward it, one day at a time.',
    'Breathe. The goal is far, but the next step is close.',
  ],
  firstTick: [
    'There it is. One step, and the day has already moved.',
    'Small steps still move mountains.',
    'Steady. That is how it is done.',
    'You showed up. That is the hardest part.',
    'Another stone laid on the path.',
  ],
  comeback: [
    'Welcome back. The path waited for you.',
    'No need to look back. Just this step, right now.',
  ],
  milestone: [
    'Look how far you have come. Pause, and take it in.',
    'A milestone reached. The path behind you is real now.',
    'This is what steady looks like. Well done.',
  ],
  goalDone: [
    'You did it. Remember this feeling. You can do it again.',
    'The path is complete. You kept your word to yourself.',
  ],
  rest: ['Rest is part of the path. See you tomorrow.', 'Even rivers pause in still water. Rest well.'],
};

const MUSIC: Partial<Record<Moment, number>> = {
  goalStart: require('@/assets/sounds/start.wav'),
  tick: require('@/assets/sounds/chime.wav'),
  firstTick: require('@/assets/sounds/chime.wav'),
  comeback: require('@/assets/sounds/chime.wav'),
  milestone: require('@/assets/sounds/milestone.wav'),
  goalDone: require('@/assets/sounds/done.wav'),
};

/** How long the music plays before the guide starts speaking, in ms. */
const VOICE_DELAY: Partial<Record<Moment, number>> = { goalStart: 1800, milestone: 900, goalDone: 1500 };

export type SoundPrefs = { music: boolean; voice: boolean };

const SOUND_KEY = 'keeptrak.sound.v1';

type GuideState = {
  prefs: SoundPrefs;
  setPrefs: (prefs: SoundPrefs) => void;
  play: (moment: Moment) => void;
};

const GuideContext = createContext<GuideState>({
  prefs: { music: true, voice: true },
  setPrefs: () => {},
  play: () => {},
});

export function useGuide(): GuideState {
  return useContext(GuideContext);
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** Pick the calmest-sounding English voice the phone has, preferring higher quality ones. */
async function chooseVoice(): Promise<string | undefined> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const english = voices.filter((v) => v.language?.toLowerCase().startsWith('en'));
    const ranked = english.sort((a, b) => {
      const q = (v: Speech.Voice) => (v.quality === Speech.VoiceQuality.Enhanced ? 1 : 0);
      const local = (v: Speech.Voice) => (/en[-_](au|gb)/i.test(v.language) ? 1 : 0);
      return q(b) - q(a) || local(b) - local(a);
    });
    return ranked[0]?.identifier;
  } catch {
    return undefined;
  }
}

export function GuideProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<SoundPrefs>({ music: true, voice: true });
  const voice = useRef<string | undefined>(undefined);
  const player = useRef<AudioPlayer | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(SOUND_KEY)
      .then((v) => {
        if (!v) return;
        const parsed = JSON.parse(v) as Partial<SoundPrefs>;
        setPrefsState({ music: parsed.music !== false, voice: parsed.voice !== false });
      })
      .catch(() => {});
    // Stay quiet when the phone is on silent, and mix politely with other audio.
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'duckOthers' }).catch(() => {});
    chooseVoice().then((id) => (voice.current = id));
    return () => {
      timers.current.forEach(clearTimeout);
      player.current?.remove();
    };
  }, []);

  const setPrefs = (next: SoundPrefs) => {
    setPrefsState(next);
    AsyncStorage.setItem(SOUND_KEY, JSON.stringify(next)).catch(() => {});
    if (!next.voice) Speech.stop().catch(() => {});
    if (!next.music) player.current?.pause();
  };

  const play = useCallback(
    (moment: Moment) => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      Speech.stop().catch(() => {});

      const source = MUSIC[moment];
      if (prefs.music && source) {
        try {
          player.current?.remove();
          const p = createAudioPlayer(source);
          p.volume = moment === 'tick' || moment === 'firstTick' || moment === 'comeback' ? 0.6 : 0.8;
          p.play();
          player.current = p;
        } catch {
          // Sound is a bonus; never let it break a tick.
        }
      }

      if (prefs.voice && moment !== 'tick') {
        const line = pick(SCRIPT[moment]);
        const delay = prefs.music ? (VOICE_DELAY[moment] ?? 350) : 0;
        timers.current.push(
          setTimeout(() => {
            // Lower the music while the guide speaks.
            if (player.current) player.current.volume = 0.3;
            Speech.speak(line, {
              voice: voice.current,
              rate: 0.88,
              pitch: 1.0,
              onDone: () => {
                if (player.current) player.current.volume = 0.8;
              },
            });
          }, delay)
        );
      }
    },
    [prefs]
  );

  return <GuideContext.Provider value={{ prefs, setPrefs, play }}>{children}</GuideContext.Provider>;
}
