// "About you" card on the Account tab: change your name, units and what keeps you going.
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getMe, saveMe } from '@/db';
import { cleanMe, DEFAULT_ME, WHYS, type Me } from '@/lib/me';
import { colors, themed } from '@/theme';

export function AboutYou() {
  const db = useSQLiteContext();
  const [me, setMe] = useState<Me>(DEFAULT_ME);
  const [name, setName] = useState('');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getMe(db).then((m) => {
        if (!alive) return;
        setMe(m);
        setName(m.name);
      });
      return () => {
        alive = false;
      };
    }, [db]),
  );

  const update = async (patch: Partial<Me>) => {
    const next = cleanMe({ ...me, ...patch });
    setMe(next);
    await saveMe(db, next);
  };

  return (
    <View style={s.card}>
      <Text style={s.title}>About you</Text>
      <Text style={s.label}>Name</Text>
      <TextInput
        style={s.input}
        value={name}
        onChangeText={setName}
        onEndEditing={() => name.trim() !== me.name && update({ name })}
        placeholder="What should we call you?"
        placeholderTextColor={colors.mute}
        autoCapitalize="words"
        maxLength={40}
        accessibilityLabel="Your name"
      />
      <Text style={s.label}>Units</Text>
      <View style={s.seg}>
        {(
          [
            ['metric', 'kg · cm'],
            ['imperial', 'lb · ft'],
          ] as const
        ).map(([k, label]) => (
          <Pressable key={k} style={[s.segBtn, me.units === k && s.segOn]} onPress={() => update({ units: k })} accessibilityState={{ selected: me.units === k }}>
            <Text style={[s.segText, me.units === k && { color: colors.white }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.label}>What drives you</Text>
      <View style={s.chips}>
        {WHYS.map((w) => (
          <Pressable
            key={w.key}
            style={[s.chip, me.why === w.key && s.chipOn]}
            onPress={() => update({ why: me.why === w.key ? undefined : w.key })}
            accessibilityState={{ selected: me.why === w.key }}
          >
            <Text style={[s.chipText, me.why === w.key && { color: colors.white }]}>
              {w.emoji} {w.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    card: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 6, marginBottom: 12 },
    title: { fontSize: 17, fontWeight: '800', color: colors.ink },
    label: { fontSize: 13, fontWeight: '700', color: colors.mute, marginTop: 6 },
    input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
    seg: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: 12, padding: 4 },
    segBtn: { flex: 1, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: colors.accent },
    segText: { color: colors.mute, fontWeight: '700', fontSize: 14 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 8 },
    chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  }),
);
