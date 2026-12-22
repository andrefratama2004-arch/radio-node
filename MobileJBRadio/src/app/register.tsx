import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/api';
import { showAlert } from '../utils/alert';

export default function RegisterScreen() {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [universitas, setUniversitas] = useState('');
  const [password, setPassword] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [secureText, setSecureText] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!nama || !universitas || !password || !tanggalMulai || !tanggalSelesai) {
      showAlert('Perhatian', 'Semua kolom formulir pendaftaran wajib diisi!');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama,
          universitas,
          password,
          tanggal_mulai: tanggalMulai,
          tanggal_selesai: tanggalSelesai,
        }),
      });

      const json = await response.json();
      setLoading(false);

      if (json.status === 'sukses') {
        showAlert('Berhasil', 'Akun magang berhasil dibuat! Silakan masuk.', () =>
          router.replace('/login' as any)
        );
      } else {
        showAlert('Gagal Daftar', json.pesan || 'Terjadi kesalahan pada server.');
      }
    } catch (error) {
      setLoading(false);
      showAlert('Error Koneksi', 'Gagal terhubung ke server Node.js. Periksa jaringan Anda.');
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        
        {/* HEADER BRANDING */}
        <View style={styles.brandContainer}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>jb<Text style={{color: '#d4af37'}}>radio</Text></Text>
          </View>
          <Text style={styles.appTitle}>Pendaftaran Akun Magang</Text>
          <Text style={styles.appSubtitle}>Balai Tekkomdik Dinas Dikpora DIY</Text>
        </View>

        {/* KARTU FORM REGISTER */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Buat Akun Baru</Text>
          <Text style={styles.formSub}>Daftarkan diri Anda sebagai penyiar magang resmi</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Nama Lengkap Penyiar</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="person-outline" size={20} color="#64748b" style={styles.inputIcon} />
              <TextInput 
                style={styles.textInput} 
                placeholder="Contoh: Andre Fratama" 
                placeholderTextColor="#94a3b8"
                value={nama}
                onChangeText={setNama}
                autoCapitalize="words"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Asal Universitas / Instansi</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="school-outline" size={20} color="#64748b" style={styles.inputIcon} />
              <TextInput 
                style={styles.textInput} 
                placeholder="Contoh: UNU Yogyakarta" 
                placeholderTextColor="#94a3b8"
                value={universitas}
                onChangeText={setUniversitas}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password Akun</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={20} color="#64748b" style={styles.inputIcon} />
              <TextInput 
                style={[styles.textInput, {flex: 1}]} 
                placeholder="Buat password aman..." 
                placeholderTextColor="#94a3b8"
                secureTextEntry={secureText}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setSecureText(!secureText)} style={{padding: 5}}>
                <Ionicons name={secureText ? "eye-off-outline" : "eye-outline"} size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, {flex: 1, marginRight: 8}]}>
              <Text style={styles.inputLabel}>Mulai Magang</Text>
              {Platform.OS === 'web' ? (
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc',
                    fontSize: '13px',
                    color: '#0f172a',
                    fontFamily: 'inherit',
                  }}
                />
              ) : (
                <View style={styles.inputWrapper}>
                  <TextInput 
                    style={styles.textInput} 
                    placeholder="YYYY-MM-DD" 
                    placeholderTextColor="#94a3b8"
                    value={tanggalMulai}
                    onChangeText={setTanggalMulai}
                  />
                </View>
              )}
            </View>

            <View style={[styles.inputGroup, {flex: 1, marginLeft: 8}]}>
              <Text style={styles.inputLabel}>Selesai Magang</Text>
              {Platform.OS === 'web' ? (
                <input
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc',
                    fontSize: '13px',
                    color: '#0f172a',
                    fontFamily: 'inherit',
                  }}
                />
              ) : (
                <View style={styles.inputWrapper}>
                  <TextInput 
                    style={styles.textInput} 
                    placeholder="YYYY-MM-DD" 
                    placeholderTextColor="#94a3b8"
                    value={tanggalSelesai}
                    onChangeText={setTanggalSelesai}
                  />
                </View>
              )}
            </View>
          </View>

          <TouchableOpacity style={styles.registerBtn} onPress={handleRegister} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color="#090d16" />
            ) : (
              <Text style={styles.registerBtnText}>DAFTAR SEKARANG</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* KEMBALI KE LOGIN */}
        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>Sudah punya akun resmi?</Text>
          <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/login' as any))}>
            <Text style={styles.loginLinkText}>Masuk ke Portal 👈</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#004d40' },
  scrollContainer: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 30, paddingBottom: 40 },
  
  brandContainer: { alignItems: 'center', marginBottom: 20 },
  logoBadge: { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 10, marginBottom: 10, elevation: 4 },
  logoText: { fontSize: 22, fontWeight: 'bold', color: '#004d40', fontStyle: 'italic' },
  appTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', letterSpacing: 0.5 },
  appSubtitle: { fontSize: 11, color: '#cbd5e1', marginTop: 2 },

  formCard: { backgroundColor: '#fff', borderRadius: 24, padding: 22, elevation: 8, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 15 },
  formTitle: { fontSize: 17, fontWeight: 'bold', color: '#0f172a', marginBottom: 2 },
  formSub: { fontSize: 11, color: '#64748b', marginBottom: 18 },

  inputGroup: { marginBottom: 14 },
  rowInputs: { flexDirection: 'row', justifyContent: 'space-between' },
  inputLabel: { fontSize: 11, fontWeight: 'bold', color: '#334155', marginBottom: 5 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 12 },
  inputIcon: { marginRight: 8 },
  textInput: { flex: 1, paddingVertical: 12, fontSize: 13, color: '#0f172a' },

  registerBtn: { backgroundColor: '#d4af37', paddingVertical: 15, borderRadius: 12, alignItems: 'center', marginTop: 10, elevation: 3 },
  registerBtnText: { color: '#090d16', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },

  footerContainer: { alignItems: 'center', marginTop: 20 },
  footerText: { color: '#cbd5e1', fontSize: 12 },
  loginLinkText: { color: '#d4af37', fontSize: 13, fontWeight: 'bold', marginTop: 3 }
});