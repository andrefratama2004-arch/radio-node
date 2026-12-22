import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/api';
import { showAlert } from '../utils/alert';

export default function LoginScreen() {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [password, setPassword] = useState('');
  const [secureText, setSecureText] = useState(true);
  const [loading, setLoading] = useState(false);

  const formatTanggalClean = (tglStr: string) => {
    if (!tglStr) return 'Aktif';
    const cleanStr = tglStr.includes('T') ? tglStr.split('T')[0] : tglStr.split(' ')[0];
    const parts = cleanStr.split('-');
    if (parts.length === 3) {
      const tahun = parts[0];
      const bulanAngka = parseInt(parts[1], 10);
      const hari = parts[2];
      const namaBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
      return `${hari} ${namaBulan[bulanAngka - 1]} ${tahun}`;
    }
    return cleanStr;
  };

  const handleLogin = async () => {
    if (!nama || !password) {
      showAlert('Perhatian', 'Nama Penyiar dan Password wajib diisi!');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama, password }),
      });

      const json = await response.json();
      setLoading(false);

      if (json.status === 'sukses') {
        // Pengecekan Role: Jika Admin, arahkan ke dashboard admin mobile
        if (json.data.role === 'admin') {
          router.replace('/admin' as any);
        } else {
          // Jika User / Penyiar Magang, arahkan ke profil masing-masing
          const tglMulaiFormatted = formatTanggalClean(json.data.tanggal_mulai);
          const tglSelesaiFormatted = formatTanggalClean(json.data.tanggal_selesai);

          router.replace({
            pathname: '/profil',
            params: {
              userId: json.data.id,
              namaPenyiar: json.data.nama,
              universitasPenyiar: json.data.universitas || 'KAMPUS MITRA',
              waktuMagang: `${tglMulaiFormatted} s/d ${tglSelesaiFormatted}`,
            },
          });
        }
      } else {
        showAlert('Gagal Masuk', json.pesan || 'Nama Penyiar atau Password salah.');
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
        
        {/* BRANDING LOGO */}
        <View style={styles.brandContainer}>
          <View style={styles.logoPureWrapper}>
            <Image 
              source={require('../../assets/images/jbradio-logo.png')} 
              style={styles.logoImage} 
              resizeMode="contain"
            />
          </View>
          <Text style={styles.appTitle}>Jogja Belajar Radio</Text>
          <Text style={styles.appSubtitle}>Generasi Cerdas Masa Depan</Text>
        </View>

        {/* KARTU FORM LOGIN */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Masuk Akun</Text>
          <Text style={styles.formSub}>Silakan masukkan kredensial resmi Anda</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Nama Pengguna / Penyiar</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="person-outline" size={20} color="#64748b" style={styles.inputIcon} />
              <TextInput 
                style={styles.textInput} 
                placeholder="Contoh: Andre Fratama / Admin" 
                placeholderTextColor="#94a3b8"
                value={nama}
                onChangeText={setNama}
                autoCapitalize="none"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={20} color="#64748b" style={styles.inputIcon} />
              <TextInput 
                style={[styles.textInput, {flex: 1}]} 
                placeholder="Masukkan password..." 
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

          <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color="#090d16" />
            ) : (
              <Text style={styles.loginBtnText}>MASUK PORTAL</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* KEMBALI KE BERANDA PUBLIK */}
        <TouchableOpacity 
          style={styles.publicModeBtn} 
          onPress={() => router.push('/public' as any)}
        >
          <Ionicons name="radio-outline" size={18} color="#d4af37" style={{ marginRight: 8 }} />
          <Text style={styles.publicModeBtnText}>Kembali ke Beranda Publik</Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#022c22' }, 
  scrollContainer: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 40, paddingBottom: 40 },
  brandContainer: { alignItems: 'center', marginBottom: 25 },
  logoPureWrapper: { backgroundColor: 'transparent', marginBottom: 8, alignItems: 'center', justifyContent: 'center' },
  logoImage: { width: 200, height: 65 },
  appTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', letterSpacing: 0.5 },
  appSubtitle: { fontSize: 12, color: '#cbd5e1', marginTop: 4 },
  formCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24, elevation: 8, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 15 },
  formTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', marginBottom: 4 },
  formSub: { fontSize: 12, color: '#64748b', marginBottom: 20 },
  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 12 },
  inputIcon: { marginRight: 10 },
  textInput: { flex: 1, paddingVertical: 14, fontSize: 14, color: '#0f172a' },
  loginBtn: { backgroundColor: '#d4af37', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 10, elevation: 3 },
  loginBtnText: { color: '#090d16', fontWeight: 'bold', fontSize: 15, letterSpacing: 1 },
  publicModeBtn: { flexDirection: 'row', backgroundColor: 'rgba(212, 175, 55, 0.15)', borderWidth: 1, borderColor: '#d4af37', borderRadius: 14, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  publicModeBtnText: { color: '#d4af37', fontWeight: 'bold', fontSize: 13 }
});