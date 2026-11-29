import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { GoalsProvider } from '@/lib/goals-store';
import { GuideProvider } from '@/lib/guide';
import { ThemeProvider, fonts, useColors } from '@/lib/theme';

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Nunito_500Medium,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  return (
    <ThemeProvider>
      <GuideProvider>
        <GoalsProvider>{loaded || error ? <AppStack /> : <Blank />}</GoalsProvider>
      </GuideProvider>
    </ThemeProvider>
  );
}

function Blank() {
  const colors = useColors();
  return <View style={{ flex: 1, backgroundColor: colors.background }} />;
}

function AppStack() {
  const colors = useColors();
  return (
    <>
      <StatusBar style={colors.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fonts.displaySemi },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="new-goal" options={{ title: 'New goal', presentation: 'modal' }} />
        <Stack.Screen name="goal/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="goal/[id]/plan" options={{ title: 'Step plan' }} />
      </Stack>
    </>
  );
}
