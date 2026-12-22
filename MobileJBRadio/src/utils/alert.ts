import { Alert, Platform } from 'react-native';

/**
 * Menampilkan dialog notifikasi yang bekerja di Web (window.alert) maupun Mobile (Alert.alert).
 */
export function showAlert(title: string, message?: string, onOk?: () => void) {
  if (Platform.OS === 'web') {
    const text = message ? `${title}\n\n${message}` : title;
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(text);
    }
    if (onOk) onOk();
    return;
  }

  Alert.alert(
    title,
    message,
    onOk ? [{ text: 'OK', onPress: onOk }] : undefined
  );
}

/**
 * Menampilkan dialog konfirmasi (Ya / Batal) yang bekerja di Web maupun Mobile.
 */
export function showConfirm(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmText = 'Ya'
) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (window.confirm(`${title}\n\n${message}`)) {
        onConfirm();
      }
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Batal', style: 'cancel' },
    { text: confirmText, onPress: onConfirm },
  ]);
}
