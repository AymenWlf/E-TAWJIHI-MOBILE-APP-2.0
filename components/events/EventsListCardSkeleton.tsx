import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { SkeletonBlock, SKELETON_BG, SKELETON_BG_STRONG, useSkeletonPulse } from '@/components/ui/CardLoadingSkeleton';
import { homeShell } from '@/theme/homeShell';
import { brand, radius, spacing } from '@/theme/tokens';

type Props = {
  isRTL?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Squelette aligné sur la carte événement (titre + résumé, sans inscrits/places). */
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
      </View>

      <View style={styles.cardBody}>
        <View style={styles.copyBlock}>
          <SkeletonBlock style={styles.titleLine} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.titleLineShort} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.summaryLine} pulseStyle={pulseStyle} />
          <SkeletonBlock style={styles.summaryLineShort} pulseStyle={pulseStyle} />
        </View>

        <SkeletonBlock style={styles.metaLine} pulseStyle={pulseStyle} />
        <SkeletonBlock style={styles.softMetaLine} pulseStyle={pulseStyle} />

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
    borderColor: 'rgba(51, 62, 143, 0.1)',
    shadowColor: '#333E8F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    minHeight: 140,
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
    left: spacing.sm + 2,
    right: spacing.sm + 2,
    top: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  rowRtl: { flexDirection: 'row-reverse' },
  kindPill: {
    width: 88,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: SKELETON_BG_STRONG,
  },
  livePill: {
    width: 64,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: SKELETON_BG,
  },
  cardBody: {
    width: '100%',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm + 2,
  },
  copyBlock: { gap: 6 },
  titleLine: {
    width: '92%',
    height: 18,
    borderRadius: 5,
    backgroundColor: SKELETON_BG_STRONG,
  },
  titleLineShort: {
    width: '64%',
    height: 18,
    borderRadius: 5,
    backgroundColor: SKELETON_BG_STRONG,
  },
  summaryLine: {
    width: '100%',
    height: 14,
    borderRadius: 4,
    backgroundColor: SKELETON_BG,
    marginTop: 2,
  },
  summaryLineShort: {
    width: '78%',
    height: 14,
    borderRadius: 4,
    backgroundColor: SKELETON_BG,
  },
  metaLine: {
    width: '88%',
    height: 14,
    borderRadius: 4,
    backgroundColor: SKELETON_BG,
  },
  softMetaLine: {
    width: '56%',
    height: 12,
    borderRadius: 4,
    backgroundColor: SKELETON_BG,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(51, 62, 143, 0.1)',
  },
  detailLink: {
    flex: 1,
    maxWidth: '70%',
    height: 16,
    borderRadius: 4,
    backgroundColor: SKELETON_BG_STRONG,
  },
  detailChevron: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: SKELETON_BG,
  },
});
