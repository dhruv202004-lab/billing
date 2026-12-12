import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LOGO_IMAGE = require('../../assets/icon.png');
const WAVE_TOP_IMAGE = require('../../assets/splash-wave-top.png');
const WAVE_BOTTOM_IMAGE = require('../../assets/splash-wave-bottom.png');
const LOADER_RING_IMAGE = require('../../assets/splash-loader.png');

const TOP_WAVE_ASPECT = 340 / 240;
const BOTTOM_WAVE_ASPECT = 768 / 189;

const FEATURE_ITEMS = [
  {
    key: 'pdf',
    label: 'PDF Bill',
    type: 'pdf',
    color: '#0284C7',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp\nShare',
    type: 'icon',
    iconName: 'whatsapp',
    color: '#22C55E',
  },
  {
    key: 'cloud',
    label: 'Cloud\nStorage',
    type: 'icon',
    iconName: 'cloud-upload-outline',
    color: '#0284C7',
  },
  {
    key: 'secure',
    label: 'Secure &\nReliable',
    type: 'icon',
    iconName: 'shield-check-outline',
    color: '#6366F1',
  },
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function PdfBadgeIcon({ size }) {
  const strokeWidth = Math.max(1.5, size * 0.075);
  const badgeFontSize = Math.max(7, Math.round(size * 0.25));
  return (
    <View
      style={[
        styles.pdfDoc,
        {
          width: size * 0.78,
          height: size * 0.92,
          borderRadius: Math.max(3, size * 0.12),
          borderWidth: strokeWidth,
        },
      ]}
    >
      <View
        style={[
          styles.pdfFold,
          {
            width: size * 0.24,
            height: size * 0.24,
            borderBottomWidth: strokeWidth,
            borderLeftWidth: strokeWidth,
          },
        ]}
      />
      <View
        style={[
          styles.pdfPill,
          {
            paddingHorizontal: Math.max(3, size * 0.1),
            paddingVertical: Math.max(1, size * 0.04),
            borderRadius: Math.max(2, size * 0.08),
          },
        ]}
      >
        <Text
          style={[styles.pdfPillText, { fontSize: badgeFontSize }]}
          allowFontScaling={false}
        >
          PDF
        </Text>
      </View>
    </View>
  );
}

/**
 * Responsive Smart Bill launch splash overlay preserving the brand layout,
 * safe areas, gradient waves, feature cards, and a 60 FPS rotating loader ring.
 */
export default function SmartBillSplash({ isLoading = true, onReadyToDisplay }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const spinAnim = useRef(new Animated.Value(0)).current;
  const loopAnimRef = useRef(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      }
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!isLoading || reduceMotion) {
      loopAnimRef.current?.stop();
      loopAnimRef.current = null;
      spinAnim.stopAnimation();
      return undefined;
    }

    spinAnim.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 950,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loopAnimRef.current = loop;
    loop.start();

    return () => {
      loop.stop();
      loopAnimRef.current = null;
      spinAnim.stopAnimation();
    };
  }, [isLoading, reduceMotion, spinAnim]);

  const spinInterpolation = useMemo(
    () =>
      spinAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
      }),
    [spinAnim]
  );

  const metrics = useMemo(() => {
    const safeW = Math.max(240, width - insets.left - insets.right);
    const safeH = Math.max(320, height - insets.top - insets.bottom);
    const isLandscape = width > height;
    const isNarrow = safeW < 330;
    const isVeryShort = safeH < 620;

    // Proportional scale tuned for small (360x640), medium (390x844), and large phones/tablets
    const scale = clamp(Math.min(safeW / 390, safeH / 760), 0.68, 1.25);
    const contentMaxWidth = Math.min(safeW, 480);
    const horizontalPadding = clamp(Math.round(safeW * 0.05), 14, 28);

    const topWaveWidth = clamp(Math.round(width * (isLandscape ? 0.24 : 0.48)), 110, 300);
    const topWaveHeight = Math.round(topWaveWidth / TOP_WAVE_ASPECT);

    const bottomWaveWidth = width;
    const bottomWaveHeight = clamp(
      Math.round(bottomWaveWidth / BOTTOM_WAVE_ASPECT),
      56,
      isLandscape ? 78 : Math.round(height * 0.16)
    );

    const logoBoxSize = clamp(Math.round(168 * scale), 96, 210);
    const titleSize = clamp(Math.round(40 * scale), 26, 48);
    const taglineSize = clamp(Math.round(16 * scale), 12, 19);
    const subtitleSize = clamp(Math.round(13.5 * scale), 10.5, 16);

    const cardGap = isNarrow ? 8 : clamp(Math.round(9 * scale), 6, 14);
    const cardPaddingV = clamp(Math.round(13 * scale), 8, 18);
    const cardPaddingH = isNarrow ? 8 : clamp(Math.round(5 * scale), 4, 10);
    const cardRadius = clamp(Math.round(14 * scale), 10, 18);
    const cardIconSize = clamp(Math.round(30 * scale), 22, 36);
    const cardLabelSize = clamp(Math.round(11.5 * scale), 9.5, 13.5);

    const loaderSize = clamp(Math.round(48 * scale), 34, 58);

    const verticalGapSm = clamp(Math.round(8 * scale), 3, 12);
    const verticalGapMd = clamp(Math.round((isVeryShort ? 12 : 16) * scale), 7, 24);
    const verticalGapLg = clamp(Math.round((isVeryShort ? 16 : 26) * scale), 10, 36);

    const safeTopPad = Math.max(insets.top, 12) + Math.round(topWaveHeight * 0.18);
    const safeBottomPad = Math.max(insets.bottom, 12) + Math.round(bottomWaveHeight * 0.72);

    return {
      isNarrow,
      isVeryShort,
      isLandscape,
      contentMaxWidth,
      horizontalPadding,
      topWaveWidth,
      topWaveHeight,
      bottomWaveWidth,
      bottomWaveHeight,
      logoBoxSize,
      titleSize,
      taglineSize,
      subtitleSize,
      cardGap,
      cardPaddingV,
      cardPaddingH,
      cardRadius,
      cardIconSize,
      cardLabelSize,
      loaderSize,
      verticalGapSm,
      verticalGapMd,
      verticalGapLg,
      safeTopPad,
      safeBottomPad,
    };
  }, [width, height, insets.top, insets.bottom, insets.left, insets.right]);

  return (
    <View style={styles.container} onLayout={onReadyToDisplay}>
      {/* Top-left decorative gradient wave */}
      <View
        pointerEvents="none"
        style={[
          styles.topWave,
          {
            width: metrics.topWaveWidth,
            height: metrics.topWaveHeight,
          },
        ]}
      >
        <Image
          source={WAVE_TOP_IMAGE}
          style={styles.waveImage}
          resizeMode="contain"
        />
      </View>

      {/* Bottom anchored decorative gradient wave */}
      <View
        pointerEvents="none"
        style={[
          styles.bottomWave,
          {
            width: metrics.bottomWaveWidth,
            height: metrics.bottomWaveHeight,
          },
        ]}
      >
        <Image
          source={WAVE_BOTTOM_IMAGE}
          style={styles.waveImage}
          resizeMode="contain"
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: metrics.safeTopPad,
            paddingBottom: metrics.safeBottomPad,
            paddingLeft: Math.max(insets.left, 0) + metrics.horizontalPadding,
            paddingRight: Math.max(insets.right, 0) + metrics.horizontalPadding,
          },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.innerColumn, { maxWidth: metrics.contentMaxWidth }]}>
          {/* Brand Logo */}
          <Image
            source={LOGO_IMAGE}
            style={{
              width: metrics.logoBoxSize,
              height: Math.round(metrics.logoBoxSize * 0.84),
            }}
            resizeMode="contain"
          />

          {/* Brand Name */}
          <View style={[styles.titleRow, { marginTop: metrics.verticalGapSm }]}>
            <Text
              style={[styles.brandSmart, { fontSize: metrics.titleSize }]}
              allowFontScaling={false}
            >
              Smart{' '}
            </Text>
            <Text
              style={[styles.brandBill, { fontSize: metrics.titleSize }]}
              allowFontScaling={false}
            >
              Bill
            </Text>
          </View>

          {/* Tagline */}
          <View style={[styles.taglineRow, { marginTop: Math.max(4, metrics.verticalGapSm * 0.65) }]}>
            <Text
              style={[styles.taglineText, { fontSize: metrics.taglineSize }]}
              allowFontScaling={false}
            >
              Create
            </Text>
            <Text
              style={[styles.taglineDot, { fontSize: metrics.taglineSize }]}
              allowFontScaling={false}
            >
              {'  •  '}
            </Text>
            <Text
              style={[styles.taglineText, { fontSize: metrics.taglineSize }]}
              allowFontScaling={false}
            >
              Manage
            </Text>
            <Text
              style={[styles.taglineDot, { fontSize: metrics.taglineSize }]}
              allowFontScaling={false}
            >
              {'  •  '}
            </Text>
            <Text
              style={[styles.taglineText, { fontSize: metrics.taglineSize }]}
              allowFontScaling={false}
            >
              Share
            </Text>
          </View>

          {/* Subtitle with subtle side accent lines */}
          <View style={[styles.subtitleRow, { marginTop: metrics.verticalGapMd }]}>
            <View style={styles.subtitleLine} />
            <Text
              style={[styles.subtitleText, { fontSize: metrics.subtitleSize }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              allowFontScaling={false}
            >
              Smarter Billing for a Better Business
            </Text>
            <View style={styles.subtitleLine} />
          </View>

          {/* Four Feature Cards */}
          <View
            style={[
              styles.cardsGrid,
              metrics.isNarrow && styles.cardsGridWrap,
              {
                marginTop: metrics.verticalGapMd,
                gap: metrics.cardGap,
              },
            ]}
          >
            {FEATURE_ITEMS.map((item) => (
              <View
                key={item.key}
                style={[
                  styles.featureCard,
                  metrics.isNarrow ? styles.featureCardHalf : styles.featureCardRow,
                  {
                    borderRadius: metrics.cardRadius,
                    paddingVertical: metrics.cardPaddingV,
                    paddingHorizontal: metrics.cardPaddingH,
                  },
                ]}
              >
                <View style={styles.cardIconWrap}>
                  {item.type === 'pdf' ? (
                    <PdfBadgeIcon size={metrics.cardIconSize} />
                  ) : (
                    <MaterialCommunityIcons
                      name={item.iconName}
                      size={metrics.cardIconSize}
                      color={item.color}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.cardLabel,
                    {
                      fontSize: metrics.cardLabelSize,
                      lineHeight: Math.round(metrics.cardLabelSize * 1.25),
                    },
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  allowFontScaling={false}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Rotating Gradient Loading Ring */}
          <View
            style={[styles.loaderWrap, { marginTop: metrics.verticalGapLg }]}
            accessibilityRole="progressbar"
            accessibilityLabel="Loading Smart Bill"
          >
            <Animated.Image
              source={LOADER_RING_IMAGE}
              style={{
                width: metrics.loaderSize,
                height: metrics.loaderSize,
                transform: [{ rotate: spinInterpolation }],
              }}
              resizeMode="contain"
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topWave: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  bottomWave: {
    position: 'absolute',
    bottom: 0,
    right: 0,
  },
  waveImage: {
    width: '100%',
    height: '100%',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerColumn: {
    width: '100%',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  brandSmart: {
    fontWeight: '800',
    color: '#0A1F44',
    letterSpacing: -0.5,
  },
  brandBill: {
    fontWeight: '800',
    color: '#0066FF',
    letterSpacing: -0.5,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taglineText: {
    fontWeight: '500',
    color: '#0F172A',
  },
  taglineDot: {
    fontWeight: '700',
    color: '#0066FF',
  },
  subtitleRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  subtitleLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#BAE6FD',
    maxWidth: 42,
  },
  subtitleText: {
    color: '#475569',
    fontWeight: '400',
    textAlign: 'center',
    flexShrink: 1,
  },
  cardsGrid: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  cardsGridWrap: {
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  featureCardRow: {
    flex: 1,
  },
  featureCardHalf: {
    width: '47%',
  },
  cardIconWrap: {
    marginBottom: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    color: '#0F172A',
    fontWeight: '600',
    textAlign: 'center',
  },
  pdfDoc: {
    borderColor: '#0284C7',
    backgroundColor: '#F0F9FF',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
    overflow: 'hidden',
  },
  pdfFold: {
    position: 'absolute',
    top: 0,
    right: 0,
    borderColor: '#0284C7',
    backgroundColor: '#BAE6FD',
  },
  pdfPill: {
    backgroundColor: '#0284C7',
  },
  pdfPillText: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  loaderWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
