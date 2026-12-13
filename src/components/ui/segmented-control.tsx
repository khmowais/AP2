import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SegmentOption<Value extends string> = {
  key: Value;
  label: string;
  count?: number;
};

export function SegmentedControl<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  accessibilityLabel: string;
}) {
  const theme = useTheme();

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={
              option.count === undefined
                ? option.label
                : `${option.label}, ${option.count} ${option.count === 1 ? 'item' : 'items'}`
            }
            onPress={() => onChange(option.key)}
            style={({ pressed }) => [
              styles.segment,
              selected && {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" themeColor={selected ? 'text' : 'textSecondary'}>
              {option.label}
            </ThemedText>
            {option.count !== undefined ? (
              <ThemedText type="caption" themeColor={selected ? 'brand' : 'textSecondary'}>
                {option.count}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 2,
    padding: 3,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radius.sm + 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  pressed: {
    opacity: 0.65,
  },
});
