import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardView, RevealScroll } from '@/components/Keyboard';
import { extrasText, Macros } from '@/components/Macros';
import { SignInButton } from '@/components/SignInButton';
import { addEntry, addPendingPhoto, getPendingPhoto, newId, removePendingPhoto } from '@/db';
import { aiErrorMessage, analyzeFood, type AiResult } from '@/lib/ai';
import { aiReady } from '@/lib/aiCall';
import { isWeb } from '@/lib/browser';
import { cloudConfigured } from '@/lib/supabase';
import { useSyncStatus } from '@/lib/sync';
import { defaultSlot, r0, r1, ymd } from '@/lib/dates';
import { microsJson, scaleMicros, type Micros } from '@/lib/micros';
import { recognizeFood, recognizerAvailable, warmUpRecognizer } from '@/lib/foodRecognizer';
import { guessToItem, type Guess } from '@/lib/guess';
import { deletePhoto, readPhotoBase64, storePendingPhoto, toJpegBase64 } from '@/lib/photos';
import { cap, colors, SLOT_COLOR, SLOT_ICON, SLOTS, type Slot, themed } from '@/theme';
import { MAX_GRAMS } from '@/lib/entryCheck';

type Item = {
  name: string;
  portion: string;
  g0: number;
  g: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
  micros?: Micros;
  conf: string;
};

type State =
  | { kind: 'choose' }
  | { kind: 'loading' }
  | { kind: 'review'; title: string; items: Item[]; ask: string }
  | { kind: 'guesses'; guesses: Guess[]; offline: boolean; canQueue: boolean }
  | { kind: 'queued' }
  | { kind: 'error'; message: string; canQueue: boolean; canRetry?: boolean; signIn?: boolean };

