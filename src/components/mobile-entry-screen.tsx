import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from './auth-provider';
import { MobileOnboardingScreen } from './mobile-onboarding-screen';
import { NativeLoginScreen } from './native-login-screen';

const INTRO_KEY = 'nego.mobile.intro.v1';

export function MobileEntryScreen() {
  const { session, loading, recovery } = useAuth();
  const [stage, setStage] = useState<'loading' | 'intro' | 'login'>('loading');
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(INTRO_KEY).then(value => { if (active) setStage(value === 'seen' ? 'login' : 'intro'); }).catch(() => { if (active) setStage('intro'); });
    return () => { active = false; };
  }, []);
  if (loading || stage === 'loading') return <View style={{ flex: 1, backgroundColor: '#151219', justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator color="#FFFFFF" accessibilityLabel="Preparando tu entrada" /></View>;
  if (session && recovery) return <Redirect href="/restablecer-clave" />;
  if (session) return <Redirect href="/dashboard" />;
  const finish = () => {
    setStage('login');
    // Local presentation preference only; authentication storage is unchanged.
    void AsyncStorage.setItem(INTRO_KEY, 'seen').catch(() => {});
  };
  return stage === 'intro' ? <MobileOnboardingScreen onFinish={finish} /> : <NativeLoginScreen onShowIntro={() => setStage('intro')} />;
}
