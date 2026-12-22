/**
 * Helper terpusat untuk tanggal lokal (WIB/device) & pencocokan jadwal siaran
 * agar halaman Beranda Publik dan Jadwal Acara selalu 100% sinkron.
 */

const DAY_MAP: Record<string, number> = {
  MINGGU: 0,
  SENIN: 1,
  SELASA: 2,
  RABU: 3,
  KAMIS: 4,
  JUMAT: 5,
  SABTU: 6,
};

/**
 * Mengembalikan tanggal lokal format YYYY-MM-DD (menghindari bug geser hari UTC toISOString).
 */
export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mengecek apakah program terjadwal tayang pada hari ini berdasarkan kolom `jadwal`
 * (contoh: "SETIAP HARI", "SENIN-JUMAT", "SABTU-MINGGU", "SABTU", "MINGGU").
 */
export function isScheduledForDay(jadwalHari?: string, now: Date = new Date()): boolean {
  if (!jadwalHari) return true;

  const normalized = String(jadwalHari).trim().toUpperCase();
  if (!normalized || normalized.includes('SETIAP HARI') || normalized === 'ALL') {
    return true;
  }

  const today = now.getDay(); // 0 = Minggu, 1 = Senin, ..., 6 = Sabtu

  // Cek format rentang hari, misal "SENIN-JUMAT" atau "SABTU-MINGGU"
  if (normalized.includes('-')) {
    const [startRaw, endRaw] = normalized.split('-').map((s) => s.trim());
    const startDay = DAY_MAP[startRaw];
    const endDay = DAY_MAP[endRaw];
    if (startDay !== undefined && endDay !== undefined) {
      if (startDay <= endDay) {
        return today >= startDay && today <= endDay;
      }
      // Jika rentang melewati Minggu (misal SABTU-MINGGU: 6..0)
      return today >= startDay || today <= endDay;
    }
  }

  // Cek nama hari tunggal atau dipisah koma, misal "SABTU" atau "SENIN, RABU"
  const tokens = normalized.split(/[,/]/).map((s) => s.trim());
  const matchedDays = tokens
    .map((t) => DAY_MAP[t])
    .filter((d): d is number => d !== undefined);

  if (matchedDays.length > 0) {
    return matchedDays.includes(today);
  }

  return true;
}

/**
 * Mengurai string waktu seperti "06.00-08.00" atau "06:00 - 08:00" menjadi jam desimal.
 */
export function parseTimeRange(waktuStr?: string): { startHour: number; endHour: number } | null {
  if (!waktuStr || !waktuStr.includes('-')) return null;

  try {
    const parts = waktuStr.split('-');
    if (parts.length < 2) return null;

    const startTimeStr = parts[0].trim().replace(/\./g, ':');
    const endTimeStr = parts[1].trim().replace(/\./g, ':');

    const startParts = startTimeStr.split(':');
    const endParts = endTimeStr.split(':');

    const startHour =
      parseInt(startParts[0], 10) + parseInt(startParts[1] || '0', 10) / 60;
    const endHour =
      parseInt(endParts[0], 10) + parseInt(endParts[1] || '0', 10) / 60;

    if (Number.isNaN(startHour) || Number.isNaN(endHour)) return null;
    return { startHour, endHour };
  } catch {
    return null;
  }
}

/**
 * Mengecek apakah sebuah program sedang mengudara pada waktu & hari saat ini.
 */
export function isCurrentlyOnAir(
  waktuStr?: string,
  jadwalHari?: string,
  now: Date = new Date()
): boolean {
  if (!isScheduledForDay(jadwalHari, now)) return false;

  const range = parseTimeRange(waktuStr);
  if (!range) return false;

  const currentHourDecimal = now.getHours() + now.getMinutes() / 60;
  return currentHourDecimal >= range.startHour && currentHourDecimal < range.endHour;
}

/**
 * Menentukan acara & penyiar yang sedang aktif sekarang secara konsisten.
 */
export function findActiveBroadcast(
  programList: any[] = [],
  jadwalTerisi: any[] = [],
  now: Date = new Date()
): { nama_acara: string; nama_penyiar: string; waktu: string } {
  const todayStr = getLocalDateStr(now);

  // 1. Prioritaskan jadwal hari ini yang memang ada penyiarnya di jam sekarang
  const todaySlots = jadwalTerisi.filter((item: any) => {
    const itemDate = item.tanggal ? String(item.tanggal).split('T')[0] : '';
    return itemDate === todayStr;
  });

  // Jika ada penyiar yang berstatus 'On Air' sekarang, utamakan itu
  const liveSlot = todaySlots.find(
    (item: any) => item.status === 'On Air' || item.status_kehadiran === 'On Air'
  );
  if (liveSlot) {
    return {
      nama_acara: liveSlot.nama_acara || 'JB RADIO - SUARA EDUKASI',
      nama_penyiar: liveSlot.nama_penyiar || 'JB RADIO',
      waktu: liveSlot.waktu || '',
    };
  }

  // Cek jadwal hari ini yang sesuai jam & hari tayang programnya
  const currentSlot = todaySlots.find((item: any) => {
    const masterProg = programList.find(
      (p: any) =>
        p.id === item.program_id ||
        String(p.program_siaran || '').toLowerCase().trim() ===
          String(item.nama_acara || '').toLowerCase().trim()
    );
    return isCurrentlyOnAir(item.waktu, masterProg?.jadwal, now);
  });

  if (currentSlot) {
    return {
      nama_acara: currentSlot.nama_acara || 'JB RADIO - SUARA EDUKASI',
      nama_penyiar: currentSlot.nama_penyiar || 'JB RADIO',
      waktu: currentSlot.waktu || '',
    };
  }

  // 2. Jika belum ada penyiar terjadwal, cocokkan master program berdasarkan HARI & JAM aktual
  const currentMasterProgram = programList.find((prog: any) =>
    isCurrentlyOnAir(prog.waktu, prog.jadwal, now)
  );

  if (currentMasterProgram) {
    return {
      nama_acara: currentMasterProgram.program_siaran,
      nama_penyiar: 'JB RADIO',
      waktu: currentMasterProgram.waktu || '',
    };
  }

  // 3. Jika di luar jam siaran (misal 00.00 - 06.00), tampilkan default stasiun (bukan program pertama)
  return {
    nama_acara: 'JB RADIO - SUARA EDUKASI',
    nama_penyiar: 'JB RADIO',
    waktu: '',
  };
}
