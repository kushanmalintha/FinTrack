import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { MIN_TOUCH_TARGET, spacing, useTheme } from '@/theme';

export type AlertNotice = { id: number; title: string; body: string };

type Value = { notices: AlertNotice[]; push: (notice: Omit<AlertNotice, 'id'>) => void };

const AlertNoticeContext = createContext<Value>({ notices: [], push: () => {} });

/** In-app budget alerts: always shown, whether or not notifications are allowed (FR-092). */
export function AlertNoticeProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<AlertNotice[]>([]);
  const push = useCallback((notice: Omit<AlertNotice, 'id'>) => {
    setNotices((list) => [...list, { ...notice, id: Date.now() + list.length }]);
  }, []);
  const value = useMemo(() => ({ notices, push }), [notices, push]);

  const dismiss = (id: number) => setNotices((list) => list.filter((n) => n.id !== id));

  return (
    <AlertNoticeContext.Provider value={value}>
      <NoticeBanner notices={notices} onDismiss={dismiss} />
      {children}
    </AlertNoticeContext.Provider>
  );
}

export function useAlertNotices(): Value {
  return useContext(AlertNoticeContext);
}

function NoticeBanner({
  notices,
  onDismiss,
}: {
  notices: AlertNotice[];
  onDismiss: (id: number) => void;
}) {
  const { colors } = useTheme();
  if (notices.length === 0) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite">
      {notices.map((notice) => (
        <Pressable
          key={notice.id}
          accessibilityRole="button"
          accessibilityLabel={`${notice.title}. ${notice.body}`}
          accessibilityHint="Dismisses this alert"
          onPress={() => onDismiss(notice.id)}
          style={[styles.notice, { backgroundColor: colors.warning }]}
        >
          <AppText variant="caption" bold style={{ color: colors.onPrimary }}>
            {notice.title}: {notice.body} Tap to dismiss.
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