// Typed amounts, capped so a typo can't log a 50 kg portion (see lib/entryCheck).
const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? Math.min(x, MAX_GRAMS) : 0;
};
const scale = (it: Item) => (it.g0 ? num(it.g) / it.g0 : 1);
const addOpt = (a: number | null, v: number | null | undefined, f: number) => (v == null ? a : (a ?? 0) + v * f);
const totals = (items: Item[]) =>
  items.reduce<{ kcal: number; protein: number; carbs: number; fat: number; fiber: number | null; sugar: number | null; sodium: number | null }>(
    (a, it) => ({
      kcal: a.kcal + it.kcal * scale(it),
      protein: a.protein + it.protein * scale(it),
      carbs: a.carbs + it.carbs * scale(it),
      fat: a.fat + it.fat * scale(it),
      fiber: addOpt(a.fiber, it.fiber, scale(it)),
      sugar: addOpt(a.sugar, it.sugar, scale(it)),
      sodium: addOpt(a.sodium, it.sodium, scale(it)),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: null, sugar: null, sodium: null },
  );
const toItems = (r: AiResult): Item[] =>
  r.items.map((i) => ({
    name: i.name,
    portion: i.portion,
    g0: i.grams,
    g: String(r0(i.grams)),
    kcal: i.kcal,
    protein: i.protein,
    carbs: i.carbs,
    fat: i.fat,
    fiber: i.fiber,
    sugar: i.sugar,
    sodium: i.sodium,
    micros: i.micros,
    conf: i.confidence,
  }));

const EXTRAS: Omit<Item, 'g'>[] = [
  { name: '1 tbsp oil', portion: '', g0: 14, kcal: 124, protein: 0, carbs: 0, fat: 14, fiber: 0, sugar: 0, sodium: 0, conf: '' },
  { name: '1 tbsp butter', portion: '', g0: 14, kcal: 102, protein: 0.1, carbs: 0, fat: 11.5, fiber: 0, sugar: 0, sodium: 90, micros: { satFat: 7.3, transFat: 0.5, monoFat: 3, polyFat: 0.4, cholesterol: 30, vitA: 96 }, conf: '' },
  { name: '1 tsp sugar', portion: '', g0: 4, kcal: 16, protein: 0, carbs: 4, fat: 0, fiber: 0, sugar: 4, sodium: 0, conf: '' },
  { name: '1 tbsp mayo', portion: '', g0: 14, kcal: 94, protein: 0.1, carbs: 0.1, fat: 10.3, fiber: 0, sugar: 0.1, sodium: 88, micros: { satFat: 1.6, monoFat: 2.4, polyFat: 5.9, cholesterol: 6 }, conf: '' },
];

export default function PhotoScreen() {
  useSyncStatus(); // redraw when sign-in changes, since AI estimates need an account
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ date?: string; slot?: string; pendingId?: string; camera?: string }>();
  const [date, setDate] = useState(params.date ?? ymd(new Date()));
  const [slot, setSlot] = useState<Slot>(SLOTS.includes(params.slot as Slot) ? (params.slot as Slot) : defaultSlot());
  const [state, setState] = useState<State>({ kind: params.pendingId ? 'loading' : 'choose' });
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [extra, setExtra] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
  const [saving, setSaving] = useState(false);
  const [onDevice, setOnDevice] = useState(false);
  const [more, setMore] = useState(false); // 'Missing something?' section open
  const photo = useRef<{ base64: string | null; pendingId: string | null; fileUri: string | null; uri: string | null }>({
    base64: null,
    pendingId: null,
    fileUri: null,
    uri: null,
  });

  // Load the on-device model in the background, and find out whether it can run here.
  useEffect(() => {
    warmUpRecognizer();
    recognizerAvailable().then(setOnDevice);
  }, []);

  /** Recognize the current photo on the phone. Returns false if that isn't possible here. */
  const tryOnDevice = useCallback(async (offline: boolean) => {
    const uri = photo.current.uri;
    if (!uri) return false;
    try {
      const guesses = await recognizeFood(uri);
      if (!guesses) return false;
      setState({ kind: 'guesses', guesses, offline, canQueue: offline && aiReady() && !photo.current.pendingId });
      return true;
    } catch (e) {
      console.warn('On-device recognition failed:', e);
      return false;
    }
  }, []);

  const run = useCallback(
    async (base64: string | null, description: string) => {
      setState({ kind: 'loading' });
      // AI not available (signed out, or no cloud setup): recognize the photo on the phone instead.
      if (base64 && !description && !aiReady() && (await tryOnDevice(false))) return;
      const out = await analyzeFood({ imageBase64: base64 ?? undefined, text: description || undefined });
      if (out.ok) {
        const r = out.result;
        if (r.kind === 'drink' || r.kind === 'supplement') setSlot(r.kind);
        setState({ kind: 'review', title: r.title, items: toItems(r), ask: r.ask });
        return;
      }
      // Offline: fall back to the phone's own model.
      if (out.error === 'offline' && base64 && (await tryOnDevice(true))) return;
      // Browsers have nowhere to keep the photo for later.
      const canQueue = !isWeb && out.error === 'offline' && !!base64 && !photo.current.pendingId;
      setState({ kind: 'error', message: aiErrorMessage(out.error, out.detail), canQueue, canRetry: !['no_key', 'signin', 'expired', 'quota'].includes(out.error) && (!!base64 || !!description), signIn: out.error === 'signin' });
    },
    [tryOnDevice],
  );

  const chooseGuess = (g: Guess) => {
    const it = guessToItem(g);
    if (it) {
      setState({
        kind: 'review',
        title: g.label,
        items: [{ name: it.name, portion: it.portion, g0: it.grams, g: String(r0(it.grams)), kcal: it.kcal, protein: it.protein, carbs: it.carbs, fat: it.fat, conf: it.confidence }],
        ask: 'Estimated on your phone from a typical portion. Check the grams, and add any oil, butter or sauce below.',
      });
    } else {
      setExtra({ name: g.label, kcal: '', protein: '', carbs: '', fat: '' });
      setState({ kind: 'review', title: g.label, items: [], ask: "There's no nutrition data for this dish yet. Fill in kcal and macros below and tap Add, or search the food list instead." });
    }
  };

  // Opened from the "waiting photos" banner: load the saved photo and analyze it.
  useEffect(() => {
    if (!params.pendingId) return;
    (async () => {
      const p = await getPendingPhoto(db, params.pendingId!);
      const b64 = p ? await readPhotoBase64(p.fileUri) : null;
      if (!p || !b64) {
        if (p) await removePendingPhoto(db, p.id);
        setState({ kind: 'error', message: 'That photo is no longer on this phone.', canQueue: false });
        return;
      }
      photo.current = { base64: b64, pendingId: p.id, fileUri: p.fileUri, uri: p.fileUri };
      setDate(p.date);
      if (SLOTS.includes(p.slot as Slot)) setSlot(p.slot as Slot);
      setImageUri(p.fileUri);
      run(b64, '');
    })();
  }, [db, params.pendingId, run]);

  const pick = async (fromCamera: boolean) => {
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Allow camera access to photograph your meals.', [
          { text: 'Cancel', style: 'cancel' },
          ...(perm.canAskAgain ? [] : [{ text: 'Open settings', onPress: () => Linking.openSettings() }]),
        ]);
        return;
      }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setImageUri(a.uri);
    setState({ kind: 'loading' });
    try {
      const b64 = await toJpegBase64(a.uri, a.width);
      photo.current = { base64: b64, pendingId: null, fileUri: null, uri: a.uri };
      run(b64, text.trim());
    } catch {
      setState({ kind: 'error', message: "Couldn't read that photo. Try another one.", canQueue: false });
    }
  };

  // Opened from Snap meal: go straight to the camera (once). Cancelling leaves the choose screen.
  const autoOpened = useRef(false);
  useEffect(() => {
    if (params.camera !== '1' || params.pendingId || autoOpened.current) return;
    autoOpened.current = true;
    pick(true);
  }, [params.camera, params.pendingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const queue = async () => {
    const b64 = photo.current.base64;
    if (!b64) return;
    const id = newId();
    const fileUri = await storePendingPhoto(id, b64);
    await addPendingPhoto(db, { id, fileUri, date, slot, ts: Date.now() });
    setState({ kind: 'queued' });
  };

  const setItem = (i: number, patch: Partial<Item>) =>
    setState((s) => (s.kind === 'review' ? { ...s, items: s.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) } : s));
  const addItem = (it: Item) => setState((s) => (s.kind === 'review' ? { ...s, items: [...s.items, it] } : s));
  const removeItem = (i: number) => setState((s) => (s.kind === 'review' ? { ...s, items: s.items.filter((_, j) => j !== i) } : s));

  const addExtra = () => {
    if (!extra.name.trim()) return;
    addItem({ name: extra.name.trim(), portion: '', g0: 0, g: '', kcal: num(extra.kcal), protein: num(extra.protein), carbs: num(extra.carbs), fat: num(extra.fat), conf: '' });
    setExtra({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
  };

  const save = async (target: Slot) => {
    if (state.kind !== 'review' || !state.items.length || saving) return;
    setSaving(true);
    try {
      const ts = Date.now();
      for (const [i, it] of state.items.entries()) {
        const f = scale(it);
        await addEntry(db, {
          id: newId(),
          date,
          ts: ts + i,
          slot: target,
          name: it.name.trim() || 'Item',
          grams: it.g0 ? num(it.g) : 0,
          kcal: r1(it.kcal * f),
          protein: r1(it.protein * f),
          carbs: r1(it.carbs * f),
          fat: r1(it.fat * f),
          fiber: it.fiber == null ? null : r1(it.fiber * f),
          sugar: it.sugar == null ? null : r1(it.sugar * f),
          sodium: it.sodium == null ? null : Math.round(it.sodium * f),
          micros: microsJson(scaleMicros(it.micros ?? {}, f)),
          source: 'photo',
        });
      }
      if (photo.current.pendingId) {
        await removePendingPhoto(db, photo.current.pendingId);
        if (photo.current.fileUri) deletePhoto(photo.current.fileUri);
      }
      router.dismissAll();
    } finally {
      setSaving(false);
    }
  };

  const t = state.kind === 'review' ? totals(state.items) : null;

  return (
    <KeyboardView style={{ flex: 1, backgroundColor: colors.bg }}>
      <RevealScroll contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        {imageUri && <Image source={{ uri: imageUri }} style={s.preview} resizeMode="cover" accessibilityLabel="Your meal photo" />}

        {state.kind === 'choose' && (
          <View>
            {!aiReady() && (
              <View style={s.notice}>
                <Text style={s.noticeText}>
                  {onDevice
                    ? cloudConfigured
                      ? 'Photos are recognized on your phone, no internet needed. Sign in on the Account tab (free) for detailed AI estimates of mixed meals.'
                      : 'Photos are recognized on your phone, no internet needed.'
                    : aiErrorMessage(cloudConfigured ? 'signin' : 'no_key')}
                </Text>
                {cloudConfigured && <SignInButton />}
              </View>
            )}
            <View style={s.bigRow}>
              <Pressable style={[s.big, { backgroundColor: colors.accent }]} onPress={() => pick(true)}>
                <Ionicons name="camera" size={30} color={colors.white} />
                <Text style={s.bigText}>Take photo</Text>
              </Pressable>
              <Pressable style={[s.big, { backgroundColor: colors.accent }]} onPress={() => pick(false)}>
                <Ionicons name="images" size={30} color={colors.white} />
                <Text style={s.bigText}>From gallery</Text>
              </Pressable>
            </View>
            <Text style={s.label}>Or describe it (also adds detail to a photo)</Text>
            <View style={s.row}>
              <TextInput placeholderTextColor={colors.mute} style={[s.input, { flex: 1, minWidth: 0 }]} placeholder="2 eggs, toast, black coffee" value={text} onChangeText={setText} returnKeyType="go" onSubmitEditing={() => text.trim() && run(null, text.trim())} />
              <Pressable style={[s.go, !text.trim() && { opacity: 0.4 }]} disabled={!text.trim()} onPress={() => run(null, text.trim())}>
                <Text style={s.btnText}>Go</Text>
              </Pressable>
            </View>
            <Text style={s.hint}>
              {onDevice
                ? 'Works offline: your phone recognizes the dish and suggests a typical portion.'
                : isWeb
                  ? 'Photos need an internet connection to be analyzed.'
                  : 'Photos taken offline are saved and analyzed when you\u2019re back online.'}
            </Text>
            {aiReady() && (
              <View style={s.privacy}>
                <Ionicons name="shield-checkmark-outline" size={15} color={colors.mute} />
                <Text style={[s.hint, { flex: 1, marginTop: 0 }]}>
                  Photos and descriptions are sent to Google Gemini to estimate the nutrition. Google may use them to improve its services, so keep
                  people and personal details out of the shot.
                </Text>
              </View>
            )}
          </View>
        )}

        {state.kind === 'loading' && (
          <View style={s.loading}>
            <ActivityIndicator color={colors.accent} />
            <Text style={s.hint}>Reading your {imageUri ? 'photo' : 'description'}…</Text>
          </View>
        )}

        {state.kind === 'queued' && (
          <View style={s.center}>
            <Ionicons name="cloud-offline" size={40} color={colors.accent} />
            <Text style={s.title}>Saved for later</Text>
            <Text style={[s.hint, { textAlign: 'center' }]}>
              Your photo is on this phone. When you&apos;re back online, tap the banner on Today to analyze it and log it to {cap(slot)}.
            </Text>
            <Pressable style={s.btn} onPress={() => router.dismissAll()}>
              <Text style={s.btnText}>Done</Text>
            </Pressable>
          </View>
        )}

        {state.kind === 'guesses' && (
          <View>
            <Text style={s.title}>{state.guesses.length ? 'Is it one of these?' : "Couldn't recognize this"}</Text>
            <Text style={s.hint}>
              {state.offline ? "You're offline, so your phone recognized it. " : 'Recognized on your phone. '}
              {state.guesses.length ? 'Tap the closest match, then check the portion.' : 'Search the food list or add it by hand.'}
            </Text>
            {state.guesses.map((g) => {
              const it = guessToItem(g);
              return (
                <Pressable key={g.label} style={({ pressed }) => [s.guess, pressed && { opacity: 0.8 }]} onPress={() => chooseGuess(g)}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.guessName}>{g.label}</Text>
                    <Text style={s.meta}>{it ? `about ${r0(it.kcal)} kcal · ${g.dish?.servingLabel}` : "no nutrition data, you'll enter it"}</Text>
                  </View>
                  <View style={s.pct}>
                    <Text style={s.pctText}>{r0(g.score * 100)}%</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.mute} />
                </Pressable>
              );
            })}
            <Pressable style={[s.btn, s.btnSec]} onPress={() => router.replace({ pathname: '/add', params: { date, slot } })}>
              <Text style={[s.btnText, { color: colors.ink }]}>None of these: search the food list</Text>
            </Pressable>
            <Pressable style={[s.btn, s.btnSec]} onPress={() => setState({ kind: 'review', title: 'Meal', items: [], ask: '' })}>
              <Text style={[s.btnText, { color: colors.ink }]}>Add items by hand</Text>
            </Pressable>
            {state.canQueue && (
              <Pressable style={[s.btn, s.btnSec]} onPress={queue}>
                <Text style={[s.btnText, { color: colors.ink }]}>Save photo for a detailed AI estimate later</Text>
              </Pressable>
            )}
          </View>
        )}

        {state.kind === 'error' && (
          <View>
            <Text style={s.title}>{state.canQueue ? "You're offline" : "Couldn't analyze that"}</Text>
            <Text style={s.hint}>{state.canQueue ? 'Save the photo and analyze it when you have a connection.' : state.message}</Text>
            {state.signIn && <SignInButton />}
            {state.canQueue && (
              <Pressable style={s.btn} onPress={queue}>
                <Text style={s.btnText}>Save photo for later</Text>
              </Pressable>
            )}
            {state.canRetry && (
              <Pressable style={[s.btn, s.btnSec]} onPress={() => run(photo.current.base64, text.trim())}>
                <Text style={[s.btnText, { color: colors.ink }]}>Try again</Text>
              </Pressable>
            )}
            <Pressable style={[s.btn, s.btnSec]} onPress={() => setState({ kind: 'review', title: 'Meal', items: [], ask: '' })}>
              <Text style={[s.btnText, { color: colors.ink }]}>Add items by hand</Text>
            </Pressable>
          </View>
        )}

        {state.kind === 'review' && t && (
          <View>
            <TextInput placeholderTextColor={colors.mute} style={[s.input, s.titleInput]} value={state.title} onChangeText={(v) => setState({ ...state, title: v })} accessibilityLabel="Meal name" />
            {state.items.length === 0 && <Text style={s.hint}>No items yet. Add one below.</Text>}
            {state.items.map((it, i) => {
              const f = scale(it);
              return (
                <View key={i} style={s.item}>
                  <View style={s.row}>
                    <TextInput placeholderTextColor={colors.mute} style={[s.input, { flex: 1, minWidth: 0 }]} value={it.name} onChangeText={(v) => setItem(i, { name: v })} accessibilityLabel="Item name" />
                    {it.g0 > 0 && (
                      <View style={s.gramWrap}>
                        <TextInput placeholderTextColor={colors.mute} style={[s.input, s.gram]} keyboardType="decimal-pad" value={it.g} onChangeText={(v) => setItem(i, { g: v })} accessibilityLabel="Grams" />
                        <Text style={s.gUnit}>g</Text>
                      </View>
                    )}
                    <Pressable onPress={() => removeItem(i)} hitSlop={10} accessibilityLabel={`Remove ${it.name}`}>
                      <Ionicons name="close" size={22} color={colors.mute} />
                    </Pressable>
                  </View>
                  <Text style={s.meta}>
                    <Text style={{ fontWeight: '700', color: colors.ink }}>{r0(it.kcal * f)} kcal</Text> · P {r1(it.protein * f)} · C {r1(it.carbs * f)} · F {r1(it.fat * f)}
                    {it.portion ? ` · ${it.portion}` : ''}
                    {it.conf ? ` · ${it.conf} confidence` : ''}
                  </Text>
                </View>
              );
            })}

            {state.ask ? (
              <View style={s.ask}>
                <Text style={s.askText}>{state.ask}</Text>
              </View>
            ) : null}

            <View style={s.total}>
              <Text style={s.totalBig}>{r0(t.kcal)} kcal</Text>
              <Macros style={s.totalMacros} protein={t.protein} carbs={t.carbs} fat={t.fat} />
              {!!extrasText(t) && <Text style={s.totalExtras}>{extrasText(t)}</Text>}
            </View>

            <Text style={s.addTo}>{saving ? 'Adding…' : 'Add to'}</Text>
            <View style={s.meals}>
              {SLOTS.map((x) => {
                const main = x !== 'drink' && x !== 'supplement';
                const on = x === slot;
                const c = SLOT_COLOR[x];
                return (
                  <Pressable
                    key={x}
                    disabled={!state.items.length || saving}
                    onPress={() => save(x)}
                    accessibilityLabel={`Add to ${x}`}
                    style={({ pressed }) => [
                      main ? s.mealBtn : s.mealBtnSmall,
                      { backgroundColor: on ? c.fg : c.bg },
                      (!state.items.length || saving) && { opacity: 0.4 },
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                  >
                    <Ionicons name={SLOT_ICON[x]} size={main ? 24 : 18} color={on ? colors.white : c.fg} />
                    <Text style={[main ? s.mealText : s.mealTextSmall, { color: on ? colors.white : colors.ink }]}>{cap(x)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.hint}>AI estimates can be off by 20–30%, mostly on portion size and hidden oil or sauce. Adjust the grams above if needed.</Text>

            <Pressable style={s.moreHead} onPress={() => setMore(!more)}>
              <Text style={s.moreText}>Missing something? Add oil, sauce or another item</Text>
              <Ionicons name={more ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mute} />
            </Pressable>
            {more && (
            <>
            <View style={s.chips}>
              {EXTRAS.map((x) => (
                <Pressable key={x.name} style={s.chip} onPress={() => addItem({ ...x, g: String(x.g0) })}>
                  <Text style={s.chipText}>+ {x.name}</Text>
                </Pressable>
              ))}
            </View>

            <View style={s.extra}>
              <TextInput placeholderTextColor={colors.mute} style={s.input} placeholder="Add item" value={extra.name} onChangeText={(v) => setExtra({ ...extra, name: v })} />
              <View style={s.grid}>
                {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
                  <TextInput placeholderTextColor={colors.mute}
                    key={k}
                    style={[s.input, s.cell]}
                    placeholder={k === 'kcal' ? 'kcal' : `${cap(k)} g`}
                    keyboardType="decimal-pad"
                    value={extra[k]}
                    onChangeText={(v) => setExtra({ ...extra, [k]: v })}
                  />
                ))}
              </View>
              <Pressable style={[s.btn, s.btnSec, { marginTop: 8 }]} onPress={addExtra}>
                <Text style={[s.btnText, { color: colors.ink }]}>Add</Text>
              </Pressable>
            </View>
            </>
            )}
          </View>
        )}
      </RevealScroll>
    </KeyboardView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    preview: { width: '100%', height: 240, borderRadius: 16, marginBottom: 14, backgroundColor: colors.card },
    notice: { backgroundColor: colors.note, borderRadius: 12, padding: 12, marginBottom: 14 },
    noticeText: { color: colors.ink, fontSize: 14 },
    bigRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
    big: { flex: 1, height: 120, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 8 },
    bigText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    label: { fontWeight: '600', color: colors.ink, marginBottom: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink, backgroundColor: colors.bg },
    go: { backgroundColor: colors.accent, borderRadius: 10, height: 46, paddingHorizontal: 18, justifyContent: 'center' },
    hint: { color: colors.mute, fontSize: 13, marginTop: 8 },
    loading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 20 },
    center: { alignItems: 'center', paddingVertical: 20, gap: 6 },
    title: { fontSize: 20, fontWeight: '800', color: colors.ink },
    titleInput: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 },
    chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
    chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { color: colors.ink, fontWeight: '500' },
    item: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 10, marginBottom: 8 },
    gramWrap: { width: 90, justifyContent: 'center' },
    gram: { paddingRight: 24 },
    gUnit: { position: 'absolute', right: 10, color: colors.mute },
    meta: { color: colors.mute, fontSize: 13, marginTop: 6 },
    guess: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, marginTop: 10 },
    guessName: { fontSize: 16, fontWeight: '700', color: colors.ink },
    pct: { backgroundColor: colors.accentSoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
    pctText: { color: colors.accent, fontWeight: '800', fontSize: 13 },
    ask: { backgroundColor: colors.note, borderRadius: 12, padding: 12, marginTop: 4 },
    askText: { color: colors.ink, fontSize: 15 },
    extra: { backgroundColor: colors.card, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: colors.line },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    cell: { flexBasis: '22%', flexGrow: 1 },
    total: { flexDirection: 'row', alignItems: 'baseline', gap: 12, borderTopWidth: 2, borderTopColor: colors.ink, marginTop: 16, paddingTop: 12, flexWrap: 'wrap' },
    totalBig: { fontSize: 30, fontWeight: '800', color: colors.ink },
    totalMacros: { fontSize: 15, color: colors.ink, fontWeight: '600' },
    totalExtras: { fontSize: 13, color: colors.mute, marginTop: 4 },
    addTo: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 16, marginBottom: 8 },
    meals: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    mealBtn: { flexBasis: '47%', flexGrow: 1, height: 64, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    mealText: { fontSize: 16, fontWeight: '700' },
    mealBtnSmall: { flexBasis: '47%', flexGrow: 1, height: 44, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    mealTextSmall: { fontSize: 14, fontWeight: '600' },
    moreHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
    moreText: { flex: 1, color: colors.ink, fontWeight: '600' },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 12, alignSelf: 'stretch', paddingHorizontal: 20 },
    btnSec: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    privacy: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: 12 },
  }),
);
