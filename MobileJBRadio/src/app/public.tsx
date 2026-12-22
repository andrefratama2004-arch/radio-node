import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Animated, Image, Dimensions, Modal, TextInput, Platform } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { API_URL, STREAM_URL } from '../constants/api';
import { showAlert } from '../utils/alert';
import { findActiveBroadcast } from '../utils/schedule';

const { width } = Dimensions.get('window');

export default function PublicScreen() {
  const router = useRouter();

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [activeBroadcast, setActiveBroadcast] = useState<any>(null);

  // State untuk Modal Ulasan / Rating
  const [ulasanModalVisible, setUlasanModalVisible] = useState(false);
  const [namaPendengar, setNamaPendengar] = useState('');
  const [ratingBintang, setRatingBintang] = useState(5);
  const [komentarUlasan, setKomentarUlasan] = useState('');
  const [loadingKirim, setLoadingKirim] = useState(false);

  // Animasi gelombang & putaran
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  // --- REFERENSI AUDIO KHUSUS UNTUK WEB ---
  const webAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamUrl = STREAM_URL;
  const useNativeDriver = Platform.OS !== 'web';

  useEffect(() => {
    Animated.loop(
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver })
    ).start();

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

  useFocusEffect(
    useCallback(() => {
      fetchInfoOnAir();
      const interval = setInterval(fetchInfoOnAir, 60000);
      return () => clearInterval(interval);
    }, [])
  );

  useEffect(() => {
    let rotation: any = null;
    if (isPlaying) {
      rotation = Animated.loop(
        Animated.timing(rotateAnim, { toValue: 1, duration: 7000, useNativeDriver })
      );
      rotation.start();
    } else {
      rotateAnim.stopAnimation();
    }
    return () => {
      if (rotation) rotation.stop();
    };
  }, [isPlaying]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const pulseScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] });
  const pulseOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });

  const fetchInfoOnAir = () => {
    Promise.all([
      fetch(`${API_URL}/api/jadwal`).then((res) => res.json()),
      fetch(`${API_URL}/api/jadwal-global`).then((res) => res.json()).catch(() => null),
    ])
      .then(([jadwalRes, globalRes]) => {
        const programList = jadwalRes && Array.isArray(jadwalRes.program) ? jadwalRes.program : [];
        const jadwalGlobal =
          globalRes && globalRes.status === 'sukses' && Array.isArray(globalRes.data)
            ? globalRes.data
            : jadwalRes?.jadwal_terisi || [];

        const active = findActiveBroadcast(programList, jadwalGlobal, new Date());
        setActiveBroadcast(active);
      })
      .catch((err) => console.log("Gagal memuat info publik:", err));
  };

  const handleToggleStream = () => {
    if (!isPlaying) {
      setIsBuffering(true);
      
      // LOGIKA PEMUTAR BERCABANG (WEB VS MOBILE)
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
             showAlert(
               'Streaming Tidak Tersedia',
               'Audio siaran tidak dapat diputar saat ini. Pastikan koneksi internet aktif atau coba klik tombol play kembali.'
             );
          });
        }
      } else {
        // Logika Mobile (WebView akan dipicu lewat state isPlaying)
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

  // Fungsi Kirim Ulasan ke Database menggunakan API_URL dinamis
  const handleKirimUlasan = async () => {
    if (!namaPendengar.trim() || !komentarUlasan.trim()) {
      showAlert('Perhatian', 'Nama dan Komentar ulasan wajib diisi, Bang!');
      return;
    }

    setLoadingKirim(true);
    try {
      const response = await fetch(`${API_URL}/api/ulasan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_pendengar: namaPendengar,
          rating: ratingBintang,
          komentar: komentarUlasan
        }),
      });

      const json = await response.json();
      setLoadingKirim(false);

      if (json.status === 'sukses') {
        showAlert('Terima Kasih!', json.pesan || 'Ulasan Anda berhasil dikirim.');
        setUlasanModalVisible(false);
        setNamaPendengar('');
        setKomentarUlasan('');
        setRatingBintang(5);
      } else {
        showAlert('Gagal', json.pesan || 'Gagal mengirim ulasan.');
      }
    } catch (error) {
      setLoadingKirim(false);
      showAlert('Error Koneksi', 'Gagal terhubung ke server backend.');
    }
  };

  // HTML untuk WebView (Hanya digunakan di Mobile)
  const audioPlayerHtml = `
    <html>
      <body style="background-color: #000; margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh;">
        <audio id="radioAudio" src="${streamUrl}" preload="auto"></audio>
        <script>
          const audio = document.getElementById('radioAudio');
          if (${isPlaying}) { audio.play().catch(e => console.log(e)); } 
          else { audio.pause(); audio.currentTime = 0; }
        </script>
      </body>
    </html>
  `;

  return (
    <View style={styles.container}>
      {/* HEADER ELEGAN */}
      <View style={styles.headerContainer}>
        <Image 
          source={require('../../assets/images/jbradio-logo.png')} 
          style={styles.logoImage} 
          resizeMode="contain"
        />
        <TouchableOpacity style={styles.portalButton} onPress={() => router.replace('/login' as any)}>
          <Ionicons name="person-circle-outline" size={16} color="#d4af37" style={{marginRight: 4}} />
          <Text style={styles.portalButtonText}>Portal Penyiar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* HERO PLAYER SECTION */}
        <View style={styles.heroSection}>
          <Animated.View style={[styles.ambientGlow, { transform: [{ scale: pulseScale }], opacity: pulseOpacity }]} />

          <View style={styles.liveBadgeWrapper}>
            <View style={styles.liveDotAnim} />
            <Text style={styles.liveBadgeText}>ON AIR LIVE</Text>
          </View>

          <TouchableOpacity 
            style={styles.vinylContainer} 
            onPress={handleToggleStream}
            activeOpacity={0.9}
          >
            <Animated.View style={[styles.vinylDisc, { transform: [{ rotate: spin }] }]}>
              <View style={styles.vinylGroove1} />
              <View style={styles.vinylGroove2} />
              <View style={styles.vinylLabelCenter}>
                <View style={styles.vinylHole} />
              </View>
            </Animated.View>
            
            <View style={styles.vinylCenterCore}>
              {isBuffering ? (
                <ActivityIndicator size="small" color="#071611" />
              ) : (
                <Ionicons 
                  name={isPlaying ? "pause" : "radio"} 
                  size={26} 
                  color="#071611" 
                  style={isPlaying ? {} : { marginLeft: 2 }}
                />
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.metaContainer}>
            <Text style={styles.showTitle} numberOfLines={1}>
              {activeBroadcast ? String(activeBroadcast.nama_acara).toUpperCase() : "JB RADIO - SUARA EDUKASI"}
            </Text>
            <Text style={styles.announcerName} numberOfLines={1}>
              🎙️ Penyiar: {activeBroadcast && activeBroadcast.nama_penyiar ? String(activeBroadcast.nama_penyiar).toUpperCase() : "JB RADIO"}
            </Text>
          </View>

          <Text style={styles.statusNote}>
            {isBuffering 
              ? "Menghubungkan transmisi audio..." 
              : isPlaying 
                ? "♫ Mengudara dengan kualitas HD jernih" 
                : "Ketuk piringan di atas untuk memutar siaran"}
          </Text>

          {/* Sembunyikan secara sempurna WebView jika diakses lewat Web Browser */}
          {Platform.OS !== 'web' && (
            <View style={{ height: 0, width: 0, overflow: 'hidden' }}>
              <WebView originWhitelist={['*']} source={{ html: audioPlayerHtml }} allowsInlineMediaPlayback={true} mediaPlaybackRequiresUserAction={false} />
            </View>
          )}
        </View>

        {/* MENU INTERAKSI & ULASAN */}
        <Text style={styles.sectionLabel}>JELAJAHI & INTERAKSI</Text>
        
        <View style={styles.menuGridContainer}>
          <TouchableOpacity style={styles.minimalCard} onPress={() => router.push('/public-pesan' as any)} activeOpacity={0.8}>
            <View style={[styles.cardIconBox, { backgroundColor: 'rgba(5, 150, 105, 0.15)' }]}>
              <Ionicons name="chatbubbles" size={20} color="#34d399" />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.cardTitle}>Kirim Pesan</Text>
              <Text style={styles.cardSubtitle}>Sapa & request lagu</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#64748b" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.minimalCard} onPress={() => router.push('/public-jadwal' as any)} activeOpacity={0.8}>
            <View style={[styles.cardIconBox, { backgroundColor: 'rgba(217, 119, 6, 0.15)' }]}>
              <Ionicons name="calendar" size={20} color="#fbbf24" />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.cardTitle}>Jadwal Acara</Text>
              <Text style={styles.cardSubtitle}>Line-up program pekan ini</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#64748b" />
          </TouchableOpacity>

          {/* MENU BERI ULASAN / RATING */}
          <TouchableOpacity style={styles.minimalCard} onPress={() => setUlasanModalVisible(true)} activeOpacity={0.8}>
            <View style={[styles.cardIconBox, { backgroundColor: 'rgba(234, 179, 8, 0.15)' }]}>
              <Ionicons name="star" size={20} color="#facc15" />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.cardTitle}>Beri Ulasan & Rating</Text>
              <Text style={styles.cardSubtitle}>Nilai pengalaman mendengarkan</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#64748b" />
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* MODAL FORM ULASAN & RATING BINTANG */}
      <Modal visible={ulasanModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderDrag} />
            <Text style={styles.modalTitle}>Beri Penilaian Siaran</Text>
            <Text style={styles.modalSub}>Bagaimana kesan Anda mendengarkan JB Radio hari ini?</Text>

            {/* PEMILIH BINTANG (1 - 5) */}
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRatingBintang(star)}>
                  <Ionicons 
                    name={star <= ratingBintang ? "star" : "star-outline"} 
                    size={32} 
                    color="#f59e0b" 
                    style={{ marginHorizontal: 4 }}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.ratingLabelText}>{ratingBintang} dari 5 Bintang</Text>

            {/* INPUT NAMA */}
            <Text style={styles.labelModal}>Nama Pendengar</Text>
            <TextInput 
              style={styles.inputForm} 
              placeholder="Contoh: Siska Pendengar Setia" 
              placeholderTextColor="#94a3b8"
              value={namaPendengar}
              onChangeText={setNamaPendengar}
            />

            {/* INPUT KOMENTAR / ULASAN */}
            <Text style={styles.labelModal}>Kesan & Pesan / Ulasan</Text>
            <TextInput 
              style={[styles.inputForm, { height: 90, textAlignVertical: 'top' }]} 
              placeholder="Tulis ulasan, masukan kualitas suara, atau sapaan..." 
              placeholderTextColor="#94a3b8"
              multiline
              value={komentarUlasan}
              onChangeText={setKomentarUlasan}
            />

            {/* TOMBOL KIRIM */}
            <TouchableOpacity style={styles.submitBtn} onPress={handleKirimUlasan} disabled={loadingKirim}>
              {loadingKirim ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>KIRIM ULASAN</Text>
              )}
            </TouchableOpacity>

            {/* TOMBOL BATAL */}
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setUlasanModalVisible(false)}>
              <Text style={styles.closeModalText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050e0b' },
  
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  logoImage: { width: 110, height: 36 },
  portalButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(212, 175, 55, 0.1)', 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: 'rgba(212, 175, 55, 0.3)' 
  },
  portalButtonText: { color: '#d4af37', fontSize: 11, fontWeight: 'bold' },

  scrollContent: { padding: 20, paddingBottom: 40 },

  heroSection: {
    alignItems: 'center',
    paddingVertical: 15,
    marginBottom: 20,
    position: 'relative',
  },
  ambientGlow: {
    position: 'absolute',
    top: 50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
  },
  liveBadgeWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  liveDotAnim: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#ef4444',
    marginRight: 6,
  },
  liveBadgeText: { fontSize: 10, color: '#f87171', fontWeight: 'bold', letterSpacing: 1.2 },

  vinylContainer: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#0c1f18',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 25,
    borderWidth: 4,
    borderColor: '#112e23',
    elevation: 12,
    shadowColor: '#34d399',
    shadowOpacity: 0.3,
    shadowRadius: 15,
  },
  vinylDisc: {
    position: 'absolute',
    width: 134,
    height: 134,
    borderRadius: 67,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vinylGroove1: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  vinylGroove2: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  vinylLabelCenter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#34d399',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vinylHole: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#050e0b',
  },
  vinylCenterCore: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#34d399',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },

  metaContainer: { alignItems: 'center', marginBottom: 15, paddingHorizontal: 15, width: '100%' },
  showTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 6, letterSpacing: 0.3 },
  announcerName: { fontSize: 12, color: '#94a3b8', fontWeight: '500', textAlign: 'center' },

  statusNote: { fontSize: 11, color: '#34d399', fontStyle: 'italic', letterSpacing: 0.3 },

  sectionLabel: { fontSize: 11, fontWeight: 'bold', color: '#64748b', marginBottom: 12, marginLeft: 4, letterSpacing: 1.2 },
  menuGridContainer: { gap: 10 },
  minimalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0b1a14',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  cardIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  cardTitle: { fontSize: 13, fontWeight: 'bold', color: '#fff', marginBottom: 2 },
  cardSubtitle: { fontSize: 11, color: '#94a3b8' },

  // Styling Modal Ulasan
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 25, paddingBottom: 40 },
  modalHeaderDrag: { width: 40, height: 5, backgroundColor: '#cbd5e1', borderRadius: 3, alignSelf: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', textAlign: 'center' },
  modalSub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 20, marginTop: 5 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  ratingLabelText: { fontSize: 12, fontWeight: 'bold', color: '#d97706', textAlign: 'center', marginBottom: 15 },
  labelModal: { fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6, marginTop: 12 },
  inputForm: { backgroundColor: '#f1f5f9', padding: 14, borderRadius: 12, fontSize: 14, color: '#0f172a', borderWidth: 1, borderColor: '#e2e8f0' },
  submitBtn: { backgroundColor: '#022c22', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  submitBtnText: { color: '#d4af37', fontWeight: 'bold', fontSize: 14, letterSpacing: 0.5 },
  closeModalBtn: { padding: 14, marginTop: 10, alignItems: 'center', borderRadius: 12, backgroundColor: '#f1f5f9' },
  closeModalText: { fontSize: 14, fontWeight: 'bold', color: '#64748b' }
});