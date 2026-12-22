import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/api';
import { getLocalDateStr, isCurrentlyOnAir } from '../utils/schedule';

export default function PublicJadwalScreen() {
  const router = useRouter();
  const [programList, setProgramList] = useState<any[]>([]);
  const [jadwalGlobal, setJadwalGlobal] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(new Date());

  // Mendapatkan tanggal lokal hari ini (Format YYYY-MM-DD, tanpa bug UTC)
  const todayStr = getLocalDateStr(now);

  const fetchJadwal = useCallback(() => {
    Promise.all([
      fetch(`${API_URL}/api/jadwal`).then((res) => res.json()),
      fetch(`${API_URL}/api/jadwal-global`).then((res) => res.json()).catch(() => null),
    ])
      .then(([jadwalRes, globalRes]) => {
        if (jadwalRes && Array.isArray(jadwalRes.program)) {
          setProgramList(jadwalRes.program);
        }
        if (globalRes && globalRes.status === 'sukses' && Array.isArray(globalRes.data)) {
          setJadwalGlobal(globalRes.data);
        } else if (jadwalRes && Array.isArray(jadwalRes.jadwal_terisi)) {
          setJadwalGlobal(jadwalRes.jadwal_terisi);
        }
        setNow(new Date());
        setLoading(false);
        setRefreshing(false);
      })
      .catch((err) => {
        console.log("Gagal memuat jadwal:", err);
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchJadwal();
      const interval = setInterval(() => setNow(new Date()), 60000);
      return () => clearInterval(interval);
    }, [fetchJadwal])
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/public' as any);
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Jadwal Program Siaran</Text>
          <View style={{ width: 36 }} /> 
        </View>
        <Text style={styles.headerSub}>Daftar acara edukasi & hiburan yang mengudara di JB Radio.</Text>
      </View>

      {/* DAFTAR PROGRAM */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchJadwal();
            }}
            colors={['#022c22']}
            tintColor="#022c22"
          />
        }
      >
        <Text style={styles.sectionTitle}>📻 Program Unggulan Pekan Ini</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#022c22" style={{ marginTop: 40 }} />
        ) : programList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-clear-outline" size={48} color="#94a3b8" />
            <Text style={styles.emptyText}>Belum ada daftar program siaran.</Text>
          </View>
        ) : (
          programList.map((item, index) => {
            // Cari nama penyiar yang bertugas pada program ini untuk hari ini
            const petugasHariIni = jadwalGlobal.find((g: any) => {
              const tglClean = g.tanggal ? String(g.tanggal).split('T')[0] : '';
              return (
                tglClean === todayStr &&
                String(g.nama_acara || '').toLowerCase().trim() ===
                  String(item.program_siaran || '').toLowerCase().trim()
              );
            });

            // Cek apakah acara ini sedang On Air berdasarkan HARI, JAM aktual, atau status On Air penyiar
            const sedangTayang =
              petugasHariIni?.status === 'On Air' ||
              isCurrentlyOnAir(item.waktu, item.jadwal, now);

            // Jika petugas ada, tampilkan namanya (KAPITAL). Jika belum ada, tampilkan "JB RADIO"
            const namaPenyiarTugas = petugasHariIni && petugasHariIni.nama_penyiar 
              ? String(petugasHariIni.nama_penyiar).toUpperCase() 
              : 'JB RADIO';

            return (
              <View 
                key={item.id ?? index} 
                style={[
                  styles.programCard, 
                  sedangTayang && styles.programCardActive
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View style={{flex: 1, marginRight: 10}}>
                    <Text style={styles.programName}>{item.program_siaran}</Text>
                    <Text style={styles.penyiarText}>🎙️ Petugas: {namaPenyiarTugas}</Text>
                  </View>

                  <View style={{alignItems: 'flex-end', gap: 6}}>
                    {sedangTayang && (
                      <View style={styles.liveBadge}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveText}>SEDANG SIARAN</Text>
                      </View>
                    )}
                    <View style={styles.timeBadge}>
                      <Ionicons name="time-outline" size={12} color="#059669" style={{ marginRight: 4 }} />
                      <Text style={styles.timeText}>{item.waktu || 'Jadwal Fleksibel'}</Text>
                    </View>
                  </View>
                </View>
                
                <Text style={styles.genreText}>
                  🎵 {item.jenis_musik || 'Edukasi & Musik'}
                  {item.jadwal ? ` • 🗓️ ${item.jadwal}` : ''}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerCard: {
    backgroundColor: '#022c22',
    paddingTop: 55,
    paddingBottom: 25,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 5,
  },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  backButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: 'bold', color: '#fff' },
  headerSub: { fontSize: 11, color: '#cbd5e1', textAlign: 'center', paddingHorizontal: 10 },

  scrollContent: { padding: 20 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', marginBottom: 15 },

  programCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
  },
  programCardActive: {
    borderColor: '#f59e0b',
    backgroundColor: '#fffbeb',
    borderWidth: 1.5,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  programName: { fontSize: 15, fontWeight: 'bold', color: '#022c22', marginBottom: 3 },
  penyiarText: { fontSize: 12, fontWeight: 'bold', color: '#059669' },

  liveBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f59e0b', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff', marginRight: 4 },
  liveText: { fontSize: 9, fontWeight: 'bold', color: '#fff', letterSpacing: 0.5 },

  timeBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: '#a7f3d0' },
  timeText: { fontSize: 11, fontWeight: 'bold', color: '#059669' },
  genreText: { fontSize: 12, color: '#64748b' },

  emptyBox: { alignItems: 'center', justifyContent: 'center', marginTop: 40 },
  emptyText: { color: '#64748b', fontSize: 13, marginTop: 10 },
});