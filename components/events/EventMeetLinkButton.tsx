import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { brand, fontSize, radius, spacing } from '@/theme/tokens';
import { formatMeetCountdown, msUntilIso } from '@/utils/meetLinkCountdown';

type Props = {
  onlineUrl?: string | null;
  connectionLinkPending?: boolean;
  onlineLinkAvailableAt?: string | null;
  isRTL?: boolean;
  joinLabel: string;
  pendingLabel: string;
  /** Quand le délai est écoulé côté client, recharger la liste pour récupérer l’URL. */
  onBecameAvailable?: () => void;
};

export function EventMeetLinkButton({
  onlineUrl,
  connectionLinkPending,
  onlineLinkAvailableAt,
  isRTL,
  joinLabel,
  pendingLabel,
  onBecameAvailable,
}: Props) {
  const url = typeof onlineUrl === 'string' && onlineUrl.trim() !== '' ? onlineUrl.trim() : null;
  const show = Boolean(url) || connectionLinkPending === true;
  const [remainMs, setRemainMs] = useState(() => msUntilIso(onlineLinkAvailableAt));
  const onReadyRef = useRef(onBecameAvailable);
  onReadyRef.current = onBecameAvailable;

  useEffect(() => {
    if (!connectionLinkPending || !onlineLinkAvailableAt) {
      setRemainMs(0);
      return;
    }
    let notified = false;
    const tick = () => {
      const next = msUntilIso(onlineLinkAvailableAt);
      setRemainMs(next);
      if (next <= 0 && !notified) {
        notified = true;
        onReadyRef.current?.();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [connectionLinkPending, onlineLinkAvailableAt]);

  if (!show) return null;

  const locked = !url;
  const countdown = locked && remainMs > 0 ? formatMeetCountdown(remainMs) : null;

  const openMeet = async () => {
    if (!url) return;
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    try {
      await Linking.openURL(href);
    } catch {
      /* ignore */
    }
  };

  return (
    <Pressable
      onPress={() => {
        if (!locked) void openMeet();
      }}
      disabled={locked}
      style={({ pressed }) => [
        styles.btn,
        locked ? styles.btnLocked : styles.btnActive,
        isRTL && styles.rowRtl,
        !locked && pressed && { opacity: 0.9 },
      ]}
      accessibilityRole={locked ? 'text' : 'link'}
      accessibilityLabel={locked ? `${pendingLabel}${countdown ? ` ${countdown}` : ''}` : joinLabel}
      accessibilityState={{ disabled: locked }}
    >
      <View style={[styles.iconWrap, locked ? styles.iconWrapLocked : styles.iconWrapActive]}>
        <FontAwesome name={locked ? 'lock' : 'video-camera'} size={13} color={locked ? '#64748b' : '#fff'} />
      </View>
      <View style={styles.txtCol}>
        <Text style={[styles.title, locked && styles.titleLocked, isRTL && styles.rtl]} numberOfLines={1}>
          {locked ? pendingLabel : joinLabel}
        </Text>
        {countdown ? (
          <Text style={[styles.countdown, isRTL && styles.rtl]} numberOfLines={1}>
            {countdown}
          </Text>
        ) : null}
      </View>
      {!locked ? <FontAwesome name="external-link" size={12} color="#fff" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  btnActive: {
    backgroundColor: brand.primary,
    borderColor: brand.primary,
  },
  btnLocked: {
    backgroundColor: '#f1f5f9',
    borderColor: 'rgba(15, 23, 42, 0.08)',
  },
  rowRtl: { flexDirection: 'row-reverse' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  iconWrapLocked: { backgroundColor: 'rgba(100, 116, 139, 0.12)' },
  txtCol: { flex: 1, minWidth: 0 },
  title: {
    fontSize: fontSize.sm,
    fontWeight: '800',
    color: '#fff',
  },
  titleLocked: { color: '#64748b' },
  countdown: {
    marginTop: 1,
    fontSize: fontSize.xs,
    fontWeight: '800',
    color: brand.primary,
    fontVariant: ['tabular-nums'],
  },
});
