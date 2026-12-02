import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventMeetLinkButton } from '@/components/events/EventMeetLinkButton';
import { LiveNowPill } from '@/components/events/LiveNowPill';
import { SidebarMenuIconButton } from '@/components/SidebarMenuIconButton';
import { AppRefreshControl } from '@/components/ui/AppRefreshControl';
import { EventsListSkeleton } from '@/components/events/EventsListSkeleton';
import { LoadErrorState, loadErrorRetryLabel } from '@/components/ui/LoadErrorState';
import { HeroLangSwitch } from '@/components/ui/HeroLangSwitch';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/contexts/AuthContext';
import { useLocale } from '@/contexts/LocaleContext';
import { useSharePreview } from '@/contexts/SharePreviewContext';
import {
  fetchPlatformEvents,
  recordPlatformEventClick,
  recordPlatformEventListingImpressionsBatch,
  type PlatformEventBrief,
  type PlatformEventKind,
} from '@/services/platformEvents';
import { getUserFacingLoadError } from '@/utils/apiError';
import { homeShell } from '@/theme/homeShell';
import { brand, fontSize, radius, spacing } from '@/theme/tokens';
import { platformEventDaysRemainingLabel } from '@/utils/platformEventCountdown';
import { resolvePlatformEventCoverUri } from '@/utils/platformEventCover';
import { formatPlatformEventDurationMobile } from '@/utils/eventDuration';
import { formatPlatformEventCardRange } from '@/utils/platformEventFormat';
import {
  platformEventDisplaySummary,
  platformEventDisplayTitle,
  platformEventKindBadgeText,
} from '@/utils/platformEventLocale';

import { DIR_RTL } from '@/utils/layoutDirection';
type TabScope = 'all' | 'upcoming' | 'live' | 'past';

function kindBadgeColors(kind: PlatformEventKind): { bg: string; text: string } {
  switch (kind) {
    case 'webinar':
      return { bg: 'rgba(79, 70, 229, 0.92)', text: '#fff' };
    case 'live':
      return { bg: 'rgba(225, 29, 72, 0.92)', text: '#fff' };
    case 'orientation':
      return { bg: 'rgba(51, 62, 143, 0.94)', text: '#fff' };
    default:
      return { bg: 'rgba(13, 148, 136, 0.92)', text: '#fff' };
  }
}

export default function EvenementsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const orientationOnly = String(params.kind ?? '').trim().toLowerCase() === 'orientation';
  const kindFilter = useMemo(
    () => (orientationOnly ? ('orientation' as const) : null),
    [orientationOnly],
  );
  const { t, isRTL, locale } = useLocale();
  const ar = locale === 'ar';
  const { presentShare } = useSharePreview();
  const { getValidAccessToken } = useAuth();
  const [tab, setTab] = useState<TabScope>('all');
  const [items, setItems] = useState<PlatformEventBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refreshInFlightRef = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    const token = await getValidAccessToken();
    try {
      const rows = await fetchPlatformEvents(token ?? undefined, tab, {
        throwOnError: true,
        kind: kindFilter,
      });
      setItems(rows);
      recordPlatformEventListingImpressionsBatch(rows);
    } catch (e) {
      setItems([]);
      setLoadError(getUserFacingLoadError(e, t, { context: 'events' }));
    }
  }, [getValidAccessToken, tab, t, kindFilter]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void (async () => {
      await load();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="light" backgroundColor={brand.primary} />
      <View style={styles.hero}>
        <View style={[styles.heroTop, isRTL && styles.rowRtl]}>
          <SidebarMenuIconButton color={brand.white} />
          <View style={styles.heroTitles}>
            <Text style={[styles.heroTitle, isRTL && styles.rtl]}>
              {orientationOnly ? t('orientationSessionsTitle') : t('eventsAgendaTitle')}
            </Text>
          </View>
          <HeroLangSwitch />
        </View>
        <View style={[styles.tabsRow, isRTL && styles.rowRtl]}>
          {(['all', 'upcoming', 'live', 'past'] as const).map((id) => {
            const active = tab === id;
            const label =
              id === 'all'
                ? t('eventsTabAll')
                : id === 'upcoming'
                  ? t('eventsTabUpcoming')
                  : id === 'past'
                    ? t('eventsTabPast')
                    : t('eventsTabLive');
            return (
              <Pressable
                key={id}
                onPress={() => setTab(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.tab,
                  active && styles.tabActive,
                  id === 'live' && active && styles.tabActiveLive,
                  pressed && !active && { opacity: 0.88 },
                ]}
              >
                <View style={[styles.tabInner, isRTL && styles.rowRtl]}>
                  {id === 'live' ? (
                    <View style={[styles.liveDot, active && styles.liveDotOnActive]} />
                  ) : null}
                  <Text
                    style={[
                      styles.tabTxt,
                      active && styles.tabTxtActive,
                      id === 'live' && active && styles.tabTxtActiveLive,
                      isRTL && styles.rtl,
                    ]}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.body}>
        {loading ? (
          <ScrollView
            style={styles.bodyFill}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
            <EventsListSkeleton count={3} isRTL={isRTL} />
          </ScrollView>
        ) : loadError ? (
          <ScrollView
            style={styles.bodyFill}
            contentContainerStyle={styles.centerGrow}
            keyboardShouldPersistTaps="handled"
            refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
            <LoadErrorState
              message={loadError}
              onRetry={() => void load()}
              retryLabel={loadErrorRetryLabel(t)}
              isRTL={isRTL}
            />
          </ScrollView>
        ) : (
          <View style={styles.listRegionInner}>
            <FlatList
              data={items}
              keyExtractor={(item) => `ev-${item.id}`}
              style={[styles.bodyFill, isRTL ? DIR_RTL : undefined]}
              contentContainerStyle={styles.list}
              refreshControl={
                <AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
              renderItem={({ item }) => {
              const coverUri = resolvePlatformEventCoverUri(item);
              const kColors = kindBadgeColors(item.kind);
              const title = platformEventDisplayTitle(item, locale);
              const summary = platformEventDisplaySummary(item, locale);
              const daysLeftLabel = !item.isPast
                ? platformEventDaysRemainingLabel(locale, {
                    startsAt: item.startsAt,
                    endsAt: item.endsAt,
                    isPast: item.isPast,
                  })
                : null;
              const reserved = item.accessRestricted === true || item.requiresTawjihPlus === true;
              const locked = item.accessLocked === true;
              return (
                <Pressable
                  style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                  onPress={() => {
                    void recordPlatformEventClick(item.id, 'listing');
                    router.push(`/evenements/${item.id}` as never);
                  }}
                >
                  <View style={styles.cardImageWrap}>
                    <Image source={{ uri: coverUri }} style={styles.cardImage} resizeMode="cover" />
                    <View style={styles.cardImageDim} />
                    <View style={[styles.cardBadgesRow, isRTL && styles.rowRtl]}>
                      <View style={[styles.kindPill, { backgroundColor: kColors.bg }]}>
                        <Text style={[styles.kindPillTxt, { color: kColors.text }]}>
                          {platformEventKindBadgeText(t, item.kind, locale)}
                        </Text>
                      </View>
                      <View style={[styles.badgeTrail, isRTL && styles.rowRtl]}>
                        {reserved ? (
                          <View style={styles.reservedPill}>
                            <FontAwesome name="star" size={9} color="#fff" />
                            <Text style={styles.reservedPillTxt}>PLUS</Text>
                          </View>
                        ) : null}
                        {item.isLiveNow ? (
                          <LiveNowPill label={t('eventsLiveNow')} isRTL={isRTL} />
                        ) : item.isPast ? (
                          <View style={styles.pastPill}>
                            <Text style={styles.pastPillTxt}>{t('eventsPastBadge')}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  <View style={styles.cardBody}>
                    <View style={styles.copyBlock}>
                      <Text style={[styles.cardTitle, isRTL && styles.rtl]} numberOfLines={2}>
                        {title}
                      </Text>
                      {summary ? (
                        <Text style={[styles.cardSummary, isRTL && styles.rtl]} numberOfLines={3}>
                          {summary}
                        </Text>
                      ) : null}
                    </View>

                    <View style={[styles.metaRow, isRTL && styles.rowRtl]}>
                      <View style={[styles.metaItem, isRTL && styles.rowRtl]}>
                        <FontAwesome name="calendar" size={12} color={brand.primary} />
                        <Text style={[styles.metaTxt, isRTL && styles.rtl]} numberOfLines={2}>
                          {formatPlatformEventCardRange(item.startsAt, item.endsAt, locale, item.timezone)}
                        </Text>
                      </View>
                      <View style={styles.metaDot} />
                      <View style={[styles.metaItem, isRTL && styles.rowRtl]}>
                        <FontAwesome name="clock-o" size={12} color={brand.primary} />
                        <Text style={[styles.metaTxt, isRTL && styles.rtl]} numberOfLines={1}>
                          {formatPlatformEventDurationMobile(item.startsAt, item.endsAt, locale)}
                        </Text>
                      </View>
                    </View>

                    {(daysLeftLabel || !item.isPast || item.locationLabel) ? (
                      <View style={[styles.softMeta, isRTL && styles.rowRtl]}>
                        {daysLeftLabel ? (
                          <Text style={[styles.softMetaPrimary, isRTL && styles.rtl]} numberOfLines={1}>
                            {daysLeftLabel}
                          </Text>
                        ) : null}
                        {!item.isPast ? (
                          <Text
                            style={[
                              styles.softMetaStatus,
                              item.registrationOpen !== false ? styles.regOpen : styles.regClosed,
                              isRTL && styles.rtl,
                            ]}
                            numberOfLines={1}
                          >
                            {item.registrationOpen !== false ? t('eventsRegOpen') : t('eventsRegClosed')}
                            {locked ? (ar ? ' · مقفل' : ' · Verrouillé') : ''}
                          </Text>
                        ) : null}
                        {item.locationLabel ? (
                          <Text style={[styles.softMetaMuted, isRTL && styles.rtl]} numberOfLines={1}>
                            {item.locationLabel}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    {item.kind === 'event' && item.locationMapsUrl ? (
                      <Pressable
                        onPress={async () => {
                          const u = item.locationMapsUrl?.trim();
                          if (!u) return;
                          const href = /^https?:\/\//i.test(u) ? u : `https://${u}`;
                          try {
                            await Linking.openURL(href);
                          } catch {
                            /* ignore */
                          }
                        }}
                        style={({ pressed }) => [
                          styles.mapsChip,
                          isRTL && styles.rowRtl,
                          pressed && { opacity: 0.88 },
                        ]}
                        accessibilityRole="link"
                        accessibilityLabel={t('eventsMapsLink')}
                      >
                        <FontAwesome name="map" size={12} color={brand.emerald} />
                        <Text style={[styles.mapsChipTxt, isRTL && styles.rtl]}>{t('eventsMapsLink')}</Text>
                        <FontAwesome name="external-link" size={11} color={brand.emerald} />
                      </Pressable>
                    ) : null}

                    <EventMeetLinkButton
                      onlineUrl={item.onlineUrl}
                      connectionLinkPending={item.connectionLinkPending}
                      onlineLinkAvailableAt={item.onlineLinkAvailableAt}
                      isRTL={isRTL}
                      joinLabel={t('eventsMeetJoin')}
                      pendingLabel={t('eventsMeetPending')}
                      onBecameAvailable={() => {
                        void load();
                      }}
                    />

                    <View style={[styles.cardFooter, isRTL && styles.rowRtl]}>
                      <Text style={[styles.detailLink, isRTL && styles.rtl]}>{t('eventsOpenDetail')}</Text>
                      <View style={styles.detailChevronWrap}>
                        <FontAwesome name={isRTL ? 'angle-left' : 'angle-right'} size={16} color={brand.white} />
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            }}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <FontAwesome name="calendar-o" size={32} color={brand.primary} />
                  <Text style={styles.emptyTxt}>
                    {tab === 'live' ? t('eventsEmptyLive') : t('eventsEmpty')}
                  </Text>
                </View>
              }
            />
            {refreshing ? (
              <View style={styles.refreshOverlay} pointerEvents="none">
                <View style={[styles.refreshOverlayInner, isRTL && styles.refreshOverlayInnerRtl]}>
                  <ActivityIndicator size="large" color={brand.primary} />
                  <Text style={styles.refreshOverlayTxt}>{t('eventsRefreshing')}</Text>
                </View>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.primary },
  body: { flex: 1, backgroundColor: brand.backgroundSoft },
  bodyFill: { flex: 1 },
  centerGrow: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  listRegionInner: { flex: 1, position: 'relative' },
  refreshOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: spacing.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    zIndex: 8,
  },
  refreshOverlayInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
  },
  refreshOverlayInnerRtl: {
    flexDirection: 'row-reverse',
  },
  refreshOverlayTxt: {
    color: brand.primary,
    fontSize: fontSize.sm,
    fontWeight: '800',
  },
  rowRtl: { flexDirection: 'row-reverse' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  hero: {
    backgroundColor: brand.primary,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroTitles: { flex: 1, minWidth: 0 },
  heroTitle: { color: brand.white, fontSize: fontSize.xl, fontWeight: '900' },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    padding: 5,
    borderRadius: radius.lg,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    minWidth: 0,
    minHeight: 44,
  },
  tabActive: {
    backgroundColor: brand.white,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  tabActiveLive: {
    backgroundColor: '#fff1f2',
  },
  tabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    maxWidth: '100%',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#fecaca',
  },
  liveDotOnActive: {
    backgroundColor: '#dc2626',
  },
  tabTxt: {
    color: 'rgba(255,255,255,0.92)',
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',
    flexShrink: 1,
  },
  tabTxtActive: {
    color: brand.primary,
    fontWeight: '800',
  },
  tabTxtActiveLive: {
    color: '#be123c',
  },
  list: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: spacing.section * 2,
    gap: spacing.lg,
  },
  card: {
    backgroundColor: homeShell.card,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(51, 62, 143, 0.1)',
    shadowColor: '#333E8F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  cardPressed: { opacity: 0.97, transform: [{ scale: 0.992 }] },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    minHeight: 140,
    backgroundColor: brand.chatSurface,
    position: 'relative',
  },
  cardImage: { ...StyleSheet.absoluteFillObject },
  cardImageDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.12)',
  },
  cardBadgesRow: {
    position: 'absolute',
    left: spacing.sm + 2,
    right: spacing.sm + 2,
    top: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    zIndex: 2,
  },
  badgeTrail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kindPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  kindPillTxt: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  reservedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(51, 62, 143, 0.92)',
  },
  reservedPillTxt: { fontSize: 9, fontWeight: '900', color: '#fff', letterSpacing: 0.6 },
  pastPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  pastPillTxt: { fontSize: 10, fontWeight: '800', color: '#fff' },
  cardBody: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm + 2,
    backgroundColor: brand.white,
  },
  copyBlock: { gap: 6 },
  cardTitle: {
    fontSize: fontSize.md + 1,
    fontWeight: '900',
    color: brand.text,
    lineHeight: 24,
  },
  cardSummary: {
    fontSize: fontSize.sm,
    color: brand.textSecondary,
    fontWeight: '500',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(51, 62, 143, 0.28)',
  },
  metaTxt: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: fontSize.xs,
    color: brand.text,
    fontWeight: '700',
    lineHeight: 16,
  },
  softMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  softMetaPrimary: {
    fontSize: fontSize.xs,
    color: brand.primary,
    fontWeight: '800',
  },
  softMetaStatus: {
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  softMetaMuted: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    fontWeight: '600',
    flexShrink: 1,
  },
  mapsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: radius.full,
    backgroundColor: 'rgba(4, 120, 87, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(4, 120, 87, 0.22)',
  },
  mapsChipTxt: {
    fontSize: fontSize.xs,
    fontWeight: '800',
    color: brand.emerald,
  },
  regOpen: { color: '#15803d' },
  regClosed: { color: '#be123c' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(51, 62, 143, 0.1)',
  },
  detailLink: { flex: 1, fontSize: fontSize.sm, fontWeight: '800', color: brand.primary },
  detailChevronWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: spacing.section * 2, gap: spacing.sm },
  emptyTxt: { color: brand.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
});
