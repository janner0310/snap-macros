// A short celebration when a new win is earned: the badge pops in with a burst of
// confetti dots, then a warm, personal line. Shown once per win.
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Win } from '@/lib/wins';
import { colors, themed } from '@/theme';

const DOTS = () => [colors.accent, colors.carbs, colors.protein, colors.sugar, colors.fat, colors.fiber, colors.carbs, colors.protein, colors.accent, colors.sugar, colors.fat, colors.fiber];

type Props = { win: Win; more: number; line: string; onClose: () => void; onSeeAll: () => void };

export function WinCelebration({ win, more, line, onClose, onSeeAll }: Props) {
  const [pop] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));

  useEffect(() => {
    pop.setValue(0);
    burst.setValue(0);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [win.id, pop, burst]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.card} accessibilityViewIsModal accessibilityLabel={`New win: ${win.title}. ${win.body}`}>
          <View style={s.badgeWrap}>
            {DOTS().map((c, i, all) => {
              const angle = (i / all.length) * Math.PI * 2;
              const r = 70 + (i % 3) * 12;
              return (
                <Animated.View
                  key={i}
                  style={[
                    s.dot,
                    {
                      backgroundColor: c,
                      opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                      transform: [
                        { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * r] }) },
                        { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * r] }) },
                      ],
                    },
                  ]}
                />
              );
            })}
            <Animated.View style={[s.badge, { transform: [{ scale }] }]}>
              <Text style={s.emoji}>{win.emoji}</Text>
            </Animated.View>
          </View>
          <Text style={s.kicker}>New win unlocked</Text>
          <Text style={s.title}>{win.title}</Text>
          <Text style={s.body}>{win.body}</Text>
          <Text style={s.line}>{line}</Text>
          {more > 0 && <Text style={s.more}>+ {more === 1 ? '1 more win' : `${more} more wins`} earned</Text>}
          <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]} onPress={onClose} accessibilityRole="button">
            <Text style={s.btnText}>Nice!</Text>
          </Pressable>
          <Pressable style={s.link} onPress={onSeeAll} accessibilityRole="button" hitSlop={8}>
            <Text style={s.linkText}>See all my wins</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = themed(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(20,28,24,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
    card: { width: '100%', maxWidth: 360, backgroundColor: colors.card, borderRadius: 24, padding: 22, alignItems: 'center' },
    badgeWrap: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
    dot: { position: 'absolute', width: 9, height: 9, borderRadius: 5 },
    badge: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.card },
    emoji: { fontSize: 48 },
    kicker: { fontSize: 12, fontWeight: '800', color: colors.accent, textTransform: 'uppercase', letterSpacing: 0.8 },
    title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 4, textAlign: 'center' },
    body: { fontSize: 15, color: colors.ink, marginTop: 8, textAlign: 'center', lineHeight: 21 },
    line: { fontSize: 14, color: colors.mute, marginTop: 8, textAlign: 'center', lineHeight: 20 },
    more: { fontSize: 13, color: colors.accent, fontWeight: '700', marginTop: 10 },
    btn: { alignSelf: 'stretch', backgroundColor: colors.accent, borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '800' },
    link: { marginTop: 12, padding: 4 },
    linkText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  }),
);
