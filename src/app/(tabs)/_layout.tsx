import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.brand,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 9,
          fontWeight: '700',
          letterSpacing: 0.7,
          textTransform: 'uppercase',
        },
        tabBarIconStyle: { marginTop: 2 },
        tabBarStyle: {
          backgroundColor: theme.card,
          borderTopColor: theme.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          elevation: 0,
          shadowOpacity: 0,
          paddingTop: 5,
        },
        sceneStyle: { backgroundColor: theme.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Map',
          tabBarIcon: ({ color, size, focused }) => (
            <Icon name={focused ? 'map' : 'map-outline'} color={typeof color === 'string' ? color : theme.text} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="directory"
        options={{
          title: 'Callsigns',
          tabBarIcon: ({ color, size, focused }) => (
            <Icon name={focused ? 'people' : 'people-outline'} color={typeof color === 'string' ? color : theme.text} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="repeaters"
        options={{
          title: 'Repeaters',
          tabBarIcon: ({ color, size, focused }) => (
            <Icon name={focused ? 'radio' : 'radio-outline'} color={typeof color === 'string' ? color : theme.text} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="about"
        options={{
          title: 'About',
          tabBarIcon: ({ color, size, focused }) => (
            <Icon
              name={focused ? 'information-circle' : 'information-circle-outline'}
              color={typeof color === 'string' ? color : theme.text}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
