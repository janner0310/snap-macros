import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DEFAULT_GOALS, getGoals, saveGoals, type Goals } from '@/db';
import { useSyncStatus } from '@/lib/sync';
import { colors } from '@/theme';

const FIELDS: { key: keyof Goals; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
];

export default function GoalsScreen() {
  const db = useSQLiteContext();
  const [form, setForm] = useState<Record<keyof Goals, string>>({ kcal: '', protein: '', carbs: '', fat: '' });

  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes

  useFocusEffect(
    useCallback(() => {
      getGoals(db).then((g) => setForm({ kcal: String(g.kcal), protein: String(g.protein), carbs: String(g.carbs), fat: String(g.fat) }));
    }, [db, dataVersion]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const save = async () => {
    const n = (k: keyof Goals) => {
      const v = parseFloat(form[k]);
      return Number.isFinite(v) && v > 0 ? Math.round(v) : DEFAULT_GOALS[k];
    };
    await saveGoals(db, { kcal: n('kcal'), protein: n('protein'), carbs: n('carbs'), fat: n('fat') });
    Alert.alert('Goals saved');
  };

  const macroKcal = (parseFloat(form.protein) || 0) * 4 + (parseFloat(form.carbs) || 0) * 4 + (parseFloat(form.fat) || 0) * 9;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {FIELDS.map((f) => (
        <View key={f.key} style={s.field}>
          <Text style={s.label}>{f.label}</Text>
          <View style={s.row}>
            <TextInput
              style={s.input}
              keyboardType="number-pad"
              value={form[f.key]}
              onChangeText={(v) => setForm({ ...form, [f.key]: v })}
              accessibilityLabel={f.label}
            />
            <Text style={s.unit}>{f.unit}</Text>
          </View>
        </View>
      ))}
      <Text style={s.hint}>Your macros add up to about {Math.round(macroKcal).toLocaleString()} kcal (protein and carbs 4 kcal/g, fat 9 kcal/g).</Text>
      <Text style={s.hint}>A common protein target for lifters is about 1.6–2.2 g per kg of bodyweight.</Text>
      <Pressable style={s.save} onPress={save}>
        <Text style={s.saveText}>Save goals</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontWeight: '600', color: colors.ink, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 48, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
  unit: { width: 40, color: colors.mute },
  hint: { color: colors.mute, fontSize: 13, marginTop: 6 },
  save: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  saveText: { color: colors.white, fontSize: 16, fontWeight: '700' },
});
