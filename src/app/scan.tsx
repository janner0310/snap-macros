import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addEntry, newId, saveProduct, type Product } from '@/db';
import { scaleMicrosJson } from '@/lib/micros';
import { defaultSlot, r0, r1, ymd } from '@/lib/dates';
import { lookupBarcode } from '@/lib/products';
import { colors, SLOTS, type Slot, themed } from '@/theme';

type State =
  | { kind: 'scanning' }
  | { kind: 'loading'; barcode: string }
  | { kind: 'found'; product: Product; cached: boolean }
  | { kind: 'missing'; barcode: string; reason: 'not_found' | 'offline' }
  | { kind: 'error'; message: string };

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? x : 0;
};

export default function Scan() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string; slot?: string }>();
  const date = params.date ?? ymd(new Date());
  const slot: Slot = SLOTS.includes(params.slot as Slot) ? (params.slot as Slot) : defaultSlot();

  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const [torch, setTorch] = useState(false);
  const [grams, setGrams] = useState('');
  const [m, setM] = useState({ name: '', serving: '', kcal: '', protein: '', carbs: '', fat: '' });
  const busy = useRef(false);

  const onScanned = async ({ data }: BarcodeScanningResult) => {
    if (busy.current) return;
    const barcode = data.replace(/\D/g, '');
    if (barcode.length < 8) return; // not a food barcode
    busy.current = true;
    setState({ kind: 'loading', barcode });
    const r = await lookupBarcode(db, barcode);
    if (r.status === 'found') {
      setGrams(String(r0(r.product.serving ?? 100)));
      setState({ kind: 'found', product: r.product, cached: r.cached });
    } else if (r.status === 'error') {
      setState({ kind: 'error', message: r.message });
    } else {
      setM({ name: '', serving: '', kcal: '', protein: '', carbs: '', fat: '' });
      setState({ kind: 'missing', barcode, reason: r.status });
    }
  };

  const rescan = () => {
    busy.current = false;
    setState({ kind: 'scanning' });
  };

  const logProduct = async (p: Product, g: number) => {
    const f = g / 100;
    await addEntry(db, {
      id: newId(),
      date,
      ts: Date.now(),
      slot,
      name: p.brand ? `${p.name} (${p.brand})` : p.name,
      grams: g,
      kcal: r1(p.kcal * f),
      protein: r1(p.protein * f),
      carbs: r1(p.carbs * f),
      fat: r1(p.fat * f),
      fiber: p.fiber == null ? null : r1(p.fiber * f),
      sugar: p.sugar == null ? null : r1(p.sugar * f),
      sodium: p.sodium == null ? null : Math.round(p.sodium * f),
      micros: scaleMicrosJson(p.micros, f),
      source: 'barcode',
    });
    router.dismissAll();
  };

  /** Save a product the database didn't have, so the next scan finds it offline. */
  const saveManual = async (barcode: string) => {
    const serving = num(m.serving);
    if (!m.name.trim() || !serving) return;
    const per100 = (v: string) => r1((num(v) / serving) * 100);
    const p: Product = {
      barcode,
      name: m.name.trim(),
      brand: '',
      kcal: per100(m.kcal),
      protein: per100(m.protein),
      carbs: per100(m.carbs),
      fat: per100(m.fat),
      serving,
      servingLabel: `${r0(serving)} g`,
      source: 'manual',
      fetchedAt: Date.now(),
    };
    await saveProduct(db, p);
    await logProduct(p, serving);
  };

  if (!permission) return <View style={s.black} />;

  if (!permission.granted) {
    return (
      <View style={[s.permission, { paddingTop: insets.top + 40 }]}>
        <Ionicons name="barcode-outline" size={64} color={colors.accent} />
        <Text style={s.permTitle}>Scan food barcodes</Text>
        <Text style={s.permText}>Snap Macros needs the camera to read barcodes. Photos are not taken or saved.</Text>
        {permission.canAskAgain ? (
          <Pressable style={s.btn} onPress={requestPermission}>
            <Text style={s.btnText}>Allow camera</Text>
          </Pressable>
        ) : (
          <Pressable style={s.btn} onPress={() => Linking.openSettings()}>
            <Text style={s.btnText}>Open settings</Text>
          </Pressable>
        )}
        <Pressable style={s.link} onPress={() => router.back()}>
          <Text style={s.linkText}>Not now</Text>
        </Pressable>
      </View>
    );
  }

  const g = num(grams);

  return (
    <View style={s.black}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={state.kind === 'scanning' ? onScanned : undefined}
      />

      <View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable style={s.round} onPress={() => router.back()} accessibilityLabel="Close scanner">
          <Ionicons name="close" size={24} color={colors.white} />
        </Pressable>
        <Pressable style={s.round} onPress={() => setTorch(!torch)} accessibilityLabel={torch ? 'Turn light off' : 'Turn light on'}>
          <Ionicons name={torch ? 'flash' : 'flash-off'} size={22} color={colors.white} />
        </Pressable>
      </View>

      {state.kind === 'scanning' && (
        <View style={s.frameWrap} pointerEvents="none">
          <View style={s.frame} />
          <Text style={s.frameText}>Point at a barcode</Text>
        </View>
      )}

      {state.kind !== 'scanning' && (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetWrap}>
          <ScrollView style={s.sheet} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 18 }} keyboardShouldPersistTaps="handled">
            {state.kind === 'loading' && (
              <View style={s.loading}>
                <ActivityIndicator color={colors.accent} />
                <Text style={s.meta}>Looking up {state.barcode}…</Text>
              </View>
            )}

            {state.kind === 'found' && (
              <>
                <Text style={s.name}>{state.product.name}</Text>
                <Text style={s.meta}>
                  {[state.product.brand, state.cached ? 'saved on this phone' : 'from Open Food Facts'].filter(Boolean).join(' · ')}
                </Text>
                <View style={s.row}>
                  <TextInput placeholderTextColor={colors.mute} style={[s.input, { flex: 1, minWidth: 0 }]} keyboardType="decimal-pad" value={grams} onChangeText={setGrams} accessibilityLabel="Grams" />
                  <Text style={s.meta}>g</Text>
                  {state.product.serving
                    ? [0.5, 1, 2].map((x) => (
                        <Pressable key={x} style={s.mult} onPress={() => setGrams(String(r0((state.product.serving ?? 100) * x)))}>
                          <Text style={s.multText}>{x === 0.5 ? '½' : x}×</Text>
                        </Pressable>
                      ))
                    : null}
                </View>
                {state.product.serving ? (
                  <Text style={s.meta}>1× = {state.product.servingLabel || `${r0(state.product.serving)} g`}</Text>
                ) : (
                  <Text style={s.meta}>No serving size listed. Values are per 100 g.</Text>
                )}
                <Text style={s.totals}>
                  <Text style={s.big}>{r0((state.product.kcal * g) / 100)} kcal</Text>
                  {'  ·  '}P {r1((state.product.protein * g) / 100)} · C {r1((state.product.carbs * g) / 100)} · F {r1((state.product.fat * g) / 100)} g
                </Text>
                <Pressable style={[s.btn, !g && { opacity: 0.4 }]} disabled={!g} onPress={() => logProduct(state.product, g)}>
                  <Text style={s.btnText}>Save to {slot}</Text>
                </Pressable>
                <Pressable style={s.link} onPress={rescan}>
                  <Text style={s.linkText}>Scan another</Text>
                </Pressable>
              </>
            )}

            {state.kind === 'missing' && (
              <>
                <Text style={s.name}>{state.reason === 'offline' ? "You're offline" : 'Product not found'}</Text>
                <Text style={s.meta}>
                  {state.reason === 'offline'
                    ? `Barcode ${state.barcode} isn't saved on this phone yet. Enter it from the label and it will work offline from now on.`
                    : `Barcode ${state.barcode} isn't in Open Food Facts. Enter it from the label once and the next scan will find it.`}
                </Text>
                <TextInput placeholderTextColor={colors.mute} style={[s.input, { marginTop: 12 }]} placeholder="Product name" value={m.name} onChangeText={(v) => setM({ ...m, name: v })} />
                <Text style={[s.meta, { marginTop: 10 }]}>Per serving, from the label:</Text>
                <View style={s.grid}>
                  {(['serving', 'kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
                    <TextInput placeholderTextColor={colors.mute}
                      key={k}
                      style={[s.input, s.cell]}
                      placeholder={k === 'serving' ? 'Serving g' : k === 'kcal' ? 'kcal' : `${k[0].toUpperCase()}${k.slice(1)} g`}
                      keyboardType="decimal-pad"
                      value={m[k]}
                      onChangeText={(v) => setM({ ...m, [k]: v })}
                    />
                  ))}
                </View>
                <Pressable
                  style={[s.btn, (!m.name.trim() || !num(m.serving)) && { opacity: 0.4 }]}
                  disabled={!m.name.trim() || !num(m.serving)}
                  onPress={() => saveManual(state.barcode)}
                >
                  <Text style={s.btnText}>Save and log 1 serving</Text>
                </Pressable>
                <Pressable style={s.link} onPress={rescan}>
                  <Text style={s.linkText}>Scan again</Text>
                </Pressable>
              </>
            )}

            {state.kind === 'error' && (
              <>
                <Text style={s.name}>Couldn&apos;t look that up</Text>
                <Text style={s.meta}>{state.message}</Text>
                <Pressable style={s.btn} onPress={rescan}>
                  <Text style={s.btnText}>Try again</Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    black: { flex: 1, backgroundColor: '#000' },
    permission: { flex: 1, alignItems: 'center', paddingHorizontal: 28, backgroundColor: colors.bg },
    permTitle: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 16 },
    permText: { color: colors.mute, textAlign: 'center', marginTop: 8, marginBottom: 20, fontSize: 15 },
    topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
    round: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
    frameWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
    frame: { width: '78%', aspectRatio: 1.8, borderWidth: 3, borderColor: colors.white, borderRadius: 18 },
    frameText: { color: colors.white, marginTop: 16, fontWeight: '600', fontSize: 16, textShadowColor: '#000', textShadowRadius: 6 },
    sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '75%' },
    sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
    loading: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 10 },
    name: { fontSize: 20, fontWeight: '800', color: colors.ink },
    meta: { color: colors.mute, fontSize: 14, marginTop: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
    input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink, backgroundColor: colors.bg },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    cell: { flexBasis: '30%', flexGrow: 1 },
    mult: { width: 46, height: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    multText: { fontWeight: '700', color: colors.ink },
    totals: { marginTop: 12, color: colors.ink, fontSize: 14 },
    big: { fontSize: 20, fontWeight: '800' },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 14, alignSelf: 'stretch', paddingHorizontal: 24 },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    link: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
    linkText: { color: colors.accent, fontWeight: '600', fontSize: 15 },
  }),
);
