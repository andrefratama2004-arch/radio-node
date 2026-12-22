import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Animated, RefreshControl, Modal, TextInput, FlatList, Image, Platform } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { WebView } from 'react-native-webview';
import * as DocumentPicker from 'expo-document-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons'; 
import { API_URL, STREAM_URL } from '../constants/api';
import { showAlert } from '../utils/alert';

// ==========================================
// FUNGSI PINTAR CEK WAKTU SIARAN REAL-TIME
// ==========================================
const getWaktuStatus = (tanggalStr: string, waktuStr: string) => {
  if (!tanggalStr || !waktuStr) return 'SEKARANG'; 
  try {
    const datePart = tanggalStr.includes('T') ? tanggalStr.split('T')[0] : tanggalStr;
    const waktuParts = waktuStr.split('-');
    if (waktuParts.length !== 2) return 'SEKARANG';

    const startStr = waktuParts[0].trim().replace('.', ':');
    const endStr = waktuParts[1].trim().replace('.', ':');

    const [startJam, startMenit] = startStr.split(':');
    const [endJam, endMenit] = endStr.split(':');

    const startTime = new Date(`${datePart}T00:00:00`);
    startTime.setHours(parseInt(startJam, 10), parseInt(startMenit || '0', 10), 0);

    const endTime = new Date(`${datePart}T00:00:00`);
    endTime.setHours(parseInt(endJam, 10), parseInt(endMenit || '0', 10), 59);

    const now = new Date();

    if (now < startTime) return 'BELUM';
    if (now > endTime) return 'TERLEWAT';
    return 'SEKARANG';
  } catch (e) {
    return 'SEKARANG'; 
  }
};

