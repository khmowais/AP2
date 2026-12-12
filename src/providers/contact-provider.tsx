import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContactActions } from '@/components/contact/contact-actions';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import type { Operator } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

type ContactContextValue = {
  openContact: (operator: Operator) => void;
  closeContact: () => void;
};

const ContactContext = createContext<ContactContextValue | null>(null);

/** Global contact sheet so rows, map sheets and detail screens share one flow. */
export function ContactProvider({ children }: PropsWithChildren) {
  const [operator, setOperator] = useState<Operator | null>(null);
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const openContact = useCallback((nextOperator: Operator) => {
    if (!nextOperator.phone) return;
    setOperator(nextOperator);
  }, []);

  const closeContact = useCallback(() => setOperator(null), []);

  const value = useMemo(
    () => ({ openContact, closeContact }),
    [openContact, closeContact],
  );

  return (
    <ContactContext value={value}>
      {children}
      <Modal
        visible={operator !== null}
        transparent
        animationType="slide"
        onRequestClose={closeContact}
        accessibilityViewIsModal>
        <View style={styles.modal}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close contact options"
            onPress={closeContact}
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
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
            {operator ? (
              <>
                <View style={styles.header}>
                  <View style={styles.titleGroup}>
                    <ThemedText type="code" themeColor="brand" style={styles.callsign}>
                      {operator.callsign}
                    </ThemedText>
                    <ThemedText type="subheading">{operator.name}</ThemedText>
                    <ThemedText type="caption" themeColor="textSecondary">
                      {operator.city}
                      {operator.region ? `, ${operator.region}` : ''}
                    </ThemedText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close contact options"
                    hitSlop={10}
                    onPress={closeContact}
                    style={({ pressed }) => pressed && styles.pressed}>
                    <Icon name="close" size={20} color={theme.textSecondary} />
                  </Pressable>
                </View>
                <ContactActions operator={operator} />
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </ContactContext>
  );
}

export function useContact(): ContactContextValue {
  const context = useContext(ContactContext);
  if (!context) {
    throw new Error('useContact must be used inside ContactProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.36)',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: 6,
    gap: Spacing.three,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  titleGroup: {
    flex: 1,
    gap: 2,
  },
  callsign: {
    fontSize: 18,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});
