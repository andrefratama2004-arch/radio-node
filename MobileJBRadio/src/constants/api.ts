import Constants from 'expo-constants';
import { Platform } from 'react-native';

const FALLBACK_IP = '10.36.77.91';
const PORT = 3000;

function getApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // Ambil IP laptop otomatis dari host Expo saat development (agar tidak perlu ganti manual tiap pindah Wi-Fi)
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:${PORT}`;
    }
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:${PORT}`;
  }

  return `http://${FALLBACK_IP}:${PORT}`;
}

export const API_URL = getApiUrl();
export const STREAM_URL = 'https://live.jbradio.jogjabelajar.org/stream';