export default function ProfilScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const currentUserId = params.userId;
  const [namaPenyiar, setNamaPenyiar] = useState(params.namaPenyiar ? String(params.namaPenyiar).toUpperCase() : 'PENYIAR MAGANG');
  const [universitasPenyiar, setUniversitasPenyiar] = useState(params.universitasPenyiar ? String(params.universitasPenyiar).toUpperCase() : 'KAMPUS MITRA');
  const [waktuMagang, setWaktuMagang] = useState(params.waktuMagang || 'Siklus Magang Aktif');

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [jadwalList, setJadwalList] = useState<any[]>([]);
  const [programList, setProgramList] = useState<any[]>([]); 
  const [loadingJadwal, setLoadingJadwal] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeOnAir, setActiveOnAir] = useState<any>(null); 
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [laporanModalVisible, setLaporanModalVisible] = useState(false);
  const [tambahModalVisible, setTambahModalVisible] = useState(false); 
  const [programModalVisible, setProgramModalVisible] = useState(false); 

  const [jenisPengajuan, setJenisPengajuan] = useState<'tambah' | 'ganti'>('tambah');
  const [selectedJadwalDipilih, setSelectedJadwalDipilih] = useState<any>(null);
  const [jadwalPilihModalVisible, setJadwalPilihModalVisible] = useState(false);

  const [ulasanModalVisible, setUlasanModalVisible] = useState(false);
  const [ratingBintang, setRatingBintang] = useState(5);
  const [komentarUlasan, setKomentarUlasan] = useState('');
  const [loadingKirimUlasan, setLoadingKirimUlasan] = useState(false);

  const [timerDetik, setTimerDetik] = useState(0);

  // State untuk Pop-up Live Chat Pendengar di Dashboard Penyiar
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [livePesanList, setLivePesanList] = useState<any[]>([]);

  const [kalenderModalVisible, setKalenderModalVisible] = useState(false);
  const [jadwalGlobalList, setJadwalGlobalList] = useState<any[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedTanggalDetail, setSelectedTanggalDetail] = useState<string | null>(null);
  const [detailPenyiarTanggal, setDetailPenyiarTanggal] = useState<any[]>([]);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  const [selectedItem, setSelectedItem] = useState<any>(null); 
  const [naskahFile, setNaskahFile] = useState<any>(null);

  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tanggalSiaran, setTanggalSiaran] = useState('');
  const [selectedProgramTambah, setSelectedProgramTambah] = useState<any>(null);
  const [catatanTambah, setCatatanTambah] = useState('');

  const streamUrl = STREAM_URL;
  const useNativeDriver = Platform.OS !== 'web';

  const pulseAnim = useRef(new Animated.Value(0)).current;

  // --- REFERENSI AUDIO KHUSUS UNTUK WEB ---
  const webAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    Animated.loop(Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver })).start();
    
    // Inisialisasi Audio khusus Web saat komponen dimuat
    if (Platform.OS === 'web') {
      webAudioRef.current = new Audio();
      webAudioRef.current.preload = 'none';
    }

    // Membersihkan audio jika user pindah halaman (khusus web)
    return () => {
      if (Platform.OS === 'web' && webAudioRef.current) {
        webAudioRef.current.pause();
        webAudioRef.current.src = '';
        webAudioRef.current = null;
      }
    };
  }, []); 

  useEffect(() => {
    let interval: any = null;
    if (activeOnAir && activeOnAir.status_kehadiran === 'On Air') {
      interval = setInterval(() => {
        setTimerDetik((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
      setTimerDetik(0);
    }
    return () => clearInterval(interval);
  }, [activeOnAir]);

  // Auto-fetch Live Chat Pesan Pendengar
  useEffect(() => {
    fetchLivePesanPenyiar();
    const chatInterval = setInterval(fetchLivePesanPenyiar, 5000);
    return () => clearInterval(chatInterval);
  }, []);

  const fetchLivePesanPenyiar = () => {
    fetch(`${API_URL}/api/pesan/live`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setLivePesanList(data.data);
        }
      })
      .catch((err) => console.log("Gagal memuat chat pendengar:", err));
  };

  const formatWaktuSiaran = (totalDetik: number) => {
    const jam = Math.floor(totalDetik / 3600);
    const menit = Math.floor((totalDetik % 3600) / 60);
    const detik = totalDetik % 60;
    return `${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}:${String(detik).padStart(2, '0')}`;
  };

  const pulseScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const pulseOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] });

  const fetchSemuaData = () => {
    if (!currentUserId) {
      setLoadingJadwal(false);
      setRefreshing(false);
      return;
    }
    
    fetch(`${API_URL}/api/jadwal/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.jadwal_terisi)) {
          setJadwalList(data.jadwal_terisi);
          const onAirItem = data.jadwal_terisi.find((j: any) => j.status_kehadiran === 'On Air');
          setActiveOnAir(onAirItem || null);
        } else {
          setJadwalList([]);
        }
        setLoadingJadwal(false);
        setRefreshing(false);
      }).catch(() => { setLoadingJadwal(false); setRefreshing(false); });

    fetch(`${API_URL}/api/profil/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && data.profil) {
          if (data.profil.nama) setNamaPenyiar(String(data.profil.nama).toUpperCase());
          if (data.profil.universitas) setUniversitasPenyiar(String(data.profil.universitas).toUpperCase());
          if (data.profil.waktu_magang) setWaktuMagang(data.profil.waktu_magang);
        }
      }).catch(err => console.log("Gagal sync profil:", err));

    fetch(`${API_URL}/api/jadwal`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.program)) setProgramList(data.program);
      }).catch(err => console.log(err));

    fetch(`${API_URL}/api/jadwal-global`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          const formattedGlobal = data.data.map((item: any) => ({
            ...item,
            nama_penyiar: item.nama_penyiar ? String(item.nama_penyiar).toUpperCase() : 'PENYIAR'
          }));
          setJadwalGlobalList(formattedGlobal);
        }
      }).catch(() => {});
  };

  useFocusEffect(
    useCallback(() => { 
      setLoadingJadwal(true); 
      fetchSemuaData(); 
      fetchLivePesanPenyiar();
    }, [currentUserId])
  );

  const onRefresh = () => { 
    setRefreshing(true); 
    fetchSemuaData(); 
    fetchLivePesanPenyiar();
  };

  const handleToggleStream = () => {
    if (!isPlaying) { 
      setIsBuffering(true); 
      
      if (Platform.OS === 'web') {
        if (webAudioRef.current) {
          webAudioRef.current.src = streamUrl; 
          webAudioRef.current.load();
          webAudioRef.current.play().then(() => {
             setIsPlaying(true);
             setIsBuffering(false);
          }).catch(e => {
             console.log("Gagal memutar audio web:", e);
             setIsBuffering(false);
             setIsPlaying(false);
             showAlert('Streaming Tidak Tersedia', 'Audio siaran gagal diputar. Coba klik tombol play kembali.');
          });
        }
      } else {
        setIsPlaying(true);
        setTimeout(() => setIsBuffering(false), 2000);
      }
      
    } else { 
      if (Platform.OS === 'web' && webAudioRef.current) {
        webAudioRef.current.pause();
        webAudioRef.current.src = '';
      }
      setIsPlaying(false); 
      setIsBuffering(false); 
    }
  };

  const handleUpdateStatus = async (newStatus: string) => {
    setLoadingJadwal(true);
    try {
      const response = await fetch(`${API_URL}/api/update-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ riwayat_id: selectedItem.id, status_kehadiran: newStatus, pengguna_id: currentUserId })
      });
      const json = await response.json();
      if (json.status === 'sukses') {
        setStatusModalVisible(false);
        fetchSemuaData(); 
      } else { showAlert('Gagal', json.pesan); }
    } catch (error) {
      showAlert('Error', 'Gagal update status ke server');
      setLoadingJadwal(false);
    }
  };

  const handleKirimUlasanPenyiar = async () => {
    if (!komentarUlasan.trim()) {
      showAlert('Perhatian', 'Komentar ulasan wajib diisi, Bang!');
      return;
    }

    setLoadingKirimUlasan(true);
    try {
      const response = await fetch(`${API_URL}/api/ulasan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_pendengar: namaPenyiar,
          rating: ratingBintang,
          komentar: komentarUlasan
        }),
      });

      const json = await response.json();
      setLoadingKirimUlasan(false);

      if (json.status === 'sukses') {
        showAlert('Berhasil', 'Ulasan / Penilaian Anda berhasil dikirim.');
        setUlasanModalVisible(false);
        setKomentarUlasan('');
        setRatingBintang(5);
      } else {
        showAlert('Gagal', json.pesan || 'Gagal mengirim ulasan.');
      }
    } catch (error) {
      setLoadingKirimUlasan(false);
      showAlert('Error Koneksi', 'Gagal terhubung ke server backend.');
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '*/*'] });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setNaskahFile(result.assets[0]);
      }
    } catch (error) { showAlert("Error", "Gagal membuka file manager."); }
  };

  const handleSubmitLaporan = async () => {
    if (!naskahFile) { 
      showAlert("Perhatian", "Pilih file naskah siaran (PDF) terlebih dahulu, Bang!"); 
      return; 
    }
    
    setLoadingJadwal(true);

    try {
      let naskahBlob: Blob;
      if (Platform.OS === 'web' && naskahFile.file) {
        naskahBlob = naskahFile.file;
      } else {
        const naskahResponse = await fetch(naskahFile.uri);
        naskahBlob = await naskahResponse.blob();
      }
      const naskahBase64: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(naskahBlob);
      });

      const response = await fetch(`${API_URL}/api/submit-laporan-naskah-saja`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          riwayat_id: String(selectedItem.id),
          naskah_nama: naskahFile.name || 'naskah_siaran.pdf',
          naskah_data: naskahBase64,
        }),
      });
      
      const json = await response.json();
      if (json.status === 'sukses') {
        showAlert("Berhasil", "Laporan naskah siaran terkirim! Jadwal diarsipkan.");
        setLaporanModalVisible(false);
        setNaskahFile(null); 
        setSelectedItem(null);
        fetchSemuaData(); 
      } else { 
        showAlert("Gagal", json.pesan || "Terjadi kesalahan pada server."); 
      }
    } catch (error: any) {
      showAlert("Error Koneksi", "Gagal mengirim file laporan ke server.");
    } finally {
      setLoadingJadwal(false);
    }
  };

  const onChangeDate = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      setTanggalSiaran(`${year}-${month}-${day}`);
    }
  };

  const formatTanggalIndo = (tanggalStr: string) => {
      if (!tanggalStr) return '';
      const [year, month, day] = tanggalStr.split('-');
      return `${day}-${month}-${year}`;
  };

  const handleSimpanJadwalBaru = async () => {
    if (jenisPengajuan === 'tambah') {
      if (!tanggalSiaran || !selectedProgramTambah || !catatanTambah) { 
        showAlert('Peringatan', 'Semua kolom wajib diisi!'); 
        return; 
      }
      try {
        const response = await fetch(`${API_URL}/api/tambah-jadwal-mobile`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pengguna_id: currentUserId, tanggal_siaran: tanggalSiaran, program_siaran_id: selectedProgramTambah.id, catatan_penyiar: catatanTambah })
        });
        const json = await response.json();
        if (json.status === 'sukses') {
          showAlert('Sukses', 'Jadwal berhasil ditambahkan!');
          setTambahModalVisible(false);
          setTanggalSiaran(''); setCatatanTambah(''); setSelectedProgramTambah(null);
          fetchSemuaData(); 
        } else { showAlert('Gagal', json.pesan); }
      } catch (error) { showAlert('Error', 'Gagal terhubung ke server.'); }
    } else {
      if (!selectedJadwalDipilih || !catatanTambah) {
        showAlert('Peringatan', 'Pilih jadwal yang ingin diganti dan tuliskan alasan pengajuan!');
        return;
      }
      try {
        const response = await fetch(`${API_URL}/api/ganti-jadwal-mobile`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            pengguna_id: currentUserId, 
            jadwal_lama_id: selectedJadwalDipilih.jadwal_id || selectedJadwalDipilih.id, 
            catatan_penyiar: catatanTambah 
          })
        });
        const json = await response.json();
        if (json.status === 'sukses') {
          showAlert('Berhasil', 'Permohonan ganti jadwal berhasil diajukan ke Admin.');
          setTambahModalVisible(false);
          setSelectedJadwalDipilih(null);
          setCatatanTambah('');
          fetchSemuaData();
        } else { showAlert('Gagal', json.pesan); }
      } catch (error) { showAlert('Error', 'Gagal terhubung ke server.'); }
    }
  };

  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    let days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ day: '', dateStr: '' });
    }
    for (let d = 1; d <= totalDays; d++) {
      const formattedMonth = String(month + 1).padStart(2, '0');
      const formattedDay = String(d).padStart(2, '0');
      const dateStr = `${year}-${formattedMonth}-${formattedDay}`;
      days.push({ day: d, dateStr });
    }
    return days;
  };

  const handleDayPress = (dateStr: string) => {
    if (!dateStr) return;
    const filtered = jadwalGlobalList.filter((item: any) => {
      const cleanTgl = item.tanggal ? item.tanggal.split('T')[0] : '';
      return cleanTgl === dateStr;
    });
    setSelectedTanggalDetail(dateStr);
    setDetailPenyiarTanggal(filtered);
    setDetailModalVisible(true);
  };

  const jadwalAktif = jadwalList.filter(item => item.status_kehadiran !== 'Selesai');

  const isOnAirActive = activeOnAir && activeOnAir.status_kehadiran === 'On Air';

  const audioPlayerHtml = `
    <html>
      <body style="background-color: #000; color: #fff; margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh;">
        <audio id="radioAudio" src="${streamUrl}" preload="auto"></audio>
        <script>
          const audio = document.getElementById('radioAudio');
          if (${isPlaying}) { audio.play().catch(e => console.log("Audio error:", e)); } 
          else { audio.pause(); audio.currentTime = 0; }
        </script>
      </body>
    </html>
  `;

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollArea} 
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#022c22']} tintColor="#022c22" />}
      >
        <View style={styles.headerCard}>
          <View style={styles.logoContainer}>
            <Image 
              source={require('../../assets/images/jbradio-logo.png')} 
              style={styles.logoImage} 
              resizeMode="contain"
            />
          </View>

          <View style={styles.profileInfoContainer}>
            <View style={styles.avatarBox}><Ionicons name="person" size={24} color="#022c22" /></View>
            <View style={{flex: 1}}>
              <Text style={styles.welcomeText}>HAI, SOBAT BELAJAR</Text>
              <Text style={styles.nameText}>{namaPenyiar}</Text>
              <Text style={styles.instansiText}>{universitasPenyiar}</Text>
            </View>
          </View>

          <View style={styles.badgeRow}>
            <View style={styles.dateBadge}><Text style={styles.dateText}>🗓️ {waktuMagang}</Text></View>
            
            <TouchableOpacity style={styles.calendarIconButton} onPress={() => { fetchSemuaData(); setKalenderModalVisible(true); }}>
              <Ionicons name="calendar-outline" size={16} color="#d4af37" />
              <Text style={styles.calendarIconText}>Kalender</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bodyContentContainer}>
          
          <View style={styles.menuAksiCard}>
            <TouchableOpacity 
              style={[styles.menuAksiBtn, { marginBottom: 12 }]} 
              onPress={() => setUlasanModalVisible(true)}
              activeOpacity={0.8}
            >
              <View style={styles.menuAksiIconBox}>
                <Ionicons name="star" size={18} color="#facc15" />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.menuAksiTitle}>Beri Ulasan / Penilaian</Text>
                <Text style={styles.menuAksiSub}>Kirim masukan & evaluasi siaran</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.menuAksiBtn} 
              onPress={() => {
                if (!isOnAirActive) {
                  showAlert("Belum On Air", "Menu Live Chat Pendengar hanya dapat dibuka saat Anda sedang aktif ON AIR (Mulai Siaran).");
                  return;
                }
                setChatModalVisible(true);
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.menuAksiIconBox, { backgroundColor: isOnAirActive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.15)' }]}>
                <Ionicons name="chatbubbles" size={18} color={isOnAirActive ? "#10b981" : "#94a3b8"} />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.menuAksiTitle}>
                  Live Chat Pendengar {isOnAirActive ? '🟢' : '🔒'}
                </Text>
                <Text style={styles.menuAksiSub}>
                  {isOnAirActive ? 'Baca request & salam dari sobat pendengar' : 'Terkunci (Aktifkan tombol On Air di jadwal)'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          <View style={styles.audioCard}>
            <View style={styles.audioTopRow}>
              <View style={styles.onAirBadge}>
                <View style={styles.dotContainer}>
                  <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseScale }], opacity: pulseOpacity }]} />
                  <View style={styles.innerDot} />
                </View>
                <Text style={styles.onAirText}>ON AIR</Text>
              </View>
              
              <Text style={styles.studioText}>Studio Utama</Text>

              {activeOnAir ? (
                <View style={{flexDirection: 'row', alignItems: 'center'}}>
                  <Text style={{fontSize: 11, fontWeight: 'bold', color: '#ef4444', marginRight: 6}}>
                    ⏱️ {formatWaktuSiaran(timerDetik)}
                  </Text>
                  <TouchableOpacity style={styles.miniAkhiriBtn} onPress={() => { setSelectedItem(activeOnAir); setLaporanModalVisible(true); }}>
                    <Text style={styles.miniAkhiriText}>Akhiri Sesi ✅</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={styles.standbyText}>Stream Ready</Text>
              )}
            </View>

            <View style={styles.audioMainRow}>
              <View style={{flex: 1, marginRight: 15}}>
                <Text style={styles.audioTitle} numberOfLines={2}>{activeOnAir ? activeOnAir.nama_acara : "JB RADIO STREAMING"}</Text>
                <Text style={styles.audioSubtitle}>
                  {isBuffering 
                    ? "⏳ Menghubungkan transmisi..." 
                    : isPlaying 
                      ? "🎵 Audio siaran mengudara HD" 
                      : "Ketuk play untuk mendengarkan siaran"}
                </Text>
              </View>
              <TouchableOpacity style={[styles.playButton, isPlaying && styles.playingButtonActive]} onPress={handleToggleStream}>
                {isBuffering ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name={isPlaying ? "pause" : "play"} size={22} color="#fff" />}
              </TouchableOpacity>
            </View>

            {Platform.OS !== 'web' && (
              <View style={{ height: 0, width: 0, overflow: 'hidden', opacity: 0 }}>
                <WebView originWhitelist={['*']} source={{ html: audioPlayerHtml }} allowsInlineMediaPlayback={true} mediaPlaybackRequiresUserAction={false} javaScriptEnabled={true} />
              </View>
            )}
          </View>

          <View style={styles.scheduleCardContainer}>
            <View style={styles.scheduleHeaderRow}>
              <Text style={styles.scheduleMainTitle}>🗓️ Jadwal Siaran Anda</Text>
            </View>

            {loadingJadwal ? (
              <ActivityIndicator size="large" color="#022c22" style={{ marginVertical: 20 }} />
            ) : jadwalAktif.length === 0 ? (
              <View style={styles.emptyJadwalBox}>
                <Ionicons name="calendar-outline" size={36} color="#94a3b8" />
                <Text style={styles.emptyJadwalText}>Belum ada jadwal aktif. Ketuk tombol + di bawah untuk menambah atau mengajukan ganti jadwal!</Text>
              </View>
            ) : (
              jadwalAktif.map((item: any, index: number) => {
                let catatanBersih = item?.catatan_penyiar || '-';
                catatanBersih = catatanBersih.replace(/Tgl:\s*[\d-]+\s*\|\s*/gi, '').trim();
                
                // === CEK WAKTU TERHADAP JAM SEKARANG ===
                const statusWaktu = getWaktuStatus(item?.tanggal, item?.waktu);
                
                let badgeColor = '#d4af37';
                let badgeText = `${item?.status_kehadiran || 'Proses'} ▾`;
                
                if (item?.status_kehadiran === 'On Air') {
                  badgeColor = '#ef4444';
                  badgeText = 'On Air 🎙️';
                } else if (item?.status_kehadiran === 'Pending') {
                  badgeColor = '#f59e0b';
                  badgeText = 'Pending ⏳';
                } else {
                  // Jika masih status "Proses", kita cek waktunya
                  if (statusWaktu === 'BELUM') {
                    badgeColor = '#94a3b8'; // Abu-abu
                    badgeText = 'Belum Mulai ⏳';
                  } else if (statusWaktu === 'TERLEWAT') {
                    badgeColor = '#ef4444'; // Merah
                    badgeText = 'Terlewat ❌';
                  }
                }

                return (
                  <View key={index} style={styles.scheduleItemCardCompact}>
                    <View style={styles.scheduleTopInfoCompact}>
                      <Text style={styles.showTitleCompact}>{item?.nama_acara || 'PROGRAM'}</Text>
                      <TouchableOpacity 
                        style={[styles.statusDoneBadgeCompact, { backgroundColor: badgeColor }]}
                        onPress={() => {
                          if (item?.status_kehadiran === 'Pending') {
                            showAlert("Menunggu Verifikasi", "Jadwal ini masih berstatus PENDING dan belum disetujui oleh Admin.");
                            return;
                          }
                          
                          // Mencegah akses jika belum waktunya atau terlewat (KECUALI dia sedang On Air untuk mengakhiri)
                          if (item?.status_kehadiran !== 'On Air') {
                            if (statusWaktu === 'BELUM') {
                              showAlert("Belum Waktunya", `Siaran dijadwalkan pukul ${item?.waktu}. Anda baru bisa memulai On Air saat waktunya tiba.`);
                              return;
                            }
                            if (statusWaktu === 'TERLEWAT') {
                              showAlert("Jadwal Terlewat", "Waktu siaran ini sudah habis. Anda tidak dapat melakukan On Air atau mengirim naskah karena Anda melewatkan jadwal ini.");
                              return;
                            }
                          }

                          setSelectedItem(item); 
                          setStatusModalVisible(true); 
                        }}
                      >
                        <Text style={styles.statusDoneTextCompact}>
                          {badgeText}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.showCategoryCompact}>🎵 {item?.jenis_musik} • 🕒 {item?.waktu}</Text>
                    <Text style={styles.footerTextCompact} numberOfLines={1}>🗓️ {formatTanggalIndo(item?.tanggal)} | 📝 {catatanBersih}</Text>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      <Modal visible={chatModalVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlayFull}>
          <View style={styles.modalContentFull}>
            <View style={styles.modalHeaderDrag} />
            
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
              <View>
                <Text style={styles.modalTitle}>💬 Live Chat & Request</Text>
                <Text style={styles.modalSubStyle}>Pesan aktif pendengar on-air saat ini</Text>
              </View>
              <View style={styles.liveIndicatorBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveTextBadge}>LIVE</Text>
              </View>
            </View>

            <ScrollView style={{maxHeight: 400, marginBottom: 10}} showsVerticalScrollIndicator={false}>
              {livePesanList.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="chatbubbles-outline" size={36} color="#94a3b8" />
                  <Text style={styles.emptyText}>Belum ada pesan atau request lagu masuk dari pendengar.</Text>
                </View>
              ) : (
                livePesanList.map((item: any, idx: number) => (
                  <View key={idx} style={styles.chatBubbleItemModal}>
                    <View style={styles.chatItemTop}>
                      <Text style={styles.chatItemNama}>👤 {item.nama} <Text style={styles.chatItemWilayah}>({item.wilayah})</Text></Text>
                      <Text style={styles.chatItemTime}>
                        {item.created_at ? item.created_at.replace('T', ' ').substring(11, 16) : ''}
                      </Text>
                    </View>
                    <Text style={styles.chatItemText}>{item.pesan}</Text>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setChatModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup Panel Chat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={styles.fab} onPress={() => setTambahModalVisible(true)}>
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      <View style={styles.bottomNavContainer}>
        <TouchableOpacity style={styles.navItem}>
          <Ionicons name="home" size={24} color="#022c22" />
          <Text style={[styles.navText, { color: '#022c22', fontWeight: 'bold' }]}>Beranda</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => router.push({ 
            pathname: '/riwayat', 
            params: { userId: currentUserId, namaPenyiar, universitasPenyiar, waktuMagang } 
          })}
        >
          <Ionicons name="time-outline" size={24} color="#64748b" />
          <Text style={styles.navText}>Riwayat</Text>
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

      <Modal visible={ulasanModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderDrag} />
            <Text style={styles.modalTitle}>Beri Penilaian Siaran</Text>
            <Text style={styles.modalSub}>Sampaikan kesan, masukan, atau evaluasi kegiatan siaran.</Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRatingBintang(star)}>
                  <Ionicons name={star <= ratingBintang ? "star" : "star-outline"} size={32} color="#f59e0b" style={{ marginHorizontal: 4 }} />
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.ratingLabelText}>{ratingBintang} dari 5 Bintang</Text>

            <Text style={styles.labelModal}>Komentar / Evaluasi</Text>
            <TextInput 
              style={[styles.inputForm, { height: 90, textAlignVertical: 'top' }]} 
              placeholder="Tulis ulasan Anda..." 
              placeholderTextColor="#94a3b8"
              multiline
              value={komentarUlasan}
              onChangeText={setKomentarUlasan}
            />

            <TouchableOpacity style={styles.submitLaporanBtn} onPress={handleKirimUlasanPenyiar} disabled={loadingKirimUlasan}>
              {loadingKirimUlasan ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitLaporanText}>KIRIM ULASAN</Text>}
            </TouchableOpacity>

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setUlasanModalVisible(false)}>
              <Text style={styles.closeModalText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={kalenderModalVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlayFull}>
          <View style={styles.modalContentFull}>
            <View style={styles.modalHeaderDrag} />
            <Text style={styles.modalTitle}>Kalender Global Siaran</Text>
            <Text style={styles.modalSub}>Ketuk tanggal bertitik merah untuk melihat jadwal penyiar.</Text>

            <View style={styles.calNavRow}>
              <TouchableOpacity onPress={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}>
                <Ionicons name="chevron-back" size={22} color="#022c22" />
              </TouchableOpacity>
              <Text style={styles.calMonthText}>
                {currentMonth.toLocaleString('id-ID', { month: 'long', year: 'numeric' })}
              </Text>
              <TouchableOpacity onPress={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}>
                <Ionicons name="chevron-forward" size={22} color="#022c22" />
              </TouchableOpacity>
            </View>

            <View style={styles.calDaysHeader}>
              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d, i) => (
                <Text key={i} style={styles.calDayName}>{d}</Text>
              ))}
            </View>

            <View style={styles.calGrid}>
              {generateCalendarDays().map((item, index) => {
                const hasEvent = jadwalGlobalList.some((g: any) => {
                  const cleanTgl = g.tanggal ? g.tanggal.split('T')[0] : '';
                  return cleanTgl === item.dateStr;
                });

                return (
                  <TouchableOpacity 
                    key={index} 
                    style={[styles.calCell, !item.day && { backgroundColor: 'transparent' }]}
                    disabled={!item.day}
                    onPress={() => handleDayPress(item.dateStr)}
                  >
                    <Text style={[styles.calCellText, !item.day && { color: 'transparent' }]}>{item.day}</Text>
                    {hasEvent && <View style={styles.redDotCalendar} />}
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setKalenderModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup Kalender</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={detailModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, {maxHeight: '75%'}]}>
            <Text style={styles.modalTitle}>Jadwal Tanggal {selectedTanggalDetail}</Text>
            <Text style={styles.modalSub}>Daftar penyiar yang bertugas pada tanggal ini:</Text>

            {detailPenyiarTanggal.length === 0 ? (
              <View style={{paddingVertical: 30, alignItems: 'center'}}>
                <Ionicons name="calendar-clear-outline" size={40} color="#94a3b8" />
                <Text style={{color: '#64748b', fontSize: 13, marginTop: 8}}>Tidak ada jadwal siaran di tanggal ini.</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {detailPenyiarTanggal.map((det: any, idx: number) => (
                  <View key={idx} style={styles.detailCardItem}>
                    <Text style={styles.detailPenyiarName}>🎙️ {det.nama_penyiar || namaPenyiar}</Text>
                    <Text style={styles.detailAcara}>📻 Acara: {det.nama_acara}</Text>
                    <Text style={styles.detailInfo}>🕒 Waktu: {det.waktu} | 🎵 Genre: {det.jenis_musik}</Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setDetailModalVisible(false)}>
              <Text style={styles.closeModalText}>Kembali</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={statusModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderDrag} />
            <Text style={styles.modalTitle}>Perbarui Status Siaran</Text>
            <Text style={styles.modalSub}>{selectedItem?.nama_acara}</Text>
            <View style={styles.statusOptionsContainer}>
              {selectedItem?.status_kehadiran !== 'Proses' && (
                <TouchableOpacity style={[styles.statusBtn, styles.btnProses]} onPress={() => handleUpdateStatus('Proses')}>
                  <Text style={styles.btnTextProses}>Kembali ke Proses</Text>
                </TouchableOpacity>
              )}
              {selectedItem?.status_kehadiran !== 'On Air' && (
                <TouchableOpacity style={[styles.statusBtn, styles.btnOnAir]} onPress={() => handleUpdateStatus('On Air')}>
                  <Text style={styles.btnTextOnAir}>Mulai On Air 🎙️</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.statusBtn, styles.btnSelesai]} onPress={() => { setStatusModalVisible(false); setTimeout(() => setLaporanModalVisible(true), 300); }}>
                <Text style={styles.btnTextSelesai}>Selesaikan Siaran (Upload Naskah) ✅</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setStatusModalVisible(false)}>
              <Text style={styles.closeModalText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={laporanModalVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderDrag} />
            <Text style={styles.modalTitle}>Upload Naskah Siaran</Text>
            <Text style={styles.modalSub}>Pilih file naskah (PDF/Doc) untuk mengarsipkan sesi.</Text>

            <Text style={styles.labelModal}>File Naskah Siaran</Text>
            <TouchableOpacity style={[styles.uploadBtn, naskahFile ? styles.uploadBtnSuccess : null]} onPress={pickDocument}>
              <Text style={styles.uploadBtnText} numberOfLines={1}>{naskahFile ? `📄 ${naskahFile.name}` : '📁 Klik untuk Pilih File Naskah...'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.submitLaporanBtn} onPress={handleSubmitLaporan}>
              <Text style={styles.submitLaporanText}>SIMPAN & SELESAI</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setLaporanModalVisible(false)}>
              <Text style={styles.closeModalText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={tambahModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlayFull}>
          <View style={styles.modalContentFull}>
             <View style={styles.modalHeaderDrag} />
             <Text style={styles.modalTitle}>Kelola Jadwal Siaran</Text>
             
             <View style={styles.tabSwitchRow}>
               <TouchableOpacity 
                 style={[styles.tabSwitchBtn, jenisPengajuan === 'tambah' && styles.tabSwitchActive]} 
                 onPress={() => setJenisPengajuan('tambah')}
               >
                 <Text style={[styles.tabSwitchText, jenisPengajuan === 'tambah' && styles.tabSwitchTextActive]}>Tambah Jadwal</Text>
               </TouchableOpacity>
               <TouchableOpacity 
                 style={[styles.tabSwitchBtn, jenisPengajuan === 'ganti' && styles.tabSwitchActive]} 
                 onPress={() => setJenisPengajuan('ganti')}
               >
                 <Text style={[styles.tabSwitchText, jenisPengajuan === 'ganti' && styles.tabSwitchTextActive]}>Pengajuan Ganti</Text>
               </TouchableOpacity>
             </View>

             <ScrollView style={{marginTop: 10}} showsVerticalScrollIndicator={false}>
                {jenisPengajuan === 'tambah' ? (
                  <>
                    <Text style={styles.labelModal}>Tanggal Siaran</Text>
                    {Platform.OS === 'web' ? (
                      <View style={{ marginBottom: 15, width: '100%' }}>
                        <input 
                          type="date"
                          value={tanggalSiaran || ''}
                          onChange={(e) => {
                            const rawVal = e.target.value;
                            if (rawVal) {
                              let finalDate = rawVal;
                              if (rawVal.includes('/')) {
                                const parts = rawVal.split('/');
                                if (parts.length === 3) {
                                  finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                                }
                              } else if (rawVal.includes('-') && rawVal.split('-')[0].length !== 4) {
                                const parts = rawVal.split('-');
                                finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                              }

                              setDate(new Date(`${finalDate}T00:00:00`));
                              setTanggalSiaran(finalDate);
                            }
                          }}
                          style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            padding: '14px',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            backgroundColor: '#f1f5f9',
                            color: tanggalSiaran ? '#0f172a' : '#94a3b8',
                            fontSize: '14px',
                            fontFamily: 'inherit',
                            outline: 'none',
                            cursor: 'pointer',
                            fontWeight: tanggalSiaran ? 'bold' : 'normal'
                          }}
                        />
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity style={styles.inputForm} onPress={() => setShowDatePicker(true)}>
                          <Text style={{ color: tanggalSiaran ? '#0f172a' : '#94a3b8' }}>
                            {tanggalSiaran ? `📅 ${formatTanggalIndo(tanggalSiaran)}` : 'Pilih Tanggal Siaran...'}
                          </Text>
                        </TouchableOpacity>

                        {showDatePicker && (
                          <DateTimePicker value={date} mode="date" display="default" onChange={onChangeDate} />
                        )}
                      </>
                    )}

                    <Text style={styles.labelModal}>Pilih Program Siaran</Text>
                    <TouchableOpacity style={styles.inputForm} onPress={() => setProgramModalVisible(true)}>
                      <Text style={{color: selectedProgramTambah ? '#0f172a' : '#94a3b8'}}>
                        {selectedProgramTambah ? `📻 ${selectedProgramTambah.program_siaran}` : 'Ketuk untuk pilih program...'}
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.labelModal}>Catatan Penyiar</Text>
                    <TextInput style={[styles.inputForm, {height: 80, textAlignVertical: 'top', color: '#0f172a'}]} placeholder="Sapaan / Catatan..." placeholderTextColor="#94a3b8" multiline value={catatanTambah} onChangeText={setCatatanTambah} />
                  </>
                ) : (
                  <>
                    <Text style={styles.labelModal}>Pilih Jadwal Anda yang Ingin Diganti</Text>
                    <TouchableOpacity style={styles.inputForm} onPress={() => setJadwalPilihModalVisible(true)}>
                      <Text style={{color: selectedJadwalDipilih ? '#0f172a' : '#94a3b8', fontWeight: selectedJadwalDipilih ? 'bold' : 'normal'}}>
                        {selectedJadwalDipilih ? `📻 ${selectedJadwalDipilih.nama_acara} (${selectedJadwalDipilih.tanggal})` : 'Ketuk untuk pilih jadwal...'}
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.labelModal}>Alasan Pengajuan Ganti Jadwal</Text>
                    <TextInput style={[styles.inputForm, {height: 90, textAlignVertical: 'top', color: '#0f172a'}]} placeholder="Misal: Ada acara mendadak, mohon digantikan..." placeholderTextColor="#94a3b8" multiline value={catatanTambah} onChangeText={setCatatanTambah} />
                  </>
                )}
             </ScrollView>

             <TouchableOpacity style={styles.submitLaporanBtn} onPress={handleSimpanJadwalBaru}>
               <Text style={styles.submitLaporanText}>{jenisPengajuan === 'tambah' ? 'SIMPAN JADWAL BARU' : 'KIRIM PENGAJUAN GANTI'}</Text>
             </TouchableOpacity>
             <TouchableOpacity style={styles.closeModalBtn} onPress={() => setTambahModalVisible(false)}>
               <Text style={styles.closeModalText}>Batal</Text>
             </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={programModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, {maxHeight: '80%'}]}>
            <Text style={styles.modalTitle}>Daftar Program Siaran</Text>
            <FlatList
              data={programList}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.programItem} onPress={() => { setSelectedProgramTambah(item); setProgramModalVisible(false); }}>
                  <Text style={{fontSize: 15, fontWeight: 'bold', color: '#0f172a'}}>{item.program_siaran}</Text>
                  <Text style={{fontSize: 12, color: '#64748b'}}>🕒 {item.waktu}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setProgramModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={jadwalPilihModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, {maxHeight: '80%'}]}>
            <Text style={styles.modalTitle}>Pilih Jadwal Anda</Text>
            <FlatList
              data={jadwalAktif}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.programItem} onPress={() => { setSelectedJadwalDipilih(item); setJadwalPilihModalVisible(false); }}>
                  <Text style={{fontSize: 15, fontWeight: 'bold', color: '#0f172a'}}>{item.nama_acara}</Text>
                  <Text style={{fontSize: 12, color: '#64748b'}}>🗓️ {formatTanggalIndo(item.tanggal)} • 🕒 {item.waktu}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setJadwalPilihModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scrollArea: { flex: 1 },
  contentContainer: { paddingBottom: 110 }, 
  
  headerCard: { 
    backgroundColor: '#022c22', 
    paddingTop: 55, 
    paddingBottom: 35, 
    paddingHorizontal: 20, 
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
    marginBottom: 15,
  },
  logoImage: { 
    width: 150, 
    height: 48, 
  },
  profileInfoContainer: { flexDirection: 'row', alignItems: 'center' },
  avatarBox: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#d4af37', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  welcomeText: { fontSize: 9, color: '#cbd5e1', fontWeight: 'bold', letterSpacing: 1.2 },
  nameText: { fontSize: 17, fontWeight: 'bold', color: '#fff', marginTop: 2 },
  instansiText: { fontSize: 11, color: '#d4af37', fontWeight: '600', marginTop: 2 },
  
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', paddingTop: 14, marginTop: 14 },
  dateBadge: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  dateText: { fontSize: 11, color: '#fff' },
  
  calendarIconButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(212, 175, 55, 0.2)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#d4af37' },
  calendarIconText: { color: '#d4af37', fontSize: 11, fontWeight: 'bold', marginLeft: 6 },

  menuAksiCard: { marginBottom: 18 },
  menuAksiBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#fff', 
    borderRadius: 20, 
    padding: 16, 
    borderWidth: 1, 
    borderColor: '#e2e8f0',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6
  },
  menuAksiIconBox: { 
    width: 40, 
    height: 40, 
    borderRadius: 12, 
    backgroundColor: 'rgba(234, 179, 8, 0.15)', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 14 
  },
  menuAksiTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a', marginBottom: 2 },
  menuAksiSub: { fontSize: 11, color: '#64748b' },

  bodyContentContainer: { paddingHorizontal: 20, marginTop: -15 },

  audioCard: { backgroundColor: '#fff', borderRadius: 24, padding: 20, borderWidth: 1, borderColor: '#e2e8f0', elevation: 3, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, marginBottom: 18 },
  audioTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  onAirBadge: { flexDirection: 'row', alignItems: 'center', marginRight: 10 },
  dotContainer: { width: 10, height: 10, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  pulseRing: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: '#ef4444' },
  innerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ef4444' },
  onAirText: { fontSize: 10, color: '#ef4444', fontWeight: 'bold', letterSpacing: 1 },
  studioText: { fontSize: 11, color: '#64748b', fontWeight: '600', flex: 1 },
  standbyText: { fontSize: 10, color: '#94a3b8' },
  
  miniAkhiriBtn: { backgroundColor: '#ecfdf5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#10b981' },
  miniAkhiriText: { color: '#059669', fontSize: 10, fontWeight: 'bold' },

  audioMainRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  audioTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', marginBottom: 4, letterSpacing: 0.5 },
  audioSubtitle: { fontSize: 11, color: '#64748b' },
  playButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#022c22', justifyContent: 'center', alignItems: 'center', shadowColor: '#022c22', shadowOpacity: 0.3, shadowRadius: 5 },
  playingButtonActive: { backgroundColor: '#d4af37' },

  modalSubStyle: { fontSize: 11, color: '#64748b', marginTop: 2 },
  liveIndicatorBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: '#a7f3d0' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10b981', marginRight: 5 },
  liveTextBadge: { fontSize: 10, fontWeight: 'bold', color: '#059669', letterSpacing: 0.5 },

  chatBubbleItemModal: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 3,
    elevation: 1
  },
  chatItemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  chatItemNama: { fontSize: 13, fontWeight: 'bold', color: '#022c22' },
  chatItemWilayah: { fontSize: 11, fontWeight: 'normal', color: '#64748b' },
  chatItemTime: { fontSize: 10, color: '#94a3b8' },
  chatItemText: { fontSize: 13, color: '#334155', lineHeight: 18 },

  scheduleCardContainer: { backgroundColor: '#fff', borderRadius: 24, padding: 18, borderWidth: 1, borderColor: '#e2e8f0', elevation: 3, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, marginBottom: 20 },
  scheduleHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  scheduleMainTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },

  scheduleItemCardCompact: { backgroundColor: '#f8fafc', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 10 },
  scheduleTopInfoCompact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  showTitleCompact: { fontSize: 14, fontWeight: 'bold', color: '#022c22', flex: 1, marginRight: 10 },
  statusDoneBadgeCompact: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start' },
  statusDoneTextCompact: { fontSize: 10, fontWeight: 'bold', color: '#fff' },
  showCategoryCompact: { fontSize: 11, color: '#64748b', marginBottom: 6 },
  footerTextCompact: { fontSize: 11, color: '#94a3b8', borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 8 },

  emptyJadwalBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 25 },
  emptyJadwalText: { color: '#64748b', fontSize: 12, textAlign: 'center', marginTop: 8, paddingHorizontal: 20 },

  bottomNavContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 65, backgroundColor: '#fff', flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e2e8f0', elevation: 10, paddingBottom: 5 },
  navItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navText: { fontSize: 10, color: '#64748b', fontWeight: '600', marginTop: 3 },
  fab: { position: 'absolute', bottom: 80, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: '#022c22', justifyContent: 'center', alignItems: 'center', elevation: 6, shadowColor: '#022c22', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },

  calNavRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 15, paddingHorizontal: 10 },
  calMonthText: { fontSize: 16, fontWeight: 'bold', color: '#022c22' },
  calDaysHeader: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 10 },
  calDayName: { width: '14%', textAlign: 'center', fontWeight: 'bold', fontSize: 12, color: '#64748b' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: '14.28%', height: 45, justifyContent: 'center', alignItems: 'center', marginBottom: 6, position: 'relative' },
  calCellText: { fontSize: 14, color: '#0f172a', fontWeight: '600' },
  redDotCalendar: { position: 'absolute', bottom: 6, width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },

  detailCardItem: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  detailPenyiarName: { fontSize: 14, fontWeight: 'bold', color: '#022c22', marginBottom: 4 },
  detailAcara: { fontSize: 13, color: '#334155', marginBottom: 2 },
  detailInfo: { fontSize: 11, color: '#64748b' },

  tabSwitchRow: { flexDirection: 'row', backgroundColor: '#f1f5f9', borderRadius: 12, padding: 4, marginBottom: 15 },
  tabSwitchBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabSwitchActive: { backgroundColor: '#022c22', elevation: 2 },
  tabSwitchText: { fontSize: 12, fontWeight: 'bold', color: '#64748b' },
  tabSwitchTextActive: { color: '#d4af37' },

  starsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  ratingLabelText: { fontSize: 12, fontWeight: 'bold', color: '#d97706', textAlign: 'center', marginBottom: 15 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalOverlayFull: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 15 },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 25, paddingBottom: 40 },
  modalContentFull: { backgroundColor: '#fff', borderRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeaderDrag: { width: 40, height: 5, backgroundColor: '#cbd5e1', borderRadius: 3, alignSelf: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 17, fontWeight: 'bold', color: '#0f172a' },
  modalSub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 15, marginTop: 5 },
  statusOptionsContainer: { gap: 10 },
  statusBtn: { padding: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1 },
  btnProses: { backgroundColor: '#fffbf1', borderColor: '#fde68a' },
  btnTextProses: { color: '#d97706', fontWeight: 'bold', fontSize: 13 },
  btnOnAir: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  btnTextOnAir: { color: '#dc2626', fontWeight: 'bold', fontSize: 13 },
  btnSelesai: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
  btnTextSelesai: { color: '#059669', fontWeight: 'bold', fontSize: 13 },
  closeModalBtn: { padding: 14, marginTop: 15, alignItems: 'center', borderRadius: 12, backgroundColor: '#f1f5f9' },
  closeModalText: { fontSize: 14, fontWeight: 'bold', color: '#64748b' },
  labelModal: { fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 8, marginTop: 15 },
  uploadBtn: { backgroundColor: '#f8fafc', padding: 16, borderRadius: 12, borderWidth: 1.5, borderColor: '#cbd5e1', borderStyle: 'dashed', alignItems: 'center' },
  uploadBtnSuccess: { borderColor: '#10b981', backgroundColor: '#ecfdf5', borderStyle: 'solid' },
  uploadBtnText: { color: '#059669', fontWeight: '600', fontSize: 13 },
  submitLaporanBtn: { backgroundColor: '#022c22', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 22 },
  submitLaporanText: { color: '#d4af37', fontWeight: 'bold', fontSize: 14, letterSpacing: 0.5 },
  inputForm: { backgroundColor: '#f1f5f9', padding: 14, borderRadius: 12, fontSize: 14, color: '#0f172a', borderWidth: 1, borderColor: '#e2e8f0' },
  programItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 25 },
  emptyText: { color: '#64748b', fontSize: 12, textAlign: 'center' }
});