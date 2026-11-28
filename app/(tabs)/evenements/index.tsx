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
import { platformEventDisplayTitle, platformEventKindBadgeText } from '@/utils/platformEventLocale';

import { DIR_RTL } from '@/utils/layoutDirection';
type TabScope = 'upcoming' | 'live' | 'past';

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
  const [tab, setTab] = useState<TabScope>('upcoming');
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
        <View style={styles.tabsRow}>
          {(['upcoming', 'live', 'past'] as const).map((id) => {
            const active = tab === id;
            return (
              <Pressable
                key={id}
                onPress={() => setTab(id)}
                style={({ pressed }) => [
                  styles.tab,
                  active && styles.tabActive,
                  pressed && !active && { opacity: 0.85 },
                ]}
              >
                {id === 'live' ? (
                  <View style={[styles.tabLiveInner, isRTL && styles.rowRtl]}>
                    <View style={[styles.liveTabBadge, active && styles.liveTabBadgeOnWhite]}>
                      <Text style={styles.liveTabBadgeTxt}>LIVE</Text>
                    </View>
                    <Text style={[styles.tabTxt, active && styles.tabTxtActive, styles.tabTxtLive]} numberOfLines={1}>
                      {t('eventsTabLive')}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.tabTxt, active && styles.tabTxtActive]} numberOfLines={1}>
                    {id === 'upcoming' ? t('eventsTabUpcoming') : t('eventsTabPast')}
                  </Text>
                )}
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
                    <View style={styles.cardImageFade} />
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
                    <View style={[styles.heroTitleWrap, isRTL && styles.heroTitleWrapRtl]}>
                      <Text style={[styles.heroTitle, isRTL && styles.rtl]} numberOfLines={2}>
                        {platformEventDisplayTitle(item, locale)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardBody}>
                    <View style={[styles.chipRow, isRTL && styles.rowRtl]}>
                      <View style={[styles.infoChip, isRTL && styles.rowRtl]}>
                        <FontAwesome name="calendar" size={12} color={brand.primary} />
                        <Text style={[styles.infoChipTxt, isRTL && styles.rtl]} numberOfLines={2}>
                          {formatPlatformEventCardRange(item.startsAt, item.endsAt, locale, item.timezone)}
                        </Text>
                      </View>
                      <View style={[styles.infoChip, styles.infoChipSoft, isRTL && styles.rowRtl]}>
                        <FontAwesome name="clock-o" size={12} color={brand.primary} />
                        <Text style={[styles.infoChipTxt, isRTL && styles.rtl]} numberOfLines={1}>
                          {formatPlatformEventDurationMobile(item.startsAt, item.endsAt, locale)}
                        </Text>
                      </View>
                    </View>

                    {(daysLeftLabel || !item.isPast || item.locationLabel) ? (
                      <View style={styles.statusBlock}>
                        {daysLeftLabel ? (
                          <View style={[styles.statusLine, isRTL && styles.rowRtl]}>
                            <View style={styles.statusIcon}>
                              <FontAwesome name="hourglass-half" size={11} color={brand.primary} />
                            </View>
                            <Text style={[styles.statusTxtPrimary, isRTL && styles.rtl]} numberOfLines={2}>
                              {daysLeftLabel}
                            </Text>
                          </View>
                        ) : null}
                        {!item.isPast ? (
                          <View style={[styles.statusLine, isRTL && styles.rowRtl]}>
                            <View
                              style={[
                                styles.statusIcon,
                                item.registrationOpen !== false ? styles.statusIconOk : styles.statusIconBad,
                              ]}
                            >
                              <FontAwesome
                                name={item.registrationOpen !== false ? 'check' : 'lock'}
                                size={10}
                                color={item.registrationOpen !== false ? '#15803d' : '#be123c'}
                              />
                            </View>
                            <Text
                              style={[
                                styles.statusTxt,
                                item.registrationOpen !== false ? styles.regOpen : styles.regClosed,
                                isRTL && styles.rtl,
                              ]}
                              numberOfLines={1}
                            >
                              {item.registrationOpen !== false ? t('eventsRegOpen') : t('eventsRegClosed')}
                              {locked ? (ar ? ' · مقفل' : ' · Verrouillé') : ''}
                            </Text>
                          </View>
                        ) : null}
                        {item.locationLabel ? (
                          <View style={[styles.statusLine, isRTL && styles.rowRtl]}>
                            <View style={styles.statusIcon}>
                              <FontAwesome name="map-marker" size={12} color={brand.textMuted} />
                            </View>
                            <Text style={[styles.statusTxtMuted, isRTL && styles.rtl]} numberOfLines={2}>
                              {item.locationLabel}
                            </Text>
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
                      </View>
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

                    <View style={[styles.statsRow, isRTL && styles.rowRtl]}>
                      <View style={styles.statCell}>
                        <Text style={styles.statLabel}>{t('eventsRegisteredLabel')}</Text>
                        <Text style={styles.statValue}>
                          {item.showRegistrationCount && typeof item.registrationCount === 'number'
                            ? item.registrationCount
                            : '—'}
                        </Text>
                      </View>
                      <View style={styles.statSep} />
                      <View style={styles.statCell}>
                        <Text style={styles.statLabel}>{t('eventsPlacesLabel')}</Text>
                        <Text style={styles.statValue}>
                          {item.maxSeats != null && item.maxSeats > 0 ? item.maxSeats : '—'}
                        </Text>
                      </View>
                    </View>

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
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    padding: 4,
    borderRadius: radius.full,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: radius.full,
    minWidth: 0,
  },
  tabActive: { backgroundColor: brand.white },
  tabLiveInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    maxWidth: '100%',
  },
  liveTabBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.95)',
  },
  liveTabBadgeOnWhite: {
    backgroundColor: '#dc2626',
  },
  liveTabBadgeTxt: {
    fontSize: 8,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 0.6,
  },
  tabTxt: { color: brand.white, fontWeight: '700', fontSize: fontSize.xs },
  tabTxtActive: { color: brand.primary, fontWeight: '800' },
  tabTxtLive: { flexShrink: 1 },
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
    borderColor: 'rgba(51, 62, 143, 0.12)',
    shadowColor: '#333E8F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 4,
    position: 'relative',
  },
  cardPressed: { opacity: 0.97, transform: [{ scale: 0.992 }] },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    minHeight: 168,
    backgroundColor: brand.chatSurface,
    position: 'relative',
  },
  cardImage: { ...StyleSheet.absoluteFillObject },
  cardImageDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.18)',
  },
  cardImageFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '58%',
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  cardBadgesRow: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    top: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    zIndex: 2,
  },
  badgeTrail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kindPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  kindPillTxt: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  reservedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: 'rgba(51, 62, 143, 0.92)',
  },
  reservedPillTxt: { fontSize: 9, fontWeight: '900', color: '#fff', letterSpacing: 0.6 },
  pastPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  pastPillTxt: { fontSize: 10, fontWeight: '800', color: '#fff' },
  heroTitleWrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    zIndex: 2,
  },
  heroTitleWrapRtl: { alignItems: 'flex-end' },
  heroTitle: {
    fontSize: fontSize.lg,
    fontWeight: '900',
    color: brand.white,
    lineHeight: 26,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cardBody: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
    backgroundColor: brand.white,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoChip: {
    flexGrow: 1,
    flexBasis: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: radius.md,
    backgroundColor: brand.chatSurface,
    borderWidth: 1,
    borderColor: 'rgba(51, 62, 143, 0.1)',
  },
  infoChipSoft: {
    backgroundColor: brand.backgroundSoft,
  },
  infoChipTxt: {
    flex: 1,
    minWidth: 0,
    fontSize: fontSize.xs,
    color: brand.text,
    fontWeight: '700',
    lineHeight: 16,
  },
  statusBlock: {
    gap: 10,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: brand.backgroundSoft,
    borderWidth: 1,
    borderColor: brand.border,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  statusIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.chatSurface,
  },
  statusIconOk: { backgroundColor: 'rgba(21, 128, 61, 0.12)' },
  statusIconBad: { backgroundColor: 'rgba(190, 18, 60, 0.1)' },
  statusTxtPrimary: {
    flex: 1,
    minWidth: 0,
    fontSize: fontSize.sm,
    color: brand.primary,
    fontWeight: '800',
    lineHeight: 20,
  },
  statusTxt: {
    flex: 1,
    minWidth: 0,
    fontSize: fontSize.xs,
    fontWeight: '700',
    lineHeight: 18,
  },
  statusTxtMuted: {
    flex: 1,
    minWidth: 0,
    fontSize: fontSize.xs,
    color: brand.textSecondary,
    fontWeight: '600',
    lineHeight: 18,
  },
  mapsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingVertical: 8,
    paddingHorizontal: 12,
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
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    backgroundColor: brand.chatSurface,
    borderRadius: radius.lg,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statSep: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(51, 62, 143, 0.18)',
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: brand.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: { fontSize: fontSize.md, fontWeight: '900', color: brand.primary, marginTop: 3 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  detailLink: { flex: 1, fontSize: fontSize.sm, fontWeight: '800', color: brand.primary },
  detailChevronWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: spacing.section * 2, gap: spacing.sm },
  emptyTxt: { color: brand.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
});
