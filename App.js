import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Dimensions, Image, Animated, Easing } from 'react-native';
import { supabase } from './src/lib/supabase';
import HomeScreen from './src/screens/HomeScreen';
import AuthScreen from './src/screens/AuthScreen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

// Ekran yüksekliğini alıyoruz ki splash'i ne kadar yukarı iteceğimizi bilelim
const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('screen');

// 1. Native Splash'in otomatik kapanmasını engelle
SplashScreen.preventAutoHideAsync();

export default function App() {
  const [session, setSession] = useState(null);
  const [appIsReady, setAppIsReady] = useState(false);
  const [animationFinished, setAnimationFinished] = useState(false);

  // Animasyon değeri (0'dan 1'e gidecek)
  const splashAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    async function prepare() {
      try {
        // Oturum kontrolü (Hızlıca)
        const { data: { session } } = await supabase.auth.getSession();
        setSession(session);
        supabase.auth.onAuthStateChange((_event, session) => {
          setSession(session);
        });
        
        // Burada yapay gecikme (setTimeout) YOK. 
        // Hazır olur olmaz animasyona başlayacağız.

      } catch (e) {
        console.warn(e);
      } finally {
        setAppIsReady(true);
      }
    }
    prepare();
  }, []);

  // Animasyonu başlatan fonksiyon
  const startSplashAnimation = () => {
    Animated.timing(splashAnimation, {
      toValue: 1, // 0'dan 1'e git
      duration: 800, // 0.8 saniye sürsün (Hızı buradan ayarla)
      useNativeDriver: true, // Performans için şart
      easing: Easing.bezier(0.25, 0.1, 0.25, 1), // Yumuşak bir kayma efekti
    }).start(() => {
      // Animasyon bitince:
      setAnimationFinished(true); // Sahte ekranı tamamen kaldır
    });
  };

  const onLayoutRootView = useCallback(async () => {
    if (appIsReady) {
      // Uygulama hazır, native splash'i gizle ve animasyonu başlat
      await SplashScreen.hideAsync();
      startSplashAnimation();
    }
  }, [appIsReady]);

  if (!appIsReady) {
    return null;
  }

  // --- ANİMASYON HESAPLAMALARI ---

  // 1. Splash Ekranının Hareketi (Yukarı Kayma)
  // Animasyon 0 iken Y konumu 0 (yerinde), 1 olduğunda -SCREEN_HEIGHT (ekranın tamamen üstünde)
  const splashTranslateY = splashAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -SCREEN_HEIGHT], 
  });

  // 2. Ana Uygulamanın Hareketi (Aşağıdan Gelme)
  // Animasyon 0 iken Y konumu 100 (biraz aşağıda), 1 olduğunda 0 (yerinde)
  const appTranslateY = splashAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [100, 0], 
  });

  // 3. Ana Uygulamanın Opaklığı (Belirme)
  const appOpacity = splashAnimation.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.5, 1], // Yavaşça görünür ol
  });


  return (
    <SafeAreaProvider onLayout={onLayoutRootView}>
      <StatusBar style="light" />
      
      {/* ANA UYGULAMA KATMANI (Animated.View içine aldık) */}
      <Animated.View 
        style={[
          styles.container, 
          { 
            transform: [{ translateY: appTranslateY }], // Aşağıdan yukarı gelme efekti
            opacity: appOpacity // Belirme efekti
          }
        ]}
      >
        {session && session.user ? <HomeScreen session={session} /> : <AuthScreen />}
      </Animated.View>


      {/* SAHTE SPLASH EKRANI KATMANI */}
      {/* Animasyon bitmediyse göster */}
      {!animationFinished && (
        <Animated.View
          style={[
            styles.splashContainer,
            {
              // Yukarı kayma hareketini uygula
              transform: [{ translateY: splashTranslateY }],
            },
          ]}
        >
          {/* Burası app.json'daki splash ayarlarının aynısı olmalı */}
          <Image
            source={require('./assets/splash.png')} // RESİM YOLUNU KONTROL ET
            style={styles.splashImage}
            resizeMode="contain"
          />
        </Animated.View>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212', // Uygulama arka plan rengi
  },
  splashContainer: {
    ...StyleSheet.absoluteFillObject, // Ekranı tamamen kapla
    backgroundColor: '#121212', // Splash arka plan rengi (app.json ile aynı olmalı)
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10, // En üstte durması için
  },
  splashImage: {
    width: SCREEN_WIDTH * 0.8, // Resim genişliği (ayarlayabilirsin)
    height: SCREEN_HEIGHT * 0.8,
  },
});