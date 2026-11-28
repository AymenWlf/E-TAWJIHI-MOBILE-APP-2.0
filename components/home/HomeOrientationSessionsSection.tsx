import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { LiveNowPill } from '@/components/events/LiveNowPill';
import { HomeFeedHorizontalScroll } from '@/components/home/HomeFeedHorizontalScroll';
import { HomeFeedSection, homeFeedCardShadow } from '@/components/home/HomeFeedSection';
import { SkeletonBlock, useSkeletonPulse } from '@/components/ui/CardLoadingSkeleton';
import { Text } from '@/components/ui/Text';
import { useLocale } from '@/contexts/LocaleContext';
import type { PlatformEventBrief } from '@/services/platformEvents';
import { brand, fontSize, radius, spacing } from '@/theme/tokens';
import { resolvePlatformEventCoverUri } from '@/utils/platformEventCover';
import { formatPlatformEventCardRange } from '@/utils/platformEventFormat';
import { platformEventDisplayTitle } from '@/utils/platformEventLocale';

const CARD_W = 220;
const CARD_H = 148;

type Props = {
  width: number;
  items: PlatformEventBrief[];
  loading?: boolean;
  onPressSession: (item: PlatformEventBrief) => void;
  onSeeMore: () => void;
};

export function HomeOrientationSessionsSection({
  width,
  items,
  loading,
  onPressSession,
  onSeeMore,
}: Props) {
  const { t, isRTL, locale } = useLocale();
  const pulseStyle = useSkeletonPulse();
  const preview = items.slice(0, 8);

  if (!loading && preview.length === 0) {
    return null;
  }

  return (
    <HomeFeedSection
      width={width}
      title={t('orientationSessionsHomeTitle')}
      subtitle={t('eventsKindOrientation')}
      accessibilityLabel={t('orientationSessionsHomeTitle')}
      onSeeMore={onSeeMore}
      seeMoreLabel={t('orientationSessionsHomeSeeAll')}
    >
      {loading ? (
        <HomeFeedHorizontalScroll isRTL={isRTL}>
          {[0, 1, 2].map((i) => (
            <View
              key={`sk-or-${i}`}
              style={[styles.card, homeFeedCardShadow, i < 2 && styles.cardGap]}
            >
              <SkeletonBlock style={styles.skImage} pulseStyle={pulseStyle} />
              <View style={styles.body}>
                <SkeletonBlock style={styles.skTitle} pulseStyle={pulseStyle} />
                <SkeletonBlock style={styles.skMeta} pulseStyle={pulseStyle} />
              </View>
            </View>
          ))}
        </HomeFeedHorizontalScroll>
      ) : (
        <HomeFeedHorizontalScroll isRTL={isRTL}>
          {preview.map((item, index) => {
            const title = platformEventDisplayTitle(item, locale);
            const coverUri = resolvePlatformEventCoverUri(item);
            const range = formatPlatformEventCardRange(
              item.startsAt,
              item.endsAt,
              locale,
              item.timezone,
            );
            const locked = item.accessLocked === true;
            return (
              <Pressable
                key={`or-${item.id}`}
                onPress={() => onPressSession(item)}
                style={({ pressed }) => [
                  styles.card,
                  homeFeedCardShadow,
                  index < preview.length - 1 && styles.cardGap,
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={styles.imageWrap}>
                  <Image source={{ uri: coverUri }} style={styles.image} resizeMode="cover" />
                  <View style={styles.scrim} />
                  <View style={[styles.badges, isRTL && styles.rowRtl]}>
                    {item.isLiveNow ? (
                      <LiveNowPill label={t('eventsLiveNow')} isRTL={isRTL} />
                    ) : (
                      <View style={styles.kindPill}>
                        <Text style={styles.kindPillTxt}>{t('eventsKindOrientation')}</Text>
                      </View>
                    )}
                    {locked ? (
                      <View style={styles.lockPill}>
                        <FontAwesome name="lock" size={10} color="#fff" />
                      </View>
                    ) : null}
                  </View>
                </View>
                <View style={styles.body}>
                  <Text style={[styles.title, isRTL && styles.rtl]} numberOfLines={2}>
                    {title}
                  </Text>
                  <Text style={[styles.meta, isRTL && styles.rtl]} numberOfLines={1}>
                    {range}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </HomeFeedHorizontalScroll>
      )}
    </HomeFeedSection>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: radius.lg,
    backgroundColor: brand.white,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.border,
  },
  cardGap: { marginEnd: spacing.md },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },
  imageWrap: { height: 84, position: 'relative' },
  image: { width: '100%', height: '100%' },
  skImage: { height: 84, width: '100%', backgroundColor: brand.borderLight },
  skTitle: { height: 14, width: '80%', borderRadius: 4, backgroundColor: brand.borderLight },
  skMeta: { height: 12, width: '55%', borderRadius: 4, backgroundColor: brand.borderLight },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.22)',
  },
  badges: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowRtl: { flexDirection: 'row-reverse' },
  kindPill: {
    backgroundColor: brand.primary,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  kindPillTxt: { color: '#fff', fontSize: 10, fontWeight: '800' },
  lockPill: {
    marginStart: 'auto',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15,23,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, gap: 6 },
  title: { fontSize: fontSize.sm, fontWeight: '800', color: brand.text, lineHeight: 18 },
  meta: { fontSize: 11, color: brand.textMuted, fontWeight: '600' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
