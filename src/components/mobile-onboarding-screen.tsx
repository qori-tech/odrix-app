import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const slides = [
  { id: 'organizacion', label: 'Tu día, en orden', icon: 'calendar-outline', title: 'Más calma.\nMás control.', subtitle: 'Organiza tus actividades y ten lo importante a mano. Todo en un mismo lugar.' },
  { id: 'equipo', label: 'Mejor en equipo', icon: 'people-outline', title: 'Conecta a\ntu equipo.', subtitle: 'Comparte información, coordina el trabajo y avancen juntos, estén donde estén.' },
  { id: 'crecimiento', label: 'Un paso adelante', icon: 'trending-up-outline', title: 'Haz espacio\npara crecer.', subtitle: 'Dedica menos tiempo a organizarlo todo y más a lo que mueve tu negocio.' },
] as const;
const AUTO_ADVANCE_MS = 60_000;
const features = ['Organización', 'Equipo', 'Crecimiento'];

/** Native entry presentation. The web entry does not import this component. */
export function MobileOnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<(typeof slides)[number]>>(null);
  const [page, setPage] = useState(0);
  const [pagerHeight, setPagerHeight] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [autoPaused, setAutoPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const small = height < 720;
  const last = page === slides.length - 1;
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false;subscription.remove(); };
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (autoPaused || reduceMotion || interacting || !appActive) return;
    const timer = setTimeout(() => {
      const next = (page + 1) % slides.length;
      setPage(next);
      list.current?.scrollToOffset({ offset: next * width, animated: true });
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [page, width, autoPaused, reduceMotion, interacting, appActive]);
  const goTo = (index: number) => {
    const next = Math.min(slides.length - 1, Math.max(0, index));
    setPage(next);list.current?.scrollToOffset({ offset: next * width, animated: !reduceMotion });
  };
  return <View style={s.screen}>
    <StatusBar style="light" />
    <Image source={require('../../assets/images/mobile/onboarding-business.png')} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.shade, small && s.shadeSmall]} />
    <View style={[s.topBar, { paddingTop: insets.top + 12 }]}>
      <View style={s.brandRow}><Text style={s.brand}>Odrix</Text><Text style={s.registered}>®</Text></View>
    </View>
    <FlatList
      ref={list}
      data={slides}
      keyExtractor={item => item.id}
      horizontal
      pagingEnabled
      bounces={false}
      showsHorizontalScrollIndicator={false}
      style={s.pager}
      extraData={{ page, pagerHeight }}
      getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
      onLayout={event => { setPagerHeight(event.nativeEvent.layout.height);list.current?.scrollToOffset({ offset: page * width, animated: false }); }}
      onScrollBeginDrag={() => setInteracting(true)}
      onScrollEndDrag={() => setInteracting(false)}
      onMomentumScrollEnd={event => setPage(Math.min(slides.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width))))}
      renderItem={({ item, index }) => <View style={{ width, height: pagerHeight || undefined }} aria-hidden={index !== page} accessibilityElementsHidden={index !== page} importantForAccessibility={index !== page ? 'no-hide-descendants' : 'auto'}><ScrollView style={{ flex: 1 }} contentContainerStyle={[s.slideScroll, small && s.slideScrollSmall]} showsVerticalScrollIndicator={false} directionalLockEnabled>
        <View style={s.copy}>
          <View style={s.eyebrowRow}><View style={s.eyebrowDot} /><Text style={s.eyebrow}>{item.label.toLocaleUpperCase('es')}</Text></View>
          <Text accessibilityRole="header" style={[s.title, small && s.titleSmall]}>{item.title}</Text>
          <Text style={s.subtitle}>{item.subtitle}</Text>
          <View style={s.features}>{features.map((label, featureIndex) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={`Ver ${label.toLowerCase()}`} accessibilityState={{ selected: featureIndex === page }} onPress={() => goTo(featureIndex)} style={({ pressed }) => [s.feature, featureIndex === page && s.featureActive, pressed && s.pressed]}><Ionicons name={slides[featureIndex].icon} size={13} color={featureIndex === page ? '#DCD5FF' : '#C3BDC7'} /><Text style={[s.featureText, featureIndex === page && s.featureTextActive]}>{label}</Text></Pressable>)}</View>
        </View>
      </ScrollView></View>}
    />
    <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={s.progress}><View style={s.dots}>{slides.map((item, index) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Ir a pantalla ${index + 1} de ${slides.length}`} accessibilityState={{ selected: page === index }} onPress={() => goTo(index)} style={s.dotTarget}><View style={[s.dot, page === index && s.dotActive]} /></Pressable>)}</View><View style={s.playback}>{!reduceMotion && <Pressable accessibilityRole="button" accessibilityLabel={autoPaused ? 'Reanudar cambio automático' : 'Pausar cambio automático'} onPress={() => setAutoPaused(value => !value)} style={({ pressed }) => [s.pause, pressed && s.pressed]}><Ionicons name={autoPaused ? 'play' : 'pause'} size={14} color="#FFFFFF" /></Pressable>}<Text accessibilityLiveRegion="polite" style={s.counter}>{String(page + 1).padStart(2, '0')}<Text style={s.counterMuted}> / 03</Text></Text></View></View>
      <Pressable accessibilityRole="button" accessibilityLabel={last ? 'Comenzar e ir al login' : 'Continuar a la siguiente pantalla'} onPress={last ? onFinish : () => goTo(page + 1)} style={({ pressed }) => [s.continue, pressed && s.continuePressed]}><Text style={s.continueText}>{last ? 'Comenzar' : 'Continuar'}</Text><Ionicons name="arrow-forward" size={20} color="#18151E" /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Ya tengo cuenta, iniciar sesión" onPress={onFinish} style={({ pressed }) => [s.login, pressed && s.pressed]}><Text style={s.loginText}>Ya tengo cuenta. <Text style={s.loginStrong}>Iniciar sesión</Text></Text></Pressable>
    </View>
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#151219' }, shade: { backgroundColor: 'rgba(13, 10, 21, 0.23)' }, shadeSmall: { backgroundColor: 'rgba(13, 10, 21, 0.48)' },
  topBar: { paddingHorizontal: 24, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start' }, brand: { fontSize: 32, lineHeight: 40, letterSpacing: -1.7, fontWeight: '600', color: '#FFFFFF' }, registered: { fontSize: 10, color: '#FFFFFF', marginTop: 6, marginLeft: 3 },
  pressed: { opacity: .65 },
  pager: { flex: 1 }, slideScroll: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 28, paddingTop: 36, paddingBottom: 12 }, slideScrollSmall: { paddingTop: 20, paddingBottom: 4 }, copy: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }, eyebrowDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#B9ABFF' }, eyebrow: { fontSize: 10, letterSpacing: 1.8, color: '#E0DAE9', fontWeight: '600' },
  title: { fontSize: 34, lineHeight: 39, fontWeight: '600', letterSpacing: -1.1, color: '#FFFFFF' }, titleSmall: { fontSize: 30, lineHeight: 35, letterSpacing: -1.2 }, subtitle: { fontSize: 13, lineHeight: 20, color: '#D2CBD8', marginTop: 12, maxWidth: 345 },
  features: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 22 }, feature: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(225, 217, 239, 0.22)', paddingHorizontal: 11, paddingVertical: 8, minHeight: 40 }, featureActive: { backgroundColor: 'rgba(158, 134, 255, 0.15)', borderColor: 'rgba(190, 170, 255, 0.65)' }, featureText: { color: '#C3BDC7', fontSize: 10 }, featureTextActive: { color: '#E9E2FF', fontWeight: '600' },
  playback: { flexDirection: 'row', alignItems: 'center', gap: 4 }, pause: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 24, gap: 4, width: '100%', maxWidth: 488, alignSelf: 'center' }, progress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, minHeight: 48 }, dots: { flexDirection: 'row' }, dotTarget: { minWidth: 32, minHeight: 44, justifyContent: 'center', alignItems: 'center' }, dot: { width: 5, height: 5, borderRadius: 4, backgroundColor: '#6C636F' }, dotActive: { width: 22, backgroundColor: '#FFFFFF' }, counter: { color: '#FFFFFF', fontSize: 11, fontWeight: '500', letterSpacing: 1 }, counterMuted: { color: '#8E8596' },
  continue: { minHeight: 56, borderRadius: 18, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, marginBottom: 4 }, continuePressed: { backgroundColor: '#E5DFFF' }, continueText: { color: '#18151E', fontSize: 14, fontWeight: '600' },
  login: { minHeight: 44, paddingVertical: 10, justifyContent: 'center', alignItems: 'center' }, loginText: { fontSize: 11, lineHeight: 18, color: '#AAA2B2' }, loginStrong: { color: '#F5F0FC', fontWeight: '500' },
});
