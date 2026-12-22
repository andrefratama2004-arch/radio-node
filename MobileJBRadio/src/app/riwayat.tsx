import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Linking, Image, Platform } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons'; 
import { API_URL } from '../constants/api';
import { showAlert } from '../utils/alert';

export default function RiwayatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // Mengambil parameter pengguna secara lengkap termasuk universitas & waktu magang
  const currentUserId = params.userId;
  const namaPenyiar = params.namaPenyiar || 'PENYIAR MAGANG';
  const universitasPenyiar = params.universitasPenyiar || 'KAMPUS MITRA';
  const waktuMagang = params.waktuMagang || 'Siklus Magang Aktif';

  const [riwayatList, setRiwayatList] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRiwayatSelesai = () => {
    if (!currentUserId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    fetch(`${API_URL}/api/riwayat/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.riwayat_selesai)) {
          setRiwayatList(data.riwayat_selesai);
        } else {
          setRiwayatList([]);
        }
        setLoading(false);
        setRefreshing(false);
      })
       .catch((err) => {
        console.log("Error fetch riwayat:", err);
        setLoading(false);
        setRefreshing(false);
      });
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchRiwayatSelesai();
    }, [currentUserId])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchRiwayatSelesai();
  };

  const handleBukaNaskah = (filename: string) => {
    if (!filename) {
      showAlert("Informasi", "Tidak ada file naskah yang diunggah pada sesi ini.");
      return;
    }
    const pdfUrl = `${API_URL}/uploads/${filename}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    Linking.openURL(pdfUrl).catch(() => {
      showAlert("Error", "Gagal membuka file naskah di browser.");
    });
  };

  return (
    <View style={styles.container}>
      {/* HEADER KARTU DENGAN WARNA HIJAU ELEGAN & PURE LOGO TANPA KOTAK PUTIH */}
      <View style={styles.headerCard}>
        <View style={styles.logoContainer}>
          <Image 
            source={require('../../assets/images/jbradio-logo.png')} 
            style={styles.logoImage} 
            resizeMode="contain"
          />
        </View>
        <Text style={styles.welcomeText}>ARSIP RIWAYAT SIARAN</Text>
        <Text style={styles.nameText}>{String(namaPenyiar).toUpperCase()}</Text>
      </View>

      {/* KONTEN DAFTAR RIWAYAT */}
      <ScrollView 
        style={styles.scrollArea} 
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#022c22']} />}
      >
        <Text style={styles.sectionTitle}>📜 Daftar Siaran Selesai</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#022c22" style={{ marginVertical: 30 }} />
        ) : riwayatList.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="folder-open-outline" size={50} color="#94a3b8" />
            <Text style={styles.emptyText}>Belum ada riwayat siaran yang diselesaikan.</Text>
          </View>
        ) : (
          riwayatList.map((item, index) => {
            // Membersihkan teks catatan supaya tulisan tanggal kembar hilang
            let catatanBersih = item?.catatan_penyiar || '-';
            catatanBersih = catatanBersih.replace(/Tgl:\s*[\d-]+\s*\|\s*/gi, '').trim();

            return (
              <View key={index} style={styles.historyCard}>
                <View style={styles.cardTopRow}>
                  <Text style={styles.showTitle} numberOfLines={1}>{item.nama_acara}</Text>
                  <View style={styles.badgeSelesai}>
                    <Text style={styles.badgeText}>Selesai ✅</Text>
                  </View>
                </View>

                <Text style={styles.showDetail}>🎵 {item.jenis_musik} • 🕒 {item.waktu}</Text>
                <Text style={styles.showDate}>🗓️ Tanggal Siaran: {item.tanggal}</Text>
                <Text style={styles.showNotes} numberOfLines={2}>
                  📝 {catatanBersih ? catatanBersih : 'Tidak ada catatan'}
                </Text>

                {item.file_laporan ? (
                  <TouchableOpacity style={styles.fileBtn} onPress={() => handleBukaNaskah(item.file_laporan)}>
                    <Ionicons name="document-text" size={16} color="#022c22" style={{marginRight: 6}} />
                    <Text style={styles.fileBtnText}>Buka Naskah Siaran (PDF)</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.noFileText}>📁 Tidak ada naskah diunggah</Text>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* BOTTOM NAVIGATION - MEMBAWA PARAMETER LENGKAP */}
      <View style={styles.bottomNavContainer}>
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => router.push({ 
            pathname: '/profil', 
            params: { userId: currentUserId, namaPenyiar, universitasPenyiar, waktuMagang } 
          })}
        >
          <Ionicons name="home-outline" size={24} color="#64748b" />
          <Text style={styles.navText}>Beranda</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="time" size={24} color="#022c22" />
          <Text style={[styles.navText, { color: '#022c22', fontWeight: 'bold' }]}>Riwayat</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => router.push({ 
            pathname: '/akun', 
            params: { userId: currentUserId, namaPenyiar, universitasPenyiar, waktuMagang } 
          })}
        >
          <Ionicons name="person-outline" size={24} color="#64748b" />
          <Text style={styles.navText}>Akun</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerCard: { 
    backgroundColor: '#022c22', 
    padding: 20, 
    paddingTop: 50, 
    borderBottomLeftRadius: 32, 
    borderBottomRightRadius: 32, 
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10
  },
  logoContainer: { 
    backgroundColor: 'transparent', 
    alignSelf: 'flex-start', 
    marginBottom: 12 
  },
  logoImage: { 
    width: 130, 
    height: 40, 
  },
  welcomeText: { fontSize: 9, color: '#cbd5e1', fontWeight: 'bold', letterSpacing: 1.2 },
  nameText: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginTop: 2 },

  scrollArea: { flex: 1 },
  contentContainer: { padding: 20, paddingBottom: 100 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 15 },

  historyCard: { backgroundColor: '#fff', borderRadius: 16, padding: 15, marginBottom: 15, borderWidth: 1, borderColor: '#e2e8f0', elevation: 2 },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  showTitle: { fontSize: 15, fontWeight: 'bold', color: '#022c22', flex: 1, marginRight: 10 },
  badgeSelesai: { backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#a7f3d0' },
  badgeText: { fontSize: 10, fontWeight: 'bold', color: '#059669' },

  showDetail: { fontSize: 12, color: '#475569', marginBottom: 4 },
  showDate: { fontSize: 12, color: '#64748b', marginBottom: 6 },
  showNotes: { fontSize: 12, color: '#64748b', fontStyle: 'italic', marginBottom: 12, backgroundColor: '#f8fafc', padding: 8, borderRadius: 6 },

  fileBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdf4', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#bbf7d0', justifyContent: 'center' },
  fileBtnText: { color: '#15803d', fontSize: 12, fontWeight: 'bold' },
  noFileText: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic' },

  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 40 },
  emptyText: { color: '#64748b', fontSize: 13, marginTop: 10 },

  bottomNavContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 65, backgroundColor: '#fff', flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e2e8f0', elevation: 10, paddingBottom: 5 },
  navItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navText: { fontSize: 10, color: '#64748b', fontWeight: '600', marginTop: 3 }
});