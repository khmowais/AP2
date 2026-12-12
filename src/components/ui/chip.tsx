import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  count?: number;
  variant?: 'solid' | 'quiet';
};

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  count,
  variant = 'solid',
}: ChipProps) {
  const theme = useTheme();

  if (variant === 'quiet') {
    const color = selected ? theme.text : theme.textSecondary;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={
          count === undefined ? label : `${label}, ${count} ${count === 1 ? 'item' : 'items'}`
        }
        onPress={onPress}
        style={({ pressed }) => [
          styles.quiet,
          { borderBottomColor: selected ? theme.brand : 'transparent' },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="smallBold" style={{ color }}>
          {label}
        </ThemedText>
        {count !== undefined ? (
          <ThemedText type="caption" themeColor={selected ? 'brand' : 'textSecondary'}>
            {count}
          </ThemedText>
        ) : null}
      </Pressable>
    );
  }

  const textColor = selected ? theme.onBrand : theme.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={
        count === undefined ? label : `${label}, ${count} ${count === 1 ? 'item' : 'items'}`
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.solid,
        {
          backgroundColor: selected ? theme.brand : 'transparent',
          borderColor: selected ? theme.brand : theme.border,
        },
        pressed && styles.pressed,
      ]}>
      {icon ? <Icon name={icon} size={13} color={textColor} /> : null}
      <ThemedText type="small" style={{ color: textColor }}>
        {label}
      </ThemedText>
      {count !== undefined ? (
        <ThemedText type="caption" style={{ color: textColor }}>
          {count}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  solid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
  },
  quiet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    borderBottomWidth: 2,
    paddingHorizontal: 2,
  },
  pressed: {
    opacity: 0.65,
  },
});
