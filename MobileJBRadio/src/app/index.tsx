import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    // Begitu aplikasi dibuka / di-scan via QR Code, langsung arahkan otomatis ke beranda pendengar publik
    router.replace('/public' as any);
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#34d399" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#050e0b', 
    justifyContent: 'center', 
    alignItems: 'center' 
  }
});