import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { SkeletonBlock, SKELETON_BG, SKELETON_BG_STRONG, useSkeletonPulse } from '@/components/ui/CardLoadingSkeleton';
import { homeShell } from '@/theme/homeShell';
import { brand, radius, spacing } from '@/theme/tokens';

type Props = {
  isRTL?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Squelette aligné sur la carte événement redesignée. */
export function EventsListCardSkeleton({ isRTL = false, style }: Props) {
  const pulseStyle = useSkeletonPulse();

  return (
    <View style={[styles.card, style]}>
      <View style={styles.cardImageWrap}>
        <SkeletonBlock style={styles.cardImage} pulseStyle={pulseStyle} />
        <View style={[styles.cardBadgesRow, isRTL && styles.rowRtl]}>
          <SkeletonBlock style={styles.kindPill} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.livePill} pulseStyle={pulseStyle} />
        </View>
        <View style={styles.heroTitleWrap}>
          <SkeletonBlock style={styles.heroTitle} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.heroTitleShort} pulseStyle={pulseStyle} />
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={[styles.chipRow, isRTL && styles.rowRtl]}>
          <SkeletonBlock style={styles.infoChip} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.infoChip} pulseStyle={pulseStyle} />
        </View>

        <View style={styles.statusBlock}>
          <SkeletonBlock style={styles.statusLine} pulseStyle={pulseStyle} />
          <SkeletonBlock style={[styles.statusLine, styles.statusLineShort]} pulseStyle={pulseStyle} />
        </View>

        <View style={[styles.statsRow, isRTL && styles.rowRtl]}>
          <View style={styles.statCell}>
            <SkeletonBlock style={styles.statLabel} pulseStyle={pulseStyle} />
            <SkeletonBlock style={styles.statValue} pulseStyle={pulseStyle} />
          </View>
          <View style={styles.statSep} />
          <View style={styles.statCell}>
            <SkeletonBlock style={styles.statLabel} pulseStyle={pulseStyle} />
            <SkeletonBlock style={styles.statValue} pulseStyle={pulseStyle} />
          </View>
        </View>

        <View style={[styles.cardFooter, isRTL && styles.rowRtl]}>
          <SkeletonBlock style={styles.detailLink} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.detailChevron} pulseStyle={pulseStyle} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    alignSelf: 'stretch',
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
  },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    minHeight: 168,
    backgroundColor: brand.chatSurface,
    position: 'relative',
    overflow: 'hidden',
  },
  cardImage: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: SKELETON_BG,
  },
  cardBadgesRow: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    top: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  rowRtl: { flexDirection: 'row-reverse' },
  kindPill: {
    width: 88,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: SKELETON_BG_STRONG,
  },
  livePill: {
    width: 64,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: SKELETON_BG,
  },
  heroTitleWrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    gap: 8,
    zIndex: 2,
  },
  heroTitle: {
    width: '88%',
    height: 20,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  heroTitleShort: {
    width: '55%',
    height: 18,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  cardBody: {
    width: '100%',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  infoChip: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: SKELETON_BG,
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
    width: '100%',
    height: 16,
    borderRadius: 4,
    backgroundColor: SKELETON_BG_STRONG,
  },
  statusLineShort: { width: '70%' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    backgroundColor: brand.chatSurface,
    borderRadius: radius.lg,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 6 },
  statSep: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(51, 62, 143, 0.18)',
  },
  statLabel: {
    width: 64,
    height: 10,
    borderRadius: 3,
    backgroundColor: SKELETON_BG,
  },
  statValue: {
    width: 36,
    height: 18,
    borderRadius: 4,
    backgroundColor: SKELETON_BG_STRONG,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailLink: {
    flex: 1,
    maxWidth: '70%',
    height: 16,
    borderRadius: 4,
    backgroundColor: SKELETON_BG_STRONG,
  },
  detailChevron: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: SKELETON_BG,
  },
});
