import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Modal, TextInput, FlatList, Image, Linking, Platform } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/api';
import { showAlert, showConfirm } from '../utils/alert';

export default function AdminDashboardScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'penyiar'>('dashboard');

  const [ulasanList, setUlasanList] = useState<any[]>([]);
  const [jadwalGlobalList, setJadwalGlobalList] = useState<any[]>([]);
  const [programMasterList, setProgramMasterList] = useState<any[]>([]);
  const [pengajuanList, setPengajuanList] = useState<any[]>([]);
  const [statistikPenyiarList, setStatistikPenyiarList] = useState<any[]>([]);
  
  // State Pencarian Penyiar
  const [searchQuery, setSearchQuery] = useState('');

  // State Statistik Ringkas
  const [totalUlasan, setTotalUlasan] = useState(0);
  const [rataRating, setRataRating] = useState('0.0');
  const [totalPenyiar, setTotalPenyiar] = useState(0);

  // State Pop-up Arsip Naskah Penyiar
  const [naskahModalVisible, setNaskahModalVisible] = useState(false);
  const [selectedPenyiarNaskah, setSelectedPenyiarNaskah] = useState<any>(null);
  const [naskahListPenyiar, setNaskahListPenyiar] = useState<any[]>([]);
  const [loadingNaskah, setLoadingNaskah] = useState(false);

  // State Pop-up Kalender Monitoring
  const [kalenderModalVisible, setKalenderModalVisible] = useState(false);
  const [selectedFilterDate, setSelectedFilterDate] = useState(new Date());
  const [showFilterDateTimePicker, setShowFilterDateTimePicker] = useState(false);
  const [filterTanggalStr, setFilterTanggalStr] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  // State Fitur Admin Tambah/Tetapkan Jadwal
  const [tambahJadwalModalVisible, setTambahJadwalModalVisible] = useState(false);
  const [penyiarList, setPenyiarList] = useState<any[]>([]);
  const [programList, setProgramList] = useState<any[]>([]);
  const [selectedPenyiar, setSelectedPenyiar] = useState<any>(null);
  const [selectedProgram, setSelectedProgram] = useState<any>(null);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tanggalSiaran, setTanggalSiaran] = useState('');
  
  const [penyiarModalVisible, setPenyiarModalVisible] = useState(false);
  const [programModalVisible, setProgramModalVisible] = useState(false);
  const [loadingSimpan, setLoadingSimpan] = useState(false);

  // Fungsi Helper untuk membuat huruf kapital di awal kata
  const formatCapitalize = (str: string) => {
    if (!str) return '';
    return str.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const fetchDataAdmin = () => {
    setLoading(true);
    
    // 1. Ulasan
    fetch(`${API_URL}/api/admin/ulasan`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setUlasanList(data.data);
          setTotalUlasan(data.data.length);
          if (data.data.length > 0) {
            const totalBintang = data.data.reduce((acc: number, curr: any) => acc + Number(curr.rating), 0);
            setRataRating((totalBintang / data.data.length).toFixed(1));
          } else {
            setRataRating('0.0');
          }
        }
      })
      .catch((err) => console.log("Gagal memuat ulasan admin:", err));

    // 2. Statistik Penyiar & Keaktifan
    fetch(`${API_URL}/api/admin/penyiar-statistik`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setStatistikPenyiarList(data.data);
          setPenyiarList(data.data); 
          setTotalPenyiar(data.data.length);
        }
      })
      .catch((err) => console.log("Gagal memuat statistik penyiar:", err));

    // 3. Program Siaran (Master)
    fetch(`${API_URL}/api/jadwal`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.program)) {
          setProgramList(data.program);
          setProgramMasterList(data.program);
        }
      })
      .catch((err) => console.log("Gagal memuat program siaran:", err));

    // 4. Jadwal Global
    fetch(`${API_URL}/api/jadwal-global`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setJadwalGlobalList(data.data);
        }
      })
      .catch((err) => console.log("Gagal memuat jadwal global:", err));

    // 5. Pengajuan Jadwal Pending
    fetch(`${API_URL}/api/admin/pengajuan-list`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setPengajuanList(data.data);
        }
        setLoading(false);
        setRefreshing(false);
      })
      .catch((err) => {
        console.log("Gagal memuat pengajuan:", err);
        setLoading(false);
        setRefreshing(false);
      });
  };

  useFocusEffect(
    useCallback(() => {
      fetchDataAdmin();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDataAdmin();
  };

  const handleBukaArsipNaskah = (penyiar: any) => {
    setSelectedPenyiarNaskah(penyiar);
    setNaskahModalVisible(true);
    setLoadingNaskah(true);

    fetch(`${API_URL}/api/admin/penyiar-naskah/${penyiar.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === 'sukses' && Array.isArray(data.data)) {
          setNaskahListPenyiar(data.data);
        } else {
          setNaskahListPenyiar([]);
        }
        setLoadingNaskah(false);
      })
      .catch((err) => {
        console.log("Gagal memuat naskah penyiar:", err);
        setNaskahListPenyiar([]);
        setLoadingNaskah(false);
      });
  };

  const handleBukaFileBrowser = (filename: string) => {
    const fileUrl = `${API_URL}/uploads/${filename}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(fileUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    Linking.openURL(fileUrl).catch((err) => 
      showAlert('Gagal', 'Tidak dapat membuka tautan file di browser: ' + err)
    );
  };

  const handleProsesPengajuan = async (jadwal_id: number, riwayat_id: number, aksi: 'Setuju' | 'Tolak') => {
    try {
      const response = await fetch(`${API_URL}/api/admin/proses-pengajuan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jadwal_id, riwayat_id, aksi })
      });
      const json = await response.json();
      if (json.status === 'sukses') {
        showAlert('Berhasil', json.pesan);
        fetchDataAdmin();
      } else {
        showAlert('Gagal', json.pesan);
      }
    } catch (error) {
      showAlert('Error', 'Gagal memproses pengajuan.');
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      setTanggalSiaran(`${year}-${month}-${day}`);
    }
  };

  const onFilterDateChange = (event: any, selectedDate?: Date) => {
    setShowFilterDateTimePicker(false);
    if (selectedDate) {
      setSelectedFilterDate(selectedDate);
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      setFilterTanggalStr(`${year}-${month}-${day}`);
    }
  };

  const handleSimpanJadwalAdmin = async () => {
    if (!selectedPenyiar || !tanggalSiaran || !selectedProgram) {
      showAlert('Perhatian', 'Semua kolom (Penyiar, Tanggal, Program) wajib diisi!');
      return;
    }

    setLoadingSimpan(true);
    try {
      const response = await fetch(`${API_URL}/api/admin/tambah-jadwal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pengguna_id: selectedPenyiar.id,
          tanggal_siaran: tanggalSiaran,
          program_siaran_id: selectedProgram.id
        })
      });

      const json = await response.json();
      setLoadingSimpan(false);

      if (json.status === 'sukses') {
        showAlert('Berhasil', 'Jadwal berhasil ditetapkan untuk ' + formatCapitalize(selectedPenyiar.nama));
        setTambahJadwalModalVisible(false);
        setSelectedPenyiar(null);
        setSelectedProgram(null);
        setTanggalSiaran('');
        fetchDataAdmin();
      } else {
        showAlert('Gagal', json.pesan || 'Terjadi kesalahan pada server.');
      }
    } catch (error) {
      setLoadingSimpan(false);
      showAlert('Error Koneksi', 'Gagal terhubung ke server backend.');
    }
  };

  const getCombinedScheduleForDate = (targetDateStr: string) => {
    const terisiPadaTanggal = jadwalGlobalList.filter((item: any) => {
      const itemDate = item.tanggal ? item.tanggal.split('T')[0] : '';
      return itemDate === targetDateStr;
    });

    return programMasterList.map((prog: any) => {
      const found = terisiPadaTanggal.find((t: any) => 
        String(t.nama_acara).toLowerCase().trim() === String(prog.program_siaran).toLowerCase().trim()
      );

      if (found) {
        return found;
      } else {
        return {
          tanggal: targetDateStr,
          nama_penyiar: 'JB Radio (Belum Ditugaskan)',
          nama_acara: prog.program_siaran,
          waktu: prog.waktu,
          jenis_musik: prog.jenis_musik,
          status: 'Kosong'
        };
      }
    });
  };

  const currentPopupJadwal = getCombinedScheduleForDate(filterTanggalStr);

  // Filter Penyiar Berdasarkan Pencarian Search Bar
  const filteredPenyiarList = statistikPenyiarList.filter((penyiar: any) => 
    penyiar.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (penyiar.universitas && penyiar.universitas.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <View style={styles.container}>
      {/* HEADER KARTU ADMIN EKSEKUTIF */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <View style={styles.logoContainer}>
            <Image 
              source={require('../../assets/images/jbradio-logo.png')} 
              style={styles.logoImage} 
              resizeMode="contain"
            />
          </View>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() =>
              showConfirm('Keluar Panel Admin', 'Yakin ingin keluar dari Panel Administrator?', () => {
                router.replace('/login' as any);
              }, 'Keluar')
            }
          >
            <Ionicons name="log-out-outline" size={16} color="#ef4444" style={{marginRight: 4}} />
            <Text style={styles.logoutText}>Keluar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.adminTitleRow}>
          <View style={styles.adminBadge}>
            <Ionicons name="shield-checkmark" size={14} color="#d4af37" />
            <Text style={styles.adminBadgeText}>PANEL ADMINISTRATOR</Text>
          </View>
          <Text style={styles.adminWelcome}>Pusat Kontrol & Monitoring Siaran</Text>
        </View>

        {/* 3 KOTAK STATISTIK SEIMBANG */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Ionicons name="star" size={18} color="#facc15" style={{marginBottom: 4}} />
            <Text style={styles.statNumber}>{rataRating} <Text style={{fontSize: 11, color: '#94a3b8'}}>/5</Text></Text>
            <Text style={styles.statLabel}>Rating Siaran</Text>
          </View>

          <View style={styles.statBox}>
            <Ionicons name="chatbubbles" size={18} color="#34d399" style={{marginBottom: 4}} />
            <Text style={styles.statNumber}>{totalUlasan}</Text>
            <Text style={styles.statLabel}>Total Ulasan</Text>
          </View>

          <View style={styles.statBox}>
            <Ionicons name="people" size={18} color="#38bdf8" style={{marginBottom: 4}} />
            <Text style={styles.statNumber}>{totalPenyiar}</Text>
            <Text style={styles.statLabel}>Penyiar Magang</Text>
          </View>
        </View>
      </View>

      {/* KONTEN UTAMA BERDASARKAN TAB AKTIF */}
      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#022c22']} tintColor="#022c22" />}
      >
        
        {activeTab === 'dashboard' ? (
          <>
            {/* SECTION 1: PENGAJUAN JADWAL PENDING */}
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>📥 Pengajuan Jadwal Pending</Text>
                <Text style={styles.sectionSub}>Menunggu persetujuan admin</Text>
              </View>
              {pengajuanList.length > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{pengajuanList.length}</Text>
                </View>
              )}
            </View>

            {loading ? (
              <ActivityIndicator size="small" color="#022c22" style={{ marginVertical: 15 }} />
            ) : pengajuanList.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="checkmark-done-outline" size={32} color="#10b981" />
                <Text style={styles.emptyText}>Tidak ada pengajuan jadwal baru saat ini.</Text>
              </View>
            ) : (
              pengajuanList.map((item, index) => (
                <View key={index} style={styles.pengajuanCard}>
                  <View style={styles.pengajuanTopRow}>
                    <Text style={styles.pengajuanPenyiar}>🎙️ {formatCapitalize(item.nama_penyiar)}</Text>
                    <Text style={styles.pengajuanTanggal}>📅 {item.tanggal}</Text>
                  </View>
                  <Text style={styles.pengajuanAcara}>📻 {item.nama_acara} ({item.waktu})</Text>
                  <Text style={styles.pengajuanCatatan}>📝 "{item.catatan_penyiar}"</Text>

                  <View style={styles.pengajuanBtnRow}>
                    <TouchableOpacity 
                      style={[styles.aksiBtn, styles.btnSetuju]} 
                      onPress={() => handleProsesPengajuan(item.jadwal_id, item.riwayat_id, 'Setuju')}
                    >
                      <Ionicons name="checkmark" size={14} color="#fff" style={{marginRight: 4}} />
                      <Text style={styles.aksiBtnText}>Setujui</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.aksiBtn, styles.btnTolak]} 
                      onPress={() => handleProsesPengajuan(item.jadwal_id, item.riwayat_id, 'Tolak')}
                    >
                      <Ionicons name="close" size={14} color="#fff" style={{marginRight: 4}} />
                      <Text style={styles.aksiBtnText}>Tolak</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}

            {/* SECTION 2: ULASAN & EVALUASI */}
            <View style={[styles.sectionHeaderRow, { marginTop: 25 }]}>
              <View>
                <Text style={styles.sectionTitle}>💬 Ulasan & Evaluasi Terbaru</Text>
                <Text style={styles.sectionSub}>Dari pendengar & penyiar magang</Text>
              </View>
            </View>

            {ulasanList.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="chatbubble-outline" size={35} color="#94a3b8" />
                <Text style={styles.emptyText}>Belum ada ulasan atau penilaian masuk.</Text>
              </View>
            ) : (
              ulasanList.map((item, index) => (
                <View key={index} style={styles.ulasanCard}>
                  <View style={styles.ulasanTopRow}>
                    <Text style={styles.ulasanNama}>{formatCapitalize(item.nama_pendengar)}</Text>
                    <View style={styles.starBadgeContainer}>
                      <Ionicons name="star" size={14} color="#f59e0b" style={{marginRight: 4}} />
                      <Text style={styles.starBadgeText}>{item.rating} / 5</Text>
                    </View>
                  </View>
                  <Text style={styles.ulasanKomentar}>"{item.komentar}"</Text>
                  <Text style={styles.ulasanDate}>🕒 {item.created_at ? item.created_at.replace('T', ' ').substring(0, 16) : 'Baru saja'}</Text>
                </View>
              ))
            )}
          </>
        ) : (
          <>
            {/* TAB PENYIAR: PENCARIAN & REKAP KEAKTIFAN */}
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>👥 Rekap Keaktifan Penyiar</Text>
                <Text style={styles.sectionSub}>Urutan dari jam terbang paling sedikit</Text>
              </View>
            </View>

            {/* SEARCH BAR PENCARIAN PENYIAR */}
            <View style={styles.searchBarContainer}>
              <Ionicons name="search" size={18} color="#64748b" style={{marginRight: 8}} />
              <TextInput 
                style={styles.searchInput}
                placeholder="Cari nama penyiar atau universitas..."
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>

            {filteredPenyiarList.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="search-outline" size={35} color="#94a3b8" />
                <Text style={styles.emptyText}>Penyiar yang dicari tidak ditemukan.</Text>
              </View>
            ) : (
              filteredPenyiarList.map((penyiar: any, index: number) => {
                const totalSelesai = Number(penyiar.total_siaran_selesai || 0);
                let badgeStatusStyle = styles.badgeAktif;
                let badgeTextLabel = 'Aktif Siaran 🟢';
                if (totalSelesai === 0) {
                  badgeStatusStyle = styles.badgeBelum;
                  badgeTextLabel = 'Belum Siaran ⚠️';
                }

                return (
                  <TouchableOpacity 
                    key={index} 
                    style={styles.penyiarCardStat} 
                    onPress={() => handleBukaArsipNaskah(penyiar)}
                    activeOpacity={0.9}
                  >
                    <View style={styles.penyiarTopRowStat}>
                      <View style={styles.avatarMiniBox}>
                        <Ionicons name="person" size={16} color="#022c22" />
                      </View>
                      <View style={{flex: 1, marginLeft: 10}}>
                        <Text style={styles.penyiarNamaStat}>
                          {formatCapitalize(penyiar.nama)}{' '}
                          <Ionicons name="chevron-forward" size={12} color="#022c22" />
                        </Text>
                        <Text style={styles.penyiarKampusStat}>{formatCapitalize(penyiar.universitas || 'Kampus Mitra')}</Text>
                      </View>
                      <View style={[styles.badgeStatPenyiar, badgeStatusStyle]}>
                        <Text style={styles.badgeStatText}>{badgeTextLabel}</Text>
                      </View>
                    </View>

                    <View style={styles.penyiarFooterStat}>
                      <View style={styles.statPill}>
                        <Ionicons name="radio" size={13} color="#059669" style={{marginRight: 4}} />
                        <Text style={styles.statPillText}>Total Selesai: <Text style={{fontWeight: 'bold', color: '#022c22'}}>{totalSelesai} Sesi</Text></Text>
                      </View>
                      <Text style={styles.infoArsipHint}>Lihat naskah</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}

      </ScrollView>

      {/* FLOATING ACTION BUTTON (FAB) UNTUK TETAPKAN JADWAL */}
      <TouchableOpacity style={styles.fab} onPress={() => setTambahJadwalModalVisible(true)} activeOpacity={0.85}>
        <Ionicons name="add" size={26} color="#fff" />
      </TouchableOpacity>

      {/* BILAH NAVIGASI BAWAH */}
      <View style={styles.bottomNavContainer}>
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('dashboard')}
        >
          <Ionicons name={activeTab === 'dashboard' ? "grid" : "grid-outline"} size={22} color={activeTab === 'dashboard' ? "#022c22" : "#64748b"} />
          <Text style={[styles.navText, activeTab === 'dashboard' && { color: '#022c22', fontWeight: 'bold' }]}>Dashboard</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('penyiar')}
        >
          <Ionicons name={activeTab === 'penyiar' ? "people" : "people-outline"} size={22} color={activeTab === 'penyiar' ? "#022c22" : "#64748b"} />
          <Text style={[styles.navText, activeTab === 'penyiar' && { color: '#022c22', fontWeight: 'bold' }]}>Penyiar</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setKalenderModalVisible(true)}
        >
          <Ionicons name="calendar-outline" size={22} color="#64748b" />
          <Text style={styles.navText}>Kalender</Text>
        </TouchableOpacity>
      </View>

      {/* POP-UP MODAL ARSIP NASKAH PENYIAR */}
      <Modal visible={naskahModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlayFull}>
          <View style={styles.modalContentFull}>
            <View style={styles.modalHeaderDrag} />
            
            <View style={{marginBottom: 12}}>
              <Text style={styles.modalTitle}>📂 Arsip Naskah Siaran</Text>
              <Text style={styles.modalSub}>Penyiar: <Text style={{fontWeight: 'bold', color: '#022c22'}}>{formatCapitalize(selectedPenyiarNaskah?.nama)}</Text></Text>
            </View>

            {loadingNaskah ? (
              <ActivityIndicator size="small" color="#022c22" style={{marginVertical: 20}} />
            ) : naskahListPenyiar.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="document-text-outline" size={35} color="#94a3b8" />
                <Text style={styles.emptyText}>Belum ada naskah atau laporan yang dikirimkan oleh penyiar ini.</Text>
              </View>
            ) : (
              <ScrollView style={{maxHeight: 380, marginTop: 5}} showsVerticalScrollIndicator={false}>
                {naskahListPenyiar.map((naskah: any, idx: number) => (
                  <View key={idx} style={styles.naskahItemCard}>
                    <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6}}>
                      <Text style={{fontSize: 12, fontWeight: 'bold', color: '#d97706'}}>📅 {naskah.tanggal}</Text>
                      <View style={styles.statusSelesaiBadge}>
                        <Text style={{fontSize: 9, fontWeight: 'bold', color: '#16a34a'}}>Selesai 🟢</Text>
                      </View>
                    </View>
                    <Text style={{fontSize: 14, fontWeight: 'bold', color: '#0f172a', marginBottom: 4}}>📻 {naskah.nama_acara} ({naskah.waktu})</Text>
                    
                    <TouchableOpacity 
                      style={styles.openBrowserBtn} 
                      onPress={() => handleBukaFileBrowser(naskah.file_laporan)}
                    >
                      <Ionicons name="open-outline" size={15} color="#fff" style={{marginRight: 6}} />
                      <Text style={styles.openBrowserText}>Buka Naskah di Browser (Chrome)</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setNaskahModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup Arsip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* POP-UP MODAL KALENDER & MONITORING JADWAL */}
      <Modal visible={kalenderModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlayFull}>
          <View style={styles.modalContentFull}>
            <View style={styles.modalHeaderDrag} />
            
            <View style={{marginBottom: 12}}>
              <Text style={styles.modalTitle}>Kalender & Jadwal Siaran</Text>
              <Text style={styles.modalSub}>Monitoring jadwal seluruh penyiar harian:</Text>
            </View>

            {/* PERBAIKAN DATEPICKER 1: KALENDER MONITORING */}
            {Platform.OS === 'web' ? (
              <View style={{ marginBottom: 15 }}>
                <input 
                  type="date"
                  value={filterTanggalStr || ''}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    if (rawVal) {
                      let finalDate = rawVal;
                      // Cek jika input mengandung garis miring (DD/MM/YYYY)
                      if (rawVal.includes('/')) {
                        const parts = rawVal.split('/');
                        if (parts.length === 3) {
                          // Susun paksa ke YYYY-MM-DD
                          finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                        }
                      } 
                      // Cek jika input pakai strip tapi tahunnya di belakang (DD-MM-YYYY)
                      else if (rawVal.includes('-') && rawVal.split('-')[0].length !== 4) {
                        const parts = rawVal.split('-');
                        finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                      }

                      setSelectedFilterDate(new Date(`${finalDate}T00:00:00`));
                      setFilterTanggalStr(finalDate);
                    }
                  }}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '14px',
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f1f5f9',
                    color: '#0f172a',
                    fontSize: '14px',
                    fontFamily: 'inherit',
                    outline: 'none',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                />
              </View>
            ) : (
              <>
                <TouchableOpacity style={styles.datePickerCardBox} onPress={() => setShowFilterDateTimePicker(true)}>
                  <View style={{flexDirection: 'row', alignItems: 'center'}}>
                    <Ionicons name="calendar" size={20} color="#d4af37" style={{marginRight: 10}} />
                    <View>
                      <Text style={{fontSize: 10, color: '#64748b', fontWeight: 'bold'}}>TANGGAL TERPILIH</Text>
                      <Text style={{fontSize: 15, fontWeight: 'bold', color: '#022c22'}}>{filterTanggalStr}</Text>
                    </View>
                  </View>
                  <Ionicons name="create-outline" size={16} color="#d4af37" />
                </TouchableOpacity>

                {showFilterDateTimePicker && (
                  <DateTimePicker value={selectedFilterDate} mode="date" display="default" onChange={onFilterDateChange} />
                )}
              </>
            )}

            <ScrollView style={{maxHeight: 380, marginTop: 5}} showsVerticalScrollIndicator={false}>
              {currentPopupJadwal.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>Tidak ada program siaran.</Text>
                </View>
              ) : (
                currentPopupJadwal.map((item: any, idx: number) => (
                  <View key={idx} style={styles.jadwalPopupCard}>
                    <View style={styles.jadwalTopRow}>
                      <Text style={styles.jadwalWaktuText}>🕒 {item.waktu}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: item.status === 'On Air' ? '#fee2e2' : item.status === 'Selesai' ? '#dcfce7' : '#fef3c7' }]}>
                        <Text style={[styles.statusText, { color: item.status === 'On Air' ? '#dc2626' : item.status === 'Selesai' ? '#16a34a' : '#d97706' }]}>
                          {item.status || 'Proses'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.jadwalAcaraModal}>📻 {item.nama_acara}</Text>
                    <Text style={styles.jadwalPenyiarModal}>🎙️ {formatCapitalize(item.nama_penyiar)}</Text>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setKalenderModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup Kalender</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL TAMBAH JADWAL OLEH ADMIN */}
      <Modal visible={tambahJadwalModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlayFull}>
          <View style={styles.modalContentFull}>
             <View style={styles.modalHeaderDrag} />
             <Text style={styles.modalTitle}>Tetapkan Jadwal Penyiar</Text>
             <Text style={styles.modalSub}>Pilih penyiar magang dan slot siaran.</Text>
             
             <ScrollView style={{marginTop: 5}} showsVerticalScrollIndicator={false}>
                <Text style={styles.labelModal}>Pilih Penyiar Magang</Text>
                <TouchableOpacity style={styles.inputForm} onPress={() => setPenyiarModalVisible(true)}>
                  <Text style={{color: selectedPenyiar ? '#0f172a' : '#94a3b8', fontWeight: selectedPenyiar ? 'bold' : 'normal'}}>
                    {selectedPenyiar ? `🎙️ ${formatCapitalize(selectedPenyiar.nama)} (${formatCapitalize(selectedPenyiar.universitas)})` : 'Ketuk untuk pilih penyiar...'}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.labelModal}>Tanggal Siaran</Text>
                
                {/* PERBAIKAN DATEPICKER 2: TETAPKAN TANGGAL JADWAL */}
                {Platform.OS === 'web' ? (
                  <View style={{ marginBottom: 15 }}>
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
                      <Text style={{ color: tanggalSiaran ? '#0f172a' : '#94a3b8', fontWeight: tanggalSiaran ? 'bold' : 'normal' }}>
                        {tanggalSiaran ? `📅 ${tanggalSiaran}` : 'Pilih Tanggal Siaran...'}
                      </Text>
                    </TouchableOpacity>

                    {showDatePicker && (
                      <DateTimePicker value={date} mode="date" display="default" onChange={onDateChange} />
                    )}
                  </>
                )}

                <Text style={styles.labelModal}>Pilih Program Siaran</Text>
                <TouchableOpacity style={styles.inputForm} onPress={() => setProgramModalVisible(true)}>
                  <Text style={{color: selectedProgram ? '#0f172a' : '#94a3b8', fontWeight: selectedProgram ? 'bold' : 'normal'}}>
                    {selectedProgram ? `📻 ${selectedProgram.program_siaran} (${selectedProgram.waktu})` : 'Ketuk untuk pilih program...'}
                  </Text>
                </TouchableOpacity>
             </ScrollView>

             <TouchableOpacity style={styles.submitLaporanBtn} onPress={handleSimpanJadwalAdmin} disabled={loadingSimpan}>
               {loadingSimpan ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitLaporanText}>TETAPKAN JADWAL</Text>}
             </TouchableOpacity>

             <TouchableOpacity style={styles.closeModalBtn} onPress={() => setTambahJadwalModalVisible(false)}>
               <Text style={styles.closeModalText}>Batal</Text>
             </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL PILIH PENYIAR */}
      <Modal visible={penyiarModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, {maxHeight: '75%'}]}>
            <Text style={styles.modalTitle}>Pilih Penyiar Magang</Text>
            <FlatList
              data={penyiarList}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.programItem} onPress={() => { setSelectedPenyiar(item); setPenyiarModalVisible(false); }}>
                  <Text style={{fontSize: 15, fontWeight: 'bold', color: '#0f172a'}}>{formatCapitalize(item.nama)}</Text>
                  <Text style={{fontSize: 12, color: '#64748b'}}>🎓 {formatCapitalize(item.universitas)}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setPenyiarModalVisible(false)}>
              <Text style={styles.closeModalText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL PILIH PROGRAM */}
      <Modal visible={programModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, {maxHeight: '75%'}]}>
            <Text style={styles.modalTitle}>Pilih Program Siaran</Text>
            <FlatList
              data={programList}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.programItem} onPress={() => { setSelectedProgram(item); setProgramModalVisible(false); }}>
                  <Text style={{fontSize: 15, fontWeight: 'bold', color: '#0f172a'}}>{item.program_siaran}</Text>
                  <Text style={{fontSize: 12, color: '#64748b'}}>🕒 {item.waktu} • 🎵 {item.jenis_musik}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setProgramModalVisible(false)}>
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
  headerCard: {
    backgroundColor: '#022c22',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10
  },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  logoContainer: { backgroundColor: 'transparent' },
  logoImage: { width: 130, height: 40 },
  logoutButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(239, 68, 68, 0.1)', 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: 'rgba(239, 68, 68, 0.3)' 
  },
  logoutText: { color: '#f87171', fontSize: 11, fontWeight: 'bold' },
  adminTitleRow: { marginBottom: 15 },
  adminBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: 'rgba(212, 175, 55, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginBottom: 6, borderWidth: 1, borderColor: 'rgba(212, 175, 55, 0.3)' },
  adminBadgeText: { color: '#d4af37', fontSize: 10, fontWeight: 'bold', marginLeft: 4, letterSpacing: 0.5 },
  adminWelcome: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: 16, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  statNumber: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginBottom: 2 },
  statLabel: { fontSize: 10, color: '#cbd5e1', textAlign: 'center' },

  scrollContent: { padding: 20, paddingBottom: 110 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  sectionSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  countBadge: { backgroundColor: '#ef4444', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  countBadgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },

  // Search Bar Styling
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a'
  },

  pengajuanCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#fef3c7', elevation: 2 },
  pengajuanTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  pengajuanPenyiar: { fontSize: 14, fontWeight: 'bold', color: '#022c22' },
  pengajuanTanggal: { fontSize: 11, fontWeight: 'bold', color: '#d97706' },
  pengajuanAcara: { fontSize: 13, color: '#334155', marginBottom: 6 },
  pengajuanCatatan: { fontSize: 12, color: '#64748b', fontStyle: 'italic', marginBottom: 12, backgroundColor: '#f8fafc', padding: 8, borderRadius: 8 },
  pengajuanBtnRow: { flexDirection: 'row', gap: 10 },
  aksiBtn: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  btnSetuju: { backgroundColor: '#10b981' },
  btnTolak: { backgroundColor: '#ef4444' },
  aksiBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },

  ulasanCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0', elevation: 2 },
  ulasanTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  ulasanNama: { fontSize: 14, fontWeight: 'bold', color: '#022c22' },
  starBadgeContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: '#fde68a' },
  starBadgeText: { fontSize: 11, fontWeight: 'bold', color: '#d97706' },
  ulasanKomentar: { fontSize: 13, color: '#334155', fontStyle: 'italic', marginBottom: 10, lineHeight: 18 },
  ulasanDate: { fontSize: 10, color: '#94a3b8' },

  // Styling Kartu Statistik Penyiar & Arsip Naskah
  penyiarCardStat: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0', elevation: 2 },
  penyiarTopRowStat: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatarMiniBox: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fef3c7', justifyContent: 'center', alignItems: 'center' },
  penyiarNamaStat: { fontSize: 14, fontWeight: 'bold', color: '#022c22' },
  penyiarKampusStat: { fontSize: 11, color: '#64748b', marginTop: 1 },
  badgeStatPenyiar: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeAktif: { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' },
  badgeBelum: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' },
  badgeStatText: { fontSize: 10, fontWeight: 'bold', color: '#059669' },
  penyiarFooterStat: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 10 },
  statPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdf4', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statPillText: { fontSize: 11, color: '#059669' },
  infoArsipHint: { fontSize: 11, color: '#d97706', fontWeight: 'bold' },

  naskahItemCard: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  statusSelesaiBadge: { backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  openBrowserBtn: { flexDirection: 'row', backgroundColor: '#022c22', padding: 10, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  openBrowserText: { color: '#d4af37', fontSize: 12, fontWeight: 'bold' },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 22, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 10 },
  emptyText: { color: '#64748b', fontSize: 12, marginTop: 6, textAlign: 'center', paddingHorizontal: 20 },

  fab: { position: 'absolute', bottom: 75, right: 20, width: 52, height: 52, borderRadius: 26, backgroundColor: '#022c22', justifyContent: 'center', alignItems: 'center', elevation: 8, shadowColor: '#022c22', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 4 } },
  
  bottomNavContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60, backgroundColor: '#fff', flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e2e8f0', elevation: 10, paddingBottom: 5 },
  navItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navText: { fontSize: 10, color: '#64748b', fontWeight: '600', marginTop: 3 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalOverlayFull: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 15 },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 25, paddingBottom: 40 },
  modalContentFull: { backgroundColor: '#fff', borderRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeaderDrag: { width: 40, height: 5, backgroundColor: '#cbd5e1', borderRadius: 3, alignSelf: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', marginBottom: 2 },
  modalSub: { fontSize: 12, color: '#64748b', marginBottom: 12 },
  
  datePickerCardBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    padding: 12,
    borderRadius: 14,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  
  jadwalPopupCard: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  jadwalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  jadwalWaktuText: { fontSize: 11, fontWeight: 'bold', color: '#64748b' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusText: { fontSize: 9, fontWeight: 'bold' },
  jadwalAcaraModal: { fontSize: 13, fontWeight: 'bold', color: '#0f172a', marginBottom: 2 },
  jadwalPenyiarModal: { fontSize: 12, color: '#022c22', fontWeight: '500' },

  closeModalBtn: { padding: 14, marginTop: 15, alignItems: 'center', borderRadius: 12, backgroundColor: '#f1f5f9' },
  closeModalText: { fontSize: 14, fontWeight: 'bold', color: '#64748b' },
  labelModal: { fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6, marginTop: 12 },
  inputForm: { backgroundColor: '#f1f5f9', padding: 14, borderRadius: 12, fontSize: 14, color: '#0f172a', borderWidth: 1, borderColor: '#e2e8f0' },
  programItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  submitLaporanBtn: { backgroundColor: '#022c22', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 22 },
  submitLaporanText: { color: '#d4af37', fontWeight: 'bold', fontSize: 14, letterSpacing: 0.5 }
});