// Runs before the food log opens in a browser:
// - On an iPhone, shows how to add the app to the Home Screen. This comes first because that copy
//   has its own storage: food logged in Safari before wouldn't be in it.
// - Lets one tab at a time use the food log, since a second one can't open it. The newest tab wins
//   (it may be a password reset link), and the older one pauses.
// - Says so when the browser can't store the log at all, as in Private Browsing.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { isInstalled, isIosBrowser } from '@/lib/browser';
import { colors, themed } from '@/theme';

type Stage = 'install' | 'checking' | 'open' | 'paused' | 'stuck' | 'unsupported';

const TIP_KEY = 'snapmacros-install-tip';
const PAUSED_KEY = 'snapmacros-paused';
const LOCK = 'snapmacros-db';
/** How long to wait for another tab to let go. */
const WAIT_MS = 8000;

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(LOCK);

/** Takes the lock and keeps it until the page closes. False if it wasn't free (or in time). */
const hold = (options: LockOptions) =>
  new Promise<boolean>((done) => {
    navigator.locks
      .request(LOCK, options, (lock) => {
        done(!!lock);
        return lock ? new Promise<void>(() => {}) : undefined;
      })
      .catch(() => done(false));
  });

async function claim(): Promise<boolean> {
  if (!navigator.locks) return true;
  if (!(await hold({ ifAvailable: true }))) {
    channel?.postMessage('take');
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), WAIT_MS);
    const got = await hold({ signal: stop.signal });
    clearTimeout(timer);
    if (!got) return false;
    // The other tab is gone; give the browser a moment to release its files too.
    await new Promise((r) => setTimeout(r, 400));
  }
  // A newer tab wants the log: reload into the paused screen, which closes the database.
  if (channel)
    channel.onmessage = () => {
      sessionStorage.setItem(PAUSED_KEY, '1');
      location.reload();
    };
  return true;
}

async function canStore() {
  try {
    await navigator.storage.getDirectory();
    return true;
  } catch {
    return false;
  }
}

function firstStage(): Stage {
  // Email and sign-in links skip the Home Screen steps.
  const link = /\/(auth-callback|password)$/.test(location.pathname);
  if (sessionStorage.getItem(PAUSED_KEY)) return 'paused';
  if (isIosBrowser && !isInstalled && !link && !localStorage.getItem(TIP_KEY)) return 'install';
  return 'checking';
}

export function WebGate({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<Stage>(firstStage);

  useEffect(() => {
    if (stage !== 'checking') return;
    let alive = true;
    (async () => {
      const next: Stage = !(await canStore()) ? 'unsupported' : (await claim()) ? 'open' : 'stuck';
      // Ask the browser not to clear the log when the phone runs low on space.
      if (next === 'open') navigator.storage.persist?.().catch(() => {});
      if (alive) setStage(next);
    })();
    return () => {
      alive = false;
    };
  }, [stage]);

  if (stage === 'open') return <Catch>{children}</Catch>;
  if (stage === 'install')
    return (
      <Install
        onSkip={() => {
          localStorage.setItem(TIP_KEY, '1');
          setStage('checking');
        }}
      />
    );
  if (stage === 'paused')
    return (
      <Message
        icon="copy-outline"
        title="Open in another tab"
        text="Snap Macros is being used in a newer tab, so this one is paused."
        button="Use it here"
        onPress={() => {
          sessionStorage.removeItem(PAUSED_KEY);
          setStage('checking');
        }}
      />
    );
  if (stage === 'stuck')
    return (
      <Message
        icon="copy-outline"
        title="Already open somewhere else"
        text="Close your other Snap Macros tabs, then try again. Only one can use your food log at a time."
        button="Try again"
        onPress={() => setStage('checking')}
      />
    );
  if (stage === 'unsupported')
    return (
      <Message
        icon="lock-closed-outline"
        title="Your food log can’t be saved here"
        text="This happens in Private Browsing and in older browsers. Open Snap Macros in a normal tab. On an iPhone, you need iOS 15.2 or newer."
        button="Try again"
        onPress={() => setStage('checking')}
      />
    );
  return (
    <View style={s.page}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

/** Anything that stops the app from drawing, such as the food log not opening. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Message
        icon="refresh-outline"
        title="Something went wrong"
        text="Reload the page to try again. Food you already logged stays saved."
        button="Reload"
        onPress={() => location.reload()}
      />
    );
  }
}

const STEPS: [icon: keyof typeof Ionicons.glyphMap, text: string][] = [
  ['share-outline', 'Tap Share. If you don’t see it, tap ••• first.'],
  ['add-circle-outline', 'Scroll down and tap Add to Home Screen, then Add.'],
  ['apps-outline', 'Open Snap Macros from its new icon.'],
];

function Install({ onSkip }: { onSkip: () => void }) {
  return (
    <View style={s.page}>
      <View style={s.box}>
        <Image source={{ uri: '/apple-touch-icon.png' }} style={s.logo} accessibilityLabel="Snap Macros icon" />
        <Text style={s.title}>Add Snap Macros to your iPhone</Text>
        <Text style={s.text}>It gets its own icon and opens full screen, like an app.</Text>
        <View style={s.steps}>
          {STEPS.map(([icon, text], i) => (
            <View key={icon} style={s.step}>
              <Ionicons name={icon} size={24} color={colors.accent} />
              <Text style={s.stepText}>
                {i + 1}. {text}
              </Text>
            </View>
          ))}
        </View>
        <Text style={s.small}>Opened this link inside Messenger or Instagram? Open it in Safari first.</Text>
        <Pressable style={s.skip} onPress={onSkip} accessibilityRole="button">
          <Text style={s.skipText}>Use it in the browser instead</Text>
        </Pressable>
        <Text style={s.small}>The browser and the Home Screen app keep separate food logs until you sign in on both.</Text>
      </View>
    </View>
  );
}

function Message({ icon, title, text, button, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string; button: string; onPress: () => void }) {
  return (
    <View style={s.page}>
      <View style={s.box}>
        <Ionicons name={icon} size={44} color={colors.accent} />
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>{text}</Text>
        <Pressable style={s.btn} onPress={onPress} accessibilityRole="button">
          <Text style={s.btnText}>{button}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
    box: { alignItems: 'center', gap: 12, width: '100%', maxWidth: 380 },
    logo: { width: 72, height: 72, borderRadius: 16 },
    title: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center' },
    text: { fontSize: 15, lineHeight: 21, color: colors.ink, textAlign: 'center' },
    steps: { alignSelf: 'stretch', gap: 10, marginVertical: 6 },
    step: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 14 },
    stepText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.ink },
    small: { fontSize: 13, lineHeight: 18, color: colors.mute, textAlign: 'center' },
    skip: { minHeight: 44, justifyContent: 'center' },
    skipText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginTop: 6 },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  }),
);
