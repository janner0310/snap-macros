// Body: tape measurements and body fat with how each has changed, plus private progress
// photos (kept on this phone only) with a first-vs-latest side by side.
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { deleteMeasurement, getMe, listMeasurements, listPhotos, newId, saveMeasurement, savePhotos } from '@/db';
import {
  cleanMeasure,
  MEASURES,
  measureChange,
  measureFrom,
  measureIn,
  POSES,
  showDelta,
  showMeasure,
  type MeasureKey,
  type Measurement,
  type ProgressPhoto,
} from '@/lib/body';
import { confirmDestructive } from '@/lib/confirm';
import { dayLabel, fromYmd, ymd } from '@/lib/dates';
import { keepProgressPhoto, photosSupported, removeProgressPhoto } from '@/lib/progressPhotos';
import type { Units } from '@/lib/units';
import { cap, colors, themed } from '@/theme';

type Tab = 'measure' | 'photos';
type Pose = ProgressPhoto['pose'];

const shortDate = (d: string) => fromYmd(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const weeksApart = (a: string, b: string) => Math.round((fromYmd(b).getTime() - fromYmd(a).getTime()) / (7 * 864e5));

export default function Body() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'photos' ? 'photos' : 'measure');
  const [units, setUnits] = useState<Units>('metric');
  const [list, setList] = useState<Measurement[]>([]);
  const [typed, setTyped] = useState<Partial<Record<MeasureKey, string>>>({});
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [pose, setPose] = useState<Pose>('front');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<ProgressPhoto | null>(null);

  const load = useCallback(async () => {
    const [me, m, p] = await Promise.all([getMe(db), listMeasurements(db), listPhotos(db)]);
    return { me, m, p };
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      load().then(({ me, m, p }) => {
        if (!alive) return;
        setUnits(me.units);
        setList(m);
        setPhotos(p);
        // Start the form with today's numbers, if any.
        const today = m.find((x) => x.date === ymd(new Date()));
        const t: Partial<Record<MeasureKey, string>> = {};
        if (today) for (const k of MEASURES) if (today[k.key] != null) t[k.key] = String(measureIn(k.key, today[k.key]!, me.units));
        setTyped(t);
      });
      return () => {
        alive = false;
      };
    }, [load]),
  );

  const refresh = async () => {
    const { m, p } = await load();
    setList(m);
    setPhotos(p);
  };

  const save = async () => {
    const date = ymd(new Date());
    const raw: Record<string, number> = {};
    for (const k of MEASURES) {
      const v = parseFloat((typed[k.key] ?? '').replace(',', '.'));
      if (Number.isFinite(v)) raw[k.key] = measureFrom(k.key, v, units);
    }
    const m = cleanMeasure(raw, date);
    if (!m) {
      setNote(Object.keys(raw).length ? 'Those numbers look off. Check the units.' : 'Type at least one measurement.');
      return;
    }
    const dropped = Object.keys(raw).length - (Object.keys(m).length - 1);
    await saveMeasurement(db, m);
    setNote(dropped > 0 ? 'Saved. A number that looked off was left out.' : 'Saved for today ✓');
    await refresh();
  };

  const remove = (date: string) =>
    confirmDestructive('Delete measurements?', `Delete the measurements from ${shortDate(date)}?`, 'Delete', async () => {
      await deleteMeasurement(db, date);
      await refresh();
    });

  const addPhoto = async (fromCamera: boolean) => {
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Allow camera access to take progress photos.', [
          { text: 'Cancel', style: 'cancel' },
          ...(perm.canAskAgain ? [] : [{ text: 'Open settings', onPress: () => Linking.openSettings() }]),
        ]);
        return;
      }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      const a = res.assets[0];
      const id = newId();
      const uri = await keepProgressPhoto(id, a.uri, a.width);
      const next = [...photos, { id, date: ymd(new Date()), uri, pose }];
      await savePhotos(db, next);
      setPhotos(next);
    } catch {
      Alert.alert('Photo', "Couldn't save that photo. Try another one.");
    } finally {
      setBusy(false);
    }
  };

  const deletePhoto = (p: ProgressPhoto) =>
    confirmDestructive('Delete photo?', 'This photo is only on this phone, so it will be gone for good.', 'Delete', async () => {
      removeProgressPhoto(p.uri);
      const next = photos.filter((x) => x.id !== p.id);
      await savePhotos(db, next);
      setPhotos(next);
      setViewing(null);
    });

  const posePhotos = photos.filter((p) => p.pose === pose);
  const first = posePhotos[0];
  const latest = posePhotos[posePhotos.length - 1];
  const changes = MEASURES.map((m) => ({ m, c: measureChange(list, m.key) })).filter((x) => x.c);

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <View style={s.seg}>
        {(
          [
            ['measure', 'Measurements', 'resize'],
            ['photos', 'Photos', 'images'],
          ] as const
        ).map(([k, label, icon]) => (
          <Pressable key={k} style={[s.segBtn, tab === k && s.segOn]} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Ionicons name={icon} size={16} color={tab === k ? colors.white : colors.mute} />
            <Text style={[s.segText, tab === k && { color: colors.white }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'measure' ? (
        <>
          <View style={s.card}>
            <Text style={s.cardTitle}>Measure today</Text>
            <Text style={s.small}>Once a week is plenty: same day, in the morning, before eating. Fill in only what you track.</Text>
            {MEASURES.map((m) => (
              <View key={m.key} style={s.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>{m.label}</Text>
                  <Text style={s.hint}>{m.hint}</Text>
                </View>
                <TextInput
                  placeholderTextColor={colors.mute}
                  style={s.input}
                  value={typed[m.key] ?? ''}
                  onChangeText={(v) => {
                    setTyped({ ...typed, [m.key]: v.replace(/[^0-9.,]/g, '') });
                    setNote('');
                  }}
                  keyboardType="decimal-pad"
                  placeholder="—"
                  accessibilityLabel={`${m.label} in ${m.key === 'bodyFat' ? 'percent' : units === 'imperial' ? 'inches' : 'centimeters'}`}
                  maxLength={5}
                />
                <Text style={s.unit}>{m.key === 'bodyFat' ? '%' : units === 'imperial' ? 'in' : 'cm'}</Text>
              </View>
            ))}
            {note ? <Text style={s.note}>{note}</Text> : null}
            <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]} onPress={save} accessibilityRole="button">
              <Text style={s.btnText}>Save</Text>
            </Pressable>
          </View>

          {changes.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Your changes</Text>
              {changes.map(({ m, c }) => (
                <View key={m.key} style={s.change}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>{m.label}</Text>
                    <Text style={s.hint}>
                      {c!.points.length > 1 ? `${showDelta(m.key, c!.delta, units)} since ${shortDate(c!.firstDate)}` : `First on ${shortDate(c!.firstDate)}`}
                    </Text>
                  </View>
                  <Spark points={c!.points} />
                  <Text style={s.changeNum}>{showMeasure(m.key, c!.latest, units)}</Text>
                </View>
              ))}
            </View>
          )}

          {list.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>History</Text>
              {[...list].reverse().map((r) => (
                <View key={r.date} style={s.histRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>{dayLabel(r.date)}</Text>
                    <Text style={s.hint}>
                      {MEASURES.filter((m) => r[m.key] != null)
                        .map((m) => `${m.label} ${showMeasure(m.key, r[m.key]!, units)}`)
                        .join(' · ')}
                    </Text>
                  </View>
                  <Pressable onPress={() => remove(r.date)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Delete measurements from ${shortDate(r.date)}`}>
                    <Ionicons name="trash-outline" size={18} color={colors.mute} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </>
      ) : !photosSupported ? (
        <View style={s.card}>
          <Ionicons name="phone-portrait-outline" size={22} color={colors.mute} />
          <Text style={[s.cardTitle, { marginTop: 8 }]}>Progress photos work in the phone app</Text>
          <Text style={s.small}>Photos are kept privately on your phone, so they can&apos;t be added in this preview.</Text>
        </View>
      ) : (
        <>
          <View style={s.card}>
            <View style={s.chips}>
              {POSES.map((p) => (
                <Pressable key={p} style={[s.chip, pose === p && s.chipOn]} onPress={() => setPose(p)} accessibilityRole="button" accessibilityState={{ selected: pose === p }}>
                  <Text style={[s.chipText, pose === p && { color: colors.white }]}>{cap(p)}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.photoBtns}>
              <Pressable style={[s.btn, s.photoBtn]} onPress={() => addPhoto(true)} disabled={busy} accessibilityRole="button">
                {busy ? <ActivityIndicator color={colors.white} /> : <Ionicons name="camera" size={18} color={colors.white} />}
                <Text style={s.btnText}>Take photo</Text>
              </Pressable>
              <Pressable style={[s.btnLight, s.photoBtn]} onPress={() => addPhoto(false)} disabled={busy} accessibilityRole="button">
                <Ionicons name="images" size={18} color={colors.accent} />
                <Text style={s.btnLightText}>From gallery</Text>
              </Pressable>
            </View>
            <View style={s.privacy}>
              <Ionicons name="lock-closed" size={13} color={colors.mute} />
              <Text style={[s.small, { flex: 1 }]}>Photos stay on this phone only. They are never uploaded or backed up.</Text>
            </View>
          </View>

          {first && latest && first.id !== latest.id ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>Then and now</Text>
              <Text style={s.small}>
                {weeksApart(first.date, latest.date) >= 1 ? `${weeksApart(first.date, latest.date)} weeks apart` : 'Same week'}
              </Text>
              <View style={s.compare}>
                {[first, latest].map((p) => (
                  <Pressable key={p.id} style={{ flex: 1 }} onPress={() => setViewing(p)} accessibilityRole="imagebutton" accessibilityLabel={`${cap(p.pose)} photo from ${shortDate(p.date)}`}>
                    <Image source={{ uri: p.uri }} style={s.compareImg} />
                    <Text style={s.photoDate}>{shortDate(p.date)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {posePhotos.length ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>All {pose} photos</Text>
              <View style={s.grid}>
                {[...posePhotos].reverse().map((p) => (
                  <Pressable key={p.id} style={s.gridItem} onPress={() => setViewing(p)} accessibilityRole="imagebutton" accessibilityLabel={`${cap(p.pose)} photo from ${shortDate(p.date)}`}>
                    <Image source={{ uri: p.uri }} style={s.gridImg} />
                    <Text style={s.photoDate}>{shortDate(p.date)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <Text style={[s.small, { textAlign: 'center', marginTop: 6 }]}>No {pose} photos yet. Same spot, same light, every few weeks works best.</Text>
          )}
        </>
      )}

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={s.viewer}>
          {viewing && <Image source={{ uri: viewing.uri }} style={s.viewerImg} resizeMode="contain" />}
          <Text style={s.viewerDate}>{viewing ? `${cap(viewing.pose)} · ${shortDate(viewing.date)}` : ''}</Text>
          <View style={s.viewerBtns}>
            <Pressable style={s.viewerBtn} onPress={() => viewing && deletePhoto(viewing)} accessibilityRole="button">
              <Ionicons name="trash-outline" size={18} color={colors.white} />
              <Text style={s.viewerBtnText}>Delete</Text>
            </Pressable>
            <Pressable style={s.viewerBtn} onPress={() => setViewing(null)} accessibilityRole="button">
              <Ionicons name="close" size={18} color={colors.white} />
              <Text style={s.viewerBtnText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

/** A tiny line of bars showing the trend, oldest on the left (last 8 values). */
function Spark({ points }: { points: number[] }) {
  if (points.length < 2) return <View style={{ width: 56 }} />;
  const p = points.slice(-8);
  const min = Math.min(...p);
  const max = Math.max(...p);
  return (
    <View style={s.spark}>
      {p.map((v, i) => (
        <View key={i} style={[s.sparkBar, { height: 4 + (max > min ? ((v - min) / (max - min)) * 18 : 9) }, i === p.length - 1 && { backgroundColor: colors.accent }]} />
      ))}
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 14, padding: 4, gap: 4, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    segBtn: { flex: 1, flexDirection: 'row', gap: 6, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: colors.accent },
    segText: { fontSize: 14, fontWeight: '700', color: colors.mute },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    cardTitle: { fontSize: 16, fontWeight: '800', color: colors.ink, marginBottom: 4 },
    small: { fontSize: 12.5, color: colors.mute, lineHeight: 18 },
    label: { fontSize: 15, fontWeight: '700', color: colors.ink },
    hint: { fontSize: 12, color: colors.mute, marginTop: 1 },
    inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line },
    input: {
      width: 76,
      height: 42,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.bg,
      color: colors.ink,
      textAlign: 'center',
      fontSize: 16,
      fontWeight: '700',
    },
    unit: { width: 22, color: colors.mute, fontWeight: '600' },
    note: { color: colors.accent, fontWeight: '700', marginTop: 10 },
    btn: { backgroundColor: colors.accent, borderRadius: 14, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 14, flexDirection: 'row', gap: 8 },
    btnText: { color: colors.white, fontSize: 15, fontWeight: '800' },
    btnLight: { backgroundColor: colors.accentSoft, borderRadius: 14, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 14, flexDirection: 'row', gap: 8 },
    btnLightText: { color: colors.accent, fontSize: 15, fontWeight: '800' },
    change: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
    changeNum: { minWidth: 72, textAlign: 'right', fontSize: 15, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
    spark: { width: 56, height: 24, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
    sparkBar: { flex: 1, borderRadius: 2, backgroundColor: colors.line },
    histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
    chips: { flexDirection: 'row', gap: 8 },
    chip: { paddingHorizontal: 16, height: 36, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
    chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { fontWeight: '700', color: colors.ink },
    photoBtns: { flexDirection: 'row', gap: 10 },
    photoBtn: { flex: 1 },
    privacy: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 12 },
    compare: { flexDirection: 'row', gap: 10, marginTop: 10 },
    compareImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: colors.bg },
    photoDate: { fontSize: 12, color: colors.mute, textAlign: 'center', marginTop: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    gridItem: { width: '31%' },
    gridImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 10, backgroundColor: colors.bg },
    viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16 },
    viewerImg: { width: '100%', height: '75%' },
    viewerDate: { color: '#FFFFFF', marginTop: 12, fontWeight: '700' },
    viewerBtns: { flexDirection: 'row', gap: 12, marginTop: 16 },
    viewerBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 18, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)' },
    viewerBtnText: { color: '#FFFFFF', fontWeight: '700' },
  }),
);
