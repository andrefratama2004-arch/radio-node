import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/api';
import { showConfirm } from '../utils/alert';

export default function AkunScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const currentUserId = params.userId;
  
  // State profil utama
  const [namaPenyiar, setNamaPenyiar] = useState('Memuat...');
  const [universitasPenyiar, setUniversitasPenyiar] = useState('Memuat...');
  const [waktuMagang, setWaktuMagang] = useState('Memuat...');
  const [loadingProfil, setLoadingProfil] = useState(true);

  // Ambil data profil langsung dari database berdasarkan ID penyiar agar selalu sinkron
  useEffect(() => {
    if (!currentUserId) {
      setLoadingProfil(false);
      return;
    }

    fetch(`${API_URL}/api/profil/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && data.profil) {
          setNamaPenyiar(data.profil.nama || params.namaPenyiar || 'PENYIAR MAGANG');
          setUniversitasPenyiar(data.profil.universitas || params.universitasPenyiar || 'KAMPUS MITRA');
          setWaktuMagang(data.profil.waktu_magang || params.waktuMagang || 'Siklus Magang Aktif');
        } else {
          // Fallback ke parameter router jika fetch gagal
          setNamaPenyiar(String(params.namaPenyiar || 'PENYIAR MAGANG'));
          setUniversitasPenyiar(String(params.universitasPenyiar || 'KAMPUS MITRA'));
          setWaktuMagang(String(params.waktuMagang || 'Siklus Magang Aktif'));
        }
        setLoadingProfil(false);
      })
      .catch((err) => {
        console.log("Gagal ambil profil:", err);
        // Fallback aman jika server offline
        setNamaPenyiar(String(params.namaPenyiar || 'PENYIAR MAGANG'));
        setUniversitasPenyiar(String(params.universitasPenyiar || 'KAMPUS MITRA'));
        setWaktuMagang(String(params.waktuMagang || 'Siklus Magang Aktif'));
        setLoadingProfil(false);
      });
  }, [currentUserId]);

  const handleLogout = () => {
    showConfirm("Logout", "Yakin ingin keluar dari portal JB Radio?", () => {
      router.replace('/login' as any);
    }, "Keluar");
  };

  return (
    <View style={styles.container}>
      {/* HEADER AKUN */}
      <View style={styles.headerCard}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatarBox}>
            <Ionicons name="person" size={40} color="#022c22" />
          </View>
        </View>

        {loadingProfil ? (
          <ActivityIndicator size="small" color="#d4af37" style={{marginVertical: 15}} />
        ) : (
          <>
            <Text style={styles.nameText}>{String(namaPenyiar).toUpperCase()}</Text>
            <Text style={styles.instansiText}>{String(universitasPenyiar).toUpperCase()}</Text>
            <View style={styles.badgeMagang}>
              <Text style={styles.badgeMagangText}>🗓️ {waktuMagang}</Text>
            </View>
          </>
        )}
      </View>

      {/* KONTEN MENU INFORMASI AKUN */}
      <ScrollView style={styles.contentArea} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>⚙️ Informasi & Pengaturan</Text>

        <View style={styles.menuCard}>
          <View style={styles.menuItem}>
            <Ionicons name="id-card-outline" size={20} color="#022c22" style={styles.menuIcon} />
            <View style={{flex: 1}}>
              <Text style={styles.menuLabel}>ID Pengguna / Penyiar</Text>
              <Text style={styles.menuValue}>ID: {currentUserId || '-'}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <Ionicons name="shield-checkmark-outline" size={20} color="#022c22" style={styles.menuIcon} />
            <View style={{flex: 1}}>
              <Text style={styles.menuLabel}>Status Akun</Text>
              <Text style={styles.menuValue}>Aktif (Penyiar Magang Balai Tekkomdik)</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <Ionicons name="radio-outline" size={20} color="#022c22" style={styles.menuIcon} />
            <View style={{flex: 1}}>
              <Text style={styles.menuLabel}>Aplikasi Versi</Text>
              <Text style={styles.menuValue}>JB Radio v1.2.0 (Mobile & Web)</Text>
            </View>
          </View>
        </View>

        {/* TOMBOL LOGOUT */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#ef4444" style={{marginRight: 8}} />
          <Text style={styles.logoutText}>Keluar dari Akun</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* BOTTOM NAVIGATION */}
      <View style={styles.bottomNavContainer}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push({ pathname: '/profil', params: { userId: currentUserId, namaPenyiar, universitasPenyiar, waktuMagang } })}>
          <Ionicons name="home-outline" size={24} color="#64748b" />
          <Text style={styles.navText}>Beranda</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem} onPress={() => router.push({ pathname: '/riwayat', params: { userId: currentUserId, namaPenyiar, universitasPenyiar, waktuMagang } })}>
          <Ionicons name="time-outline" size={24} color="#64748b" />
          <Text style={styles.navText}>Riwayat</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="person" size={24} color="#022c22" />
          <Text style={[styles.navText, { color: '#022c22', fontWeight: 'bold' }]}>Akun</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerCard: { 
    backgroundColor: '#022c22', 
    paddingTop: 55, 
    paddingBottom: 30, 
    paddingHorizontal: 20, 
    alignItems: 'center', 
    borderBottomLeftRadius: 32, 
    borderBottomRightRadius: 32,
    elevation: 6
  },
  avatarContainer: { marginBottom: 12 },
  avatarBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#d4af37', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#fff' },
  nameText: { fontSize: 18, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 4 },
  instansiText: { fontSize: 12, color: '#d4af37', fontWeight: '600', textAlign: 'center', marginBottom: 12 },
  badgeMagang: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  badgeMagangText: { fontSize: 11, color: '#fff' },

  contentArea: { flex: 1, padding: 20 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', marginBottom: 12 },
  
  menuCard: { backgroundColor: '#fff', borderRadius: 20, padding: 15, borderWidth: 1, borderColor: '#e2e8f0', elevation: 2, marginBottom: 20 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  menuIcon: { marginRight: 15, backgroundColor: '#f0fdf4', padding: 8, borderRadius: 10 },
  menuLabel: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  menuValue: { fontSize: 14, color: '#0f172a', fontWeight: 'bold', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 4 },

  logoutButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fef2f2', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#fecaca' },
  logoutText: { color: '#dc2626', fontSize: 14, fontWeight: 'bold' },

  bottomNavContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 65, backgroundColor: '#fff', flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e2e8f0', elevation: 10, paddingBottom: 5 },
  navItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navText: { fontSize: 10, color: '#64748b', fontWeight: '600', marginTop: 3 }
});