import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Modal, FlatList, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { API_URL } from '../constants/api';
import { showAlert } from '../utils/alert';

export default function TambahJadwalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const userId = params.userId;

  // State Tanggal
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tanggalSiaran, setTanggalSiaran] = useState('');

  // State Program Siaran (Dropdown dari Database)
  const [programList, setProgramList] = useState<any[]>([]);
  const [selectedProgram, setSelectedProgram] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  // State Catatan
  const [catatanPenyiar, setCatatanPenyiar] = useState('');

  // 1. Ambil daftar program siaran dari API MySQL menggunakan API_URL dinamis
  useEffect(() => {
    fetch(`${API_URL}/api/jadwal`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.program)) {
          setProgramList(data.program);
        }
      })
      .catch((err) => console.log("Gagal ambil program:", err));
  }, []);

  // Handler Pilih Tanggal dari Kalender Pop-up
  const onChangeDate = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
      // Format ke YYYY-MM-DD
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      setTanggalSiaran(`${year}-${month}-${day}`);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profil' as any);
    }
  };

  const handleSimpanJadwal = async () => {
    if (!tanggalSiaran || !selectedProgram || !catatanPenyiar) {
      showAlert('Peringatan', 'Semua kolom wajib diisi, Bang!');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/tambah-jadwal-mobile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pengguna_id: userId,
          tanggal_siaran: tanggalSiaran,
          program_siaran_id: selectedProgram.id,
          catatan_penyiar: catatanPenyiar
        })
      });

      const json = await response.json();

      if (json.status === 'sukses') {
        showAlert('Sukses', 'Jadwal siaran berhasil ditambahkan!', handleBack);
      } else {
        showAlert('Gagal', json.pesan || 'Jadwal bentrok atau gagal disimpan.');
      }
    } catch (error) {
      showAlert('Error', 'Gagal terhubung ke server.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.card}>
        <Text style={styles.title}>Tambah Jadwal</Text>
        <Text style={styles.subtitle}>Form Siaran Penyiar Magang</Text>

        {/* 1. INPUT TANGGAL DENGAN POP-UP KALENDER */}
        <Text style={styles.label}>Tanggal Siaran</Text>
        {Platform.OS === 'web' ? (
          <View style={{ marginBottom: 15, width: '100%' }}>
            <input
              type="date"
              value={tanggalSiaran || ''}
              onChange={(e) => {
                const rawVal = e.target.value;
                if (rawVal) {
                  setDate(new Date(`${rawVal}T00:00:00`));
                  setTanggalSiaran(rawVal);
                }
              }}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '14px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#fff',
                color: tanggalSiaran ? '#333' : '#999',
                fontSize: '15px',
                fontFamily: 'inherit',
              }}
            />
          </View>
        ) : (
          <>
            <TouchableOpacity style={styles.dropdownInput} onPress={() => setShowDatePicker(true)}>
              <Text style={{ color: tanggalSiaran ? '#333' : '#999', fontSize: 15 }}>
                {tanggalSiaran ? `📅 ${tanggalSiaran}` : 'Pilih Tanggal Siaran...'}
              </Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={date}
                mode="date"
                display="default"
                onChange={onChangeDate}
              />
            )}
          </>
        )}

        {/* 2. DROPDOWN PILIH PROGRAM SIARAN DARI DATABASE */}
        <Text style={styles.label}>Pilih Program Siaran</Text>
        <TouchableOpacity style={styles.dropdownInput} onPress={() => setModalVisible(true)}>
          <Text style={{ color: selectedProgram ? '#333' : '#999', fontSize: 15 }} numberOfLines={1}>
            {selectedProgram ? `📻 ${selectedProgram.program_siaran} (${selectedProgram.waktu})` : 'Ketuk untuk pilih program acara...'}
          </Text>
        </TouchableOpacity>

        {/* MODAL LIST PILIHAN PROGRAM */}
        <Modal visible={modalVisible} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Pilih Program Siaran</Text>
              
              <FlatList
                data={programList}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity 
                    style={styles.programItem}
                    onPress={() => {
                      setSelectedProgram(item);
                      setModalVisible(false);
                    }}
                  >
                    <Text style={styles.programTitle}>{item.program_siaran}</Text>
                    <Text style={styles.programSub}>🕒 {item.waktu} | 🎵 {item.jenis_musik}</Text>
                  </TouchableOpacity>
                )}
              />

              <TouchableOpacity style={styles.closeModalBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.closeModalText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* 3. CATATAN PENYIAR */}
        <Text style={styles.label}>Catatan / Sapaan Penyiar</Text>
        <TextInput 
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          placeholder="Contoh: Semangat pagi sobat belajar!"
          placeholderTextColor="#999"
          multiline
          value={catatanPenyiar}
          onChangeText={setCatatanPenyiar}
        />

        <TouchableOpacity style={styles.button} onPress={handleSimpanJadwal}>
          <Text style={styles.buttonText}>SIMPAN JADWAL</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Text style={styles.backButtonText}>Batal & Kembali</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  contentContainer: { padding: 20, paddingTop: 40 },
  card: { backgroundColor: '#004d40', padding: 25, borderRadius: 20, elevation: 5 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#fff', textAlign: 'center', fontStyle: 'italic' },
  subtitle: { fontSize: 13, color: '#d4af37', textAlign: 'center', marginBottom: 25, fontWeight: 'bold' },
  label: { color: '#cbd5e1', fontSize: 12, marginBottom: 5, fontWeight: '600' },
  input: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 15, fontSize: 15, color: '#333' },
  dropdownInput: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 15, justifyContent: 'center' },
  button: { backgroundColor: '#d4af37', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  buttonText: { color: '#004d40', fontWeight: 'bold', fontSize: 15 },
  backButton: { padding: 12, alignItems: 'center', marginTop: 5 },
  backButtonText: { color: '#cbd5e1', fontSize: 14 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 20, padding: 20, maxHeight: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#004d40', marginBottom: 15, textAlign: 'center' },
  programItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  programTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  programSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  closeModalBtn: { backgroundColor: '#004d40', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 15 },
  closeModalText: { color: '#fff', fontWeight: 'bold' }
});