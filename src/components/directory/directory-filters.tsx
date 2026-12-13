import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type DirectoryFilterOption<Value extends string> = {
  key: Value;
  label: string;
  count: number;
};

type DirectoryFiltersProps<Region extends string> = {
  visible: boolean;
  onClose: () => void;
  resultCount: number;
  regions: readonly DirectoryFilterOption<Region | 'Overseas'>[];
  regionFilter: 'all' | 'Overseas' | Region;
  onRegionChange: (value: 'all' | 'Overseas' | Region) => void;
  onClear: () => void;
};

/**
 * Region sheet for the Callsigns tab. Band filtering deliberately lives inline
 * under the search field so it is one tap away instead of hidden in a modal.
 */
export function DirectoryFilters<Region extends string>({
  visible,
  onClose,
  resultCount,
  regions,
  regionFilter,
  onRegionChange,
  onClear,
}: DirectoryFiltersProps<Region>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      accessibilityViewIsModal>
      <View style={styles.modalRoot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close filters"
          onPress={onClose}
          style={styles.backdrop}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom, Spacing.three),
            },
          ]}>
          <View style={styles.header}>
            <ThemedText type="subheading" accessibilityRole="header">
              Filter callsigns
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              onPress={onClose}
              style={({ pressed }) => [
                styles.close,
                { backgroundColor: theme.backgroundElement },
                pressed && styles.pressed,
              ]}>
              <Icon name="close" size={22} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}>
            <View style={styles.section}>
              <ThemedText type="label" themeColor="textSecondary">
                Region
              </ThemedText>
              <View style={styles.options}>
                <Chip
                  label="All regions"
                  selected={regionFilter === 'all'}
                  onPress={() => onRegionChange('all')}
                />
                {regions.map((region) => (
                  <Chip
                    key={region.key}
                    label={region.label}
                    count={region.count}
                    selected={regionFilter === region.key}
                    onPress={() => onRegionChange(region.key)}
                  />
                ))}
              </View>
            </View>

            <ThemedText type="caption" themeColor="textSecondary">
              Tip: use the band chips under the search field to narrow by band.
            </ThemedText>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Button
              label={`Show ${resultCount} result${resultCount === 1 ? '' : 's'}`}
              onPress={onClose}
            />
            <Button label="Clear all filters" variant="ghost" onPress={onClear} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '88%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  section: {
    gap: Spacing.two,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  footer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
});
