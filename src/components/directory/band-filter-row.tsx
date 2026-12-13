import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Spacing } from '@/constants/theme';
import { formatBandLabel } from '@/domain/capabilities';
import type { Band } from '@/domain/types';

/** Inline band filter shown directly under the search field. */
export function BandFilterRow({
  bands,
  counts,
  total,
  selected,
  onSelect,
}: {
  bands: readonly Band[];
  counts: ReadonlyMap<Band, number>;
  total: number;
  selected: Band | 'all';
  onSelect: (band: Band | 'all') => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={styles.scroll}>
      <Chip
        label="All bands"
        count={total}
        selected={selected === 'all'}
        onPress={() => onSelect('all')}
      />
      {bands.map((band) => (
        <Chip
          key={band}
          label={formatBandLabel(band)}
          count={counts.get(band) ?? 0}
          selected={selected === band}
          onPress={() => onSelect(band)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 48,
  },
  content: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
});
