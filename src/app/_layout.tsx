import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ErrorBoundary } from '@/components/error-boundary';
import { Colors } from '@/constants/theme';
import { ActivityProvider } from '@/providers/activity-provider';
import { DirectoryProvider } from '@/providers/directory-provider';
import { ContactProvider } from '@/providers/contact-provider';
import { LogbookProvider } from '@/providers/logbook-provider';
import { MapFocusProvider } from '@/providers/map-focus-provider';
import { UpdateProvider } from '@/providers/update-provider';

function navigationTheme(scheme: 'light' | 'dark') {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];

  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.brand,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };
}

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navigationTheme(scheme)}>
        <ErrorBoundary>
          <DirectoryProvider>
            <ActivityProvider>
              <ContactProvider>
                <LogbookProvider>
                  <MapFocusProvider>
                    <UpdateProvider>
                      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          contentStyle: { backgroundColor: colors.background },
                          animation: 'fade',
                        }}>
                        <Stack.Screen name="(tabs)" />
                        <Stack.Screen name="operator/[callsign]" />
                        <Stack.Screen name="repeater/[id]" />
                        <Stack.Screen name="log-entry" />
                        <Stack.Screen name="about" />
                      </Stack>
                    </UpdateProvider>
                  </MapFocusProvider>
                </LogbookProvider>
              </ContactProvider>
            </ActivityProvider>
          </DirectoryProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
