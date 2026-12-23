// Keeps what you're typing above the keyboard. Android draws the app edge to edge, so the screen
// no longer shrinks when the keyboard opens and it would cover the fields; these make the room.
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, type KeyboardAvoidingViewProps, type ScrollViewInstance, type ScrollViewProps } from 'react-native';
import { revealOffset } from '@/lib/reveal';

const IOS = Platform.OS === 'ios';

/** A screen (or sheet) that ends where the keyboard starts. */
export function KeyboardView({ style, ...props }: Omit<KeyboardAvoidingViewProps, 'behavior' | 'keyboardVerticalOffset'>) {
  const header = useHeaderHeight();
  return <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={header} style={style} {...props} />;
}

/** A ScrollView, inside a KeyboardView, that scrolls to the field being typed in. */
export function RevealScroll({ onLayout, ...props }: Omit<ScrollViewProps, 'ref' | 'onScroll' | 'onFocus'>) {
  const scroll = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const view = useRef(0);

  const reveal = useCallback(() => {
    if (IOS || !view.current) return; // iPhones scroll to the field by themselves
    const field = TextInput.State.currentlyFocusedInput?.();
    const page = scroll.current?.getInnerViewRef();
    if (!field || !page) return;
    field.measureLayout(page, (_x, top, _w, height) => {
      const y = revealOffset({ top, height, view: view.current, offset: offset.current });
      if (y != null) scroll.current?.scrollTo({ y, animated: true });
    });
  }, []);

  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      {...props}
      onScroll={(e) => {
        offset.current = e.nativeEvent.contentOffset.y;
      }}
      // The keyboard opened: there's less room now.
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        const smaller = h < view.current;
        view.current = h;
        if (smaller) reveal();
        onLayout?.(e);
      }}
      // Moved to another field with the keyboard already open.
      onFocus={() => requestAnimationFrame(reveal)}
    />
  );
}

/** A whole-screen form: the usual page for anything with text fields. */
export function FormScroll(props: Omit<ScrollViewProps, 'ref' | 'onScroll' | 'onFocus'>) {
  if (IOS) return <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" {...props} />;
  return (
    <KeyboardView style={{ flex: 1 }}>
      <RevealScroll {...props} />
    </KeyboardView>
  );
}
