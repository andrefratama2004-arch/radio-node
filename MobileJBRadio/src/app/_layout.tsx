import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';

// Mencegah splash screen tertutup sendiri sebelum aplikasi siap
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  
  useEffect(() => {
    // Memastikan splash screen langsung bersembunyi saat layout selesai dirender
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="admin" />
        <Stack.Screen name="akun" />
        <Stack.Screen name="explore" />
        <Stack.Screen name="profil" />
        <Stack.Screen name="public" />
        <Stack.Screen name="public-jadwal" />
        <Stack.Screen name="public-pesan" />
        <Stack.Screen name="riwayat" />
        <Stack.Screen name="tambah-jadwal" />
      </Stack>
    </ThemeProvider>
  );
}