import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/api';
import { showAlert } from '../utils/alert';

export default function PublicPesanScreen() {
  const router = useRouter();

  const [namaPendengar, setNamaPendengar] = useState('');
  const [asalKota, setAsalKota] = useState('');
  const [pesanRequest, setPesanRequest] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [livePesanList, setLivePesanList] = useState<any[]>([]);

  const fetchLivePesan = () => {
    fetch(`${API_URL}/api/pesan/live`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setLivePesanList(data.data);
        }
        setRefreshing(false);
      })
      .catch((err) => {
        console.log("Gagal memuat live pesan:", err);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    fetchLivePesan();
    const interval = setInterval(fetchLivePesan, 5000);
    return () => clearInterval(interval);
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLivePesan();
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/public' as any);
    }
  };

  const handleKirimPesan = () => {
    if (!namaPendengar.trim() || !pesanRequest.trim() || !asalKota.trim()) {
      showAlert("Peringatan", "Nama, Wilayah, dan isi pesan/request wajib diisi ya, Sobat!");
      return;
    }

    setLoading(true);

    fetch(`${API_URL}/api/pesan/kirim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nama: namaPendengar,
        wilayah: asalKota,
        pesan: pesanRequest
      })
    })
      .then((res) => res.json())
      .then((json) => {
        setLoading(false);
        if (json.status === 'sukses') {
          setPesanRequest('');
          fetchLivePesan();
          showAlert("Berhasil Terkirim! 🚀", "Pesan dan request lagu Abang/Kakak sudah masuk ke ruang siaran.");
        } else {
          showAlert("Gagal", json.pesan || "Terjadi kesalahan.");
        }
      })
      .catch((err) => {
        setLoading(false);
        showAlert("Koneksi Error", "Gagal terhubung ke server backend.");
      });
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sapa & Request Lagu</Text>
          <View style={{ width: 36 }} /> 
        </View>
        <Text style={styles.headerSub}>Kirimkan salam atau lagu favoritmu untuk didengar penyiar on-air.</Text>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#022c22']} tintColor="#022c22" />}
      >
        {/* FORMULIR KIRIM PESAN RINGKAS */}
        <View style={styles.formCard}>
          <Text style={styles.formCardTitle}>💬 Kirim Pesan ke Studio</Text>

          <View style={styles.rowInput}>
            <TextInput 
              style={[styles.input, { flex: 1, marginRight: 8 }]} 
              placeholder="Nama Panggilan" 
              placeholderTextColor="#94a3b8"
              value={namaPendengar}
              onChangeText={setNamaPendengar}
            />
            <TextInput 
              style={[styles.input, { flex: 1, marginLeft: 8 }]} 
              placeholder="Asal Wilayah/Kota" 
              placeholderTextColor="#94a3b8"
              value={asalKota}
              onChangeText={setAsalKota}
            />
          </View>

          <TextInput 
            style={[styles.input, { height: 75, textAlignVertical: 'top', marginTop: 10 }]} 
            placeholder="Tulis salam atau request lagu di sini..." 
            placeholderTextColor="#94a3b8"
            multiline
            value={pesanRequest}
            onChangeText={setPesanRequest}
          />

          <TouchableOpacity style={styles.submitButton} onPress={handleKirimPesan} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color="#d4af37" />
            ) : (
              <>
                <Ionicons name="send" size={15} color="#d4af37" style={{ marginRight: 6 }} />
                <Text style={styles.submitButtonText}>KIRIM PESAN</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* KOTAK BESAR UTAMA UNTUK LIVE CHAT PUBLIK */}
        <View style={styles.chatContainerBox}>
          <View style={styles.chatHeaderBox}>
            <Ionicons name="radio" size={16} color="#059669" style={{ marginRight: 6 }} />
            <Text style={styles.chatContainerTitle}>Live Chat & Request Pendengar</Text>
          </View>

          {livePesanList.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Belum ada pesan masuk. Jadilah yang pertama mengirim pesan!</Text>
            </View>
          ) : (
            livePesanList.map((item: any, idx: number) => (
              <View key={idx} style={styles.chatBubbleItem}>
                <View style={styles.chatItemTop}>
                  <Text style={styles.chatItemNama}>💬 {item.nama} <Text style={styles.chatItemWilayah}>({item.wilayah})</Text></Text>
                  <Text style={styles.chatItemTime}>
                    {item.created_at ? item.created_at.replace('T', ' ').substring(11, 16) : ''}
                  </Text>
                </View>
                <Text style={styles.chatItemText}>{item.pesan}</Text>
              </View>
            ))
          )}
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerCard: {
    backgroundColor: '#022c22',
    paddingTop: 55,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    elevation: 4,
  },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  backButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  headerSub: { fontSize: 11, color: '#cbd5e1', textAlign: 'center' },

  scrollContent: { padding: 16, paddingBottom: 35 },
  
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
    marginBottom: 16,
  },
  formCardTitle: { fontSize: 14, fontWeight: 'bold', color: '#0f172a', marginBottom: 10 },
  rowInput: { flexDirection: 'row' },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
  },
  submitButton: {
    backgroundColor: '#022c22',
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  submitButtonText: { color: '#d4af37', fontWeight: 'bold', fontSize: 12, letterSpacing: 0.5 },

  // Kotak Besar Kontainer Live Chat
  chatContainerBox: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
  },
  chatHeaderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    marginBottom: 12,
  },
  chatContainerTitle: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },

  // Kotak-kotak kecil di dalam kontainer besar
  chatBubbleItem: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chatItemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  chatItemNama: { fontSize: 12, fontWeight: 'bold', color: '#022c22' },
  chatItemWilayah: { fontSize: 10, fontWeight: 'normal', color: '#64748b' },
  chatItemTime: { fontSize: 9, color: '#94a3b8' },
  chatItemText: { fontSize: 12, color: '#334155', lineHeight: 16 },

  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  emptyText: { color: '#64748b', fontSize: 11, textAlign: 'center' },
});