// ==========================================
// 1. INISIALISASI & KONFIGURASI UTAMA
// ==========================================
const express = require('express');
const mysql = require('mysql2');
const session = require('express-session'); 
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const crypto = require('crypto');
const webpush = require('web-push');

const app = express();
const port = process.env.PORT || 3000;
const AUTH_SECRET = process.env.SESSION_SECRET || 'change-session-secret-in-env';
const VAPID_PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY || '').trim();
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:admin@jbradio.jogjabelajar.org').trim();
let vapidReady = false;
let vapidInitError = '';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    try {
        webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
        vapidReady = true;
    } catch (e) {
        vapidInitError = e.message;
        console.error('VAPID init error:', e.message);
    }
}

// ==========================================
// HELPER TOKEN AUTENTIKASI (JWT-style HMAC-SHA256)
// ==========================================
function signAuthToken(payload) {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7; // Berlaku 7 hari
    const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
    const sig = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
    return `${header}.${body}.${sig}`;
}

function verifyAuthToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    try {
        const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        if (data.exp && Math.floor(Date.now() / 1000) > data.exp) return null;
        return data;
    } catch {
        return null;
    }
}

function extractToken(req) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) return authHeader.slice(7).trim();
    return null;
}

// Helper Cookie Signed Token untuk Web Admin EJS (100% stabil di Vercel Serverless)
function parseCookies(req) {
    const out = {};
    const raw = req.headers.cookie || '';
    raw.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx > -1) {
            const k = part.slice(0, idx).trim();
            const v = part.slice(idx + 1).trim();
            out[k] = decodeURIComponent(v);
        }
    });
    return out;
}

function getWebUser(req) {
    if (req.session && req.session.user) return req.session.user;
    const cookies = parseCookies(req);
    if (cookies.jbradio_web_token) {
        return verifyAuthToken(cookies.jbradio_web_token);
    }
    return null;
}

function setWebAuthCookie(res, user) {
    const token = signAuthToken({
        id: user.id,
        nama: user.nama,
        role: user.role || 'user',
        universitas: user.universitas || '',
    });
    const secureFlag = process.env.VERCEL ? '; Secure' : '';
    res.setHeader(
        'Set-Cookie',
        `jbradio_web_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}${secureFlag}`
    );
}

function clearWebAuthCookie(res) {
    const secureFlag = process.env.VERCEL ? '; Secure' : '';
    res.setHeader(
        'Set-Cookie',
        `jbradio_web_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`
    );
}

function requireWebAdmin(req, res, next) {
    const user = getWebUser(req);
    if (!user || user.role !== 'admin') return res.redirect('/login');
    req.webUser = user;
    next();
}

function requireWebUser(req, res, next) {
    const user = getWebUser(req);
    if (!user) return res.redirect('/login');
    req.webUser = user;
    next();
}

function requireAuth(req, res, next) {
    const user = verifyAuthToken(extractToken(req));
    if (!user) {
        return res.status(401).json({ status: 'gagal', pesan: 'Akses ditolak. Silakan login terlebih dahulu.' });
    }
    req.authUser = user;
    next();
}

function requireAdmin(req, res, next) {
    const user = verifyAuthToken(extractToken(req));
    if (!user) {
        return res.status(401).json({ status: 'gagal', pesan: 'Akses ditolak. Silakan login sebagai Admin.' });
    }
    if (user.role !== 'admin') {
        return res.status(403).json({ status: 'gagal', pesan: 'Khusus Administrator!' });
    }
    req.authUser = user;
    next();
}

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
        if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('index.html') ||
            filePath.endsWith('app.js') ||
            filePath.endsWith('style.css') ||
            filePath.endsWith('mini-studio.js')
        ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
        }
    }
}));
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Endpoint ringan untuk health check & keep-alive (Render / UptimeRobot)
app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'jb-radio-api', time: new Date().toISOString() });
});

// Redirect bersih untuk Aplikasi PWA mandiri JB Radio
app.get('/app', (req, res) => {
    res.redirect('/app/');
});

app.use(session({
    secret: process.env.SESSION_SECRET || 'change-session-secret-in-env',
    resave: false,
    saveUninitialized: true
}));

const uploadDir = process.env.VERCEL
    ? path.join(require('os').tmpdir(), 'uploads')
    : path.join(__dirname, 'public', 'uploads');
try {
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }
} catch (e) {
    console.warn('Upload dir warning:', e.message);
}
const storage = multer.diskStorage({
    destination: (req, file, cb) => { cb(null, uploadDir); },
    filename: (req, file, cb) => { cb(null, Date.now() + path.extname(file.originalname)); }
});
const upload = multer({ storage: storage });

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'tekkomdik_radio',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
};

if (process.env.DB_SSL === 'true') {
    dbConfig.ssl = { rejectUnauthorized: false };
}

const db = mysql.createPool(dbConfig);

// Pastikan tabel tambahan cloud (naskah_files, push_subscriptions, push_reminder_logs) selalu siap di Vercel Serverless
let auxTablesPromise = null;
function ensureAuxTables() {
    if (!auxTablesPromise) {
        auxTablesPromise = (async () => {
            const p = db.promise();
            await p.query(`
                CREATE TABLE IF NOT EXISTS naskah_files (
                    filename VARCHAR(255) PRIMARY KEY,
                    mime_type VARCHAR(120) DEFAULT 'application/pdf',
                    file_data LONGTEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);
            await p.query(`
                CREATE TABLE IF NOT EXISTS push_subscriptions (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    pengguna_id INT NOT NULL,
                    endpoint VARCHAR(500) NOT NULL UNIQUE,
                    p256dh TEXT NOT NULL,
                    auth TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);
            await p.query(`
                CREATE TABLE IF NOT EXISTS push_reminder_logs (
                    jadwal_id INT PRIMARY KEY,
                    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);
        })().catch((err) => {
            auxTablesPromise = null;
            throw err;
        });
    }
    return auxTablesPromise;
}

ensureAuxTables().catch((err) => console.warn('Init tabel cloud:', err.message));

// Helper mengirim Web Push Notification ke semua perangkat terdaftar milik penyiar tertentu
async function sendPushToUser(penggunaId, title, body, url = '/app/') {
    if (!vapidReady || !penggunaId) return 0;
    try {
        await ensureAuxTables();
        const [subs] = await db.promise().query(
            'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE pengguna_id = ?',
            [penggunaId]
        );
        if (!subs || subs.length === 0) return 0;
        const payload = JSON.stringify({ title, body, url });
        let okCount = 0;
        await Promise.allSettled(
            subs.map(async (s) => {
                const subscription = {
                    endpoint: s.endpoint,
                    keys: { p256dh: s.p256dh, auth: s.auth },
                };
                try {
                    await webpush.sendNotification(subscription, payload);
                    okCount++;
                } catch (pushErr) {
                    if (pushErr && (pushErr.statusCode === 404 || pushErr.statusCode === 410)) {
                        await db.promise().query('DELETE FROM push_subscriptions WHERE id = ?', [s.id]).catch(() => {});
                    }
                }
            })
        );
        return okCount;
    } catch (err) {
        console.warn('sendPushToUser warning:', err.message);
        return 0;
    }
}

// Endpoint Web Push: Ambil VAPID Public Key
app.get('/api/push/public-key', (req, res) => {
    if (!vapidReady) {
        return res.status(503).json({
            status: 'gagal',
            pesan: vapidInitError ? `VAPID key tidak valid: ${vapidInitError}` : 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY belum diatur di Vercel.',
        });
    }
    res.json({ status: 'sukses', publicKey: VAPID_PUBLIC_KEY });
});

// Endpoint Web Push: Daftarkan perangkat penyiar/admin untuk menerima notifikasi
app.post('/api/push/subscribe', requireAuth, async (req, res) => {
    const sub = req.body && req.body.subscription;
    const silent = Boolean(req.body && req.body.silent);
    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
        return res.status(400).json({ status: 'gagal', pesan: 'Data subscription tidak lengkap.' });
    }
    try {
        await ensureAuxTables();
        const sql = `
            INSERT INTO push_subscriptions (pengguna_id, endpoint, p256dh, auth)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE pengguna_id = VALUES(pengguna_id), p256dh = VALUES(p256dh), auth = VALUES(auth)
        `;
        await db.promise().query(sql, [req.authUser.id, sub.endpoint, sub.keys.p256dh, sub.keys.auth]);
        let pushSent = 0;
        if (!silent) {
            pushSent = await sendPushToUser(
                req.authUser.id,
                'Notifikasi JB Radio Aktif',
                'Kamu akan menerima pengingat otomatis sebelum jam siaran dimulai.'
            );
        }
        res.json({ status: 'sukses', pesan: 'Notifikasi siaran berhasil diaktifkan!', push_sent: pushSent });
    } catch (err) {
        res.status(500).json({ status: 'gagal', pesan: err.message });
    }
});

// Endpoint Cron Gratis (panggil tiap 5-10 menit via cron-job.org): Kirim pengingat 15 menit sebelum siaran
app.get('/api/cron/kirim-pengingat', async (req, res) => {
    if (!vapidReady) {
        return res.json({ status: 'skip', pesan: 'VAPID keys belum diatur di server.' });
    }
    try {
        await ensureAuxTables();
        const sql = `
            SELECT j.id AS jadwal_id, j.pengguna_id, ps.program_siaran, ps.waktu
            FROM jadwal j
            JOIN program_siaran ps ON j.program_siaran_id = ps.id
            LEFT JOIN push_reminder_logs rl ON rl.jadwal_id = j.id
            WHERE j.tanggal_siaran = DATE(DATE_ADD(NOW(), INTERVAL 7 HOUR))
              AND j.status = 'Terjadwal'
              AND rl.jadwal_id IS NULL
        `;
        const [rows] = await db.promise().query(sql);

        const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
        const nowMins = nowWib.getUTCHours() * 60 + nowWib.getUTCMinutes();
        let sentCount = 0;

        for (const r of (rows || [])) {
            if (!r.waktu || !r.waktu.includes('-')) continue;
            const startStr = r.waktu.split('-')[0].trim().replace(/\./g, ':');
            const [sh, sm] = startStr.split(':');
            const startMins = parseInt(sh, 10) * 60 + parseInt(sm || '0', 10);
            const diff = startMins - nowMins;

            // Kirim pengingat jika siaran mulai dalam 20 menit ke depan (hingga 5 menit setelah jam mulai)
            if (diff >= -5 && diff <= 20) {
                const label = diff <= 0 ? 'Sekarang waktunya siaran' : `${diff} menit lagi giliran siaran kamu`;
                const delivered = await sendPushToUser(
                    r.pengguna_id,
                    'Pengingat Siaran JB Radio',
                    `${label}: ${r.program_siaran} (${r.waktu} WIB).`
                );
                if (delivered > 0) {
                    sentCount++;
                    await db.promise().query('INSERT IGNORE INTO push_reminder_logs (jadwal_id) VALUES (?)', [r.jadwal_id]).catch(() => {});
                }
            }
        }

        res.json({ status: 'sukses', checked: (rows || []).length, reminders_sent: sentCount });
    } catch (err) {
        res.status(500).json({ status: 'error', pesan: err.message });
    }
});

// Route khusus melayani file naskah (/uploads/:filename) dari disk lokal ATAU database cloud TiDB
app.get('/uploads/:filename', (req, res) => {
    const filename = path.basename(req.params.filename || '');
    if (!filename) return res.status(400).send('Nama file tidak valid.');

    const localPaths = [
        path.join(__dirname, 'public', 'uploads', filename),
        path.join(uploadDir, filename),
    ];

    for (const p of localPaths) {
        if (fs.existsSync(p)) {
            return res.sendFile(p);
        }
    }

    ensureAuxTables().then(() => {
        db.query('SELECT mime_type, file_data FROM naskah_files WHERE filename = ?', [filename], (err, results) => {
        if (err) return res.status(500).send('Gagal mengambil file naskah dari database.');
        if (!results || results.length === 0) {
            return res.status(404).send(`
                <!DOCTYPE html>
                <html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
                <title>Naskah Tidak Ditemukan</title>
                <style>body{font-family:sans-serif;background:#f4f6f5;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}
                .box{max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:24px;text-align:center}
                h2{color:#022c22;margin:0 0 8px;font-size:18px}p{color:#64748b;font-size:13px;line-height:1.5;margin:0}</style></head>
                <body><div class="box"><h2>File Naskah Belum Tersedia di Cloud</h2>
                <p>File <b>${filename.replace(/[<>&"]/g, '')}</b> diunggah sebelum migrasi ke server cloud. Naskah baru yang diunggah mulai sekarang akan tersimpan permanen dan langsung bisa dibuka di sini.</p>
                </div></body></html>
            `);
        }

        const row = results[0];
        const buffer = Buffer.from(row.file_data, 'base64');
        res.setHeader('Content-Type', row.mime_type || 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        return res.send(buffer);
        });
    }).catch(() => res.status(500).send('Gagal menyiapkan tabel naskah di database.'));
});

// Helper query untuk jadwal On-Air hari ini (WIB)
const ON_AIR_SCHEDULE_QUERY = `
    SELECT 
        ps.id,
        ps.program_siaran AS nama_acara,
        ps.waktu AS jam_tayang,
        ps.jenis_musik,
        COALESCE(NULLIF(TRIM(p.nama), ''), 'Belum Ditentukan') AS penyiar,
        COALESCE(j.status, '') AS status_jadwal
    FROM program_siaran ps
    LEFT JOIN jadwal j 
        ON ps.id = j.program_siaran_id 
        AND j.tanggal_siaran = DATE(DATE_ADD(NOW(), INTERVAL 7 HOUR))
        AND j.status != 'Pending'
        AND j.status != 'Ditolak'
    LEFT JOIN pengguna p ON j.pengguna_id = p.id
    ORDER BY ps.waktu ASC
`;

// Rute untuk Halaman Monitor TV On-Air (Digital Signage - Tipe Klasik)
app.get('/on-air-display', (req, res) => {
    db.query(ON_AIR_SCHEDULE_QUERY, (err, results) => {
        if (err) {
            console.error("Gagal mengambil data on-air display:", err);
            results = [];
        }
        
        res.render('on-air-display', { programList: results });
    });
});

// Helper Mode Kunjungan Monitor TV (tersimpan di database agar sinkron di Vercel)
let kunjunganTableReady = false;
function ensureKunjunganTable(cb) {
    if (kunjunganTableReady) return cb();
    const createSql = `
        CREATE TABLE IF NOT EXISTS studio_kunjungan_mode (
            id INT PRIMARY KEY,
            aktif TINYINT(1) DEFAULT 0,
            nama_instansi VARCHAR(150) DEFAULT '',
            jumlah_tamu INT DEFAULT 5,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `;
    db.query(createSql, (err) => {
        if (!err) kunjunganTableReady = true;
        cb(err);
    });
}

function getKunjunganMode(cb) {
    ensureKunjunganTable((err) => {
        if (err) return cb({ aktif: false, nama_instansi: '', jumlah_tamu: 5 });
        db.query('SELECT aktif, nama_instansi, jumlah_tamu FROM studio_kunjungan_mode WHERE id = 1', (qErr, rows) => {
            if (qErr || !rows || rows.length === 0) {
                return cb({ aktif: false, nama_instansi: '', jumlah_tamu: 5 });
            }
            cb({
                aktif: Boolean(rows[0].aktif),
                nama_instansi: (rows[0].nama_instansi || '').trim(),
                jumlah_tamu: Number(rows[0].jumlah_tamu) || 5
            });
        });
    });
}

// Rute untuk Halaman Monitor TV On-Air Studio Interaktif (Isometric Pixel Art)
app.get('/on-air-studio', (req, res) => {
    db.query(ON_AIR_SCHEDULE_QUERY, (err, results) => {
        if (err) {
            console.error("Gagal mengambil data on-air studio:", err);
            results = [];
        }
        getKunjunganMode((kunjunganMode) => {
            res.render('on-air-studio', { programList: results, kunjunganMode });
        });
    });
});

// API Live State untuk sinkronisasi real-time Monitor TV Studio Interaktif
app.get('/api/studio-live-state', (req, res) => {
    db.query(ON_AIR_SCHEDULE_QUERY, (err, programList) => {
        if (err) {
            console.error("Gagal mengambil live state studio:", err);
            return res.status(500).json({ success: false, programList: [], latestFeedback: null, kunjunganMode: { aktif: false, nama_instansi: '', jumlah_tamu: 5 } });
        }

        const feedbackQuery = 'SELECT id, nama, instansi, rating, saran FROM feedbacks ORDER BY id DESC LIMIT 1';
        db.query(feedbackQuery, (fbErr, fbRows) => {
            const latestFeedback = (!fbErr && fbRows && fbRows.length > 0) ? fbRows[0] : null;
            getKunjunganMode((kunjunganMode) => {
                res.json({
                    success: true,
                    programList: programList || [],
                    latestFeedback,
                    kunjunganMode,
                    serverTime: new Date().toISOString()
                });
            });
        });
    });
});

// API Admin untuk Mengaktifkan / Mematikan Mode Kunjungan di Monitor TV
app.post('/api/admin/kunjungan-mode', requireWebAdmin, (req, res) => {
    const aktif = req.body.aktif ? 1 : 0;
    const namaInstansi = String(req.body.nama_instansi || '').trim().slice(0, 120);
    const jumlahTamu = Math.max(3, Math.min(6, Number(req.body.jumlah_tamu) || 5));

    if (aktif && !namaInstansi) {
        return res.status(400).json({ success: false, message: 'Nama instansi/sekolah wajib diisi saat mengaktifkan Mode Kunjungan.' });
    }

    ensureKunjunganTable((err) => {
        if (err) {
            console.error('Gagal menyiapkan tabel kunjungan mode:', err);
            return res.status(500).json({ success: false, message: 'Gagal menyimpan pengaturan kunjungan.' });
        }
        const upsertSql = `
            INSERT INTO studio_kunjungan_mode (id, aktif, nama_instansi, jumlah_tamu)
            VALUES (1, ?, ?, ?)
            ON DUPLICATE KEY UPDATE aktif = VALUES(aktif), nama_instansi = VALUES(nama_instansi), jumlah_tamu = VALUES(jumlah_tamu)
        `;
        db.query(upsertSql, [aktif, namaInstansi, jumlahTamu], (uErr) => {
            if (uErr) {
                console.error('Gagal update kunjungan mode:', uErr);
                return res.status(500).json({ success: false, message: 'Gagal memperbarui Mode Kunjungan.' });
            }
            res.json({
                success: true,
                kunjunganMode: { aktif: Boolean(aktif), nama_instansi: namaInstansi, jumlah_tamu: jumlahTamu }
            });
        });
    });
});

// =====================================================================
// Menampilkan Halaman Form Ulasan (Frontend EJS)
// =====================================================================
app.get('/ulasan-kunjungan', (req, res) => {
    // Memanggil file views/kunjungan.ejs
    res.render('kunjungan'); 
});

// =====================================================================
// Endpoint khusus untuk menerima & menyimpan ulasan (Backend API)
// =====================================================================
app.post('/api/feedback', (req, res) => {
    const { nama, instansi, rating, saran } = req.body;

    // Validasi input untuk mencegah data kosong masuk ke database
    if (!nama || !instansi || !rating || !saran) {
        return res.status(400).json({ 
            success: false, 
            message: 'Peringatan: Semua kolom wajib diisi!' 
        });
    }

    const query = 'INSERT INTO feedbacks (nama, instansi, rating, saran) VALUES (?, ?, ?, ?)';
    
    db.query(query, [nama, instansi, rating, saran], (err, result) => {
        if (err) {
            console.error('Error menyimpan ulasan:', err);
            return res.status(500).json({ 
                success: false, 
                message: 'Terjadi kesalahan sistem, gagal menyimpan ulasan.' 
            });
        }
        
        res.status(201).json({ 
            success: true, 
            message: 'Terima kasih! Ulasan kunjungan berhasil direkam.' 
        });
    });
});

// ==========================================
// 2. KUMPULAN JALUR AUTENTIKASI WEB (LOGIN & REGISTER)
// ==========================================
app.get('/login', (req, res) => {
    res.render('login', { pesan: null });
});

app.post('/login', (req, res) => {
    const { nama, password } = req.body;
    const sql = 'SELECT * FROM pengguna WHERE nama = ? AND password = ?';
    db.query(sql, [nama, password], (err, results) => {
        if (err) return res.send('Terjadi kesalahan sistem: ' + err.message);

        if (results.length > 0) {
            const userSafe = { ...results[0] };
            delete userSafe.password;
            req.session.user = userSafe;
            setWebAuthCookie(res, userSafe);
            if (userSafe.role === 'admin') {
                res.redirect('/admin');
            } else {
                res.redirect('/profil-saya');
            }
        } else {
            res.render('login', { pesan: 'Nama atau Password salah.' });
        }
    });
});

app.get('/register', (req, res) => {
    res.render('register', { pesan: null });
});

app.post('/register', (req, res) => {
    const { nama, universitas, password, tanggal_mulai, tanggal_selesai } = req.body;
    const role = 'user';
    const sql = `INSERT INTO pengguna (nama, universitas, password, role, tanggal_mulai, tanggal_selesai, target_siaran, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, NOW(), NOW())`;

    db.query(sql, [nama, universitas, password, role, tanggal_mulai, tanggal_selesai], (err, result) => {
        if (err) return res.render('register', { pesan: 'Gagal mendaftar: ' + err.message });
        res.redirect('/login');
    });
});

app.get('/logout', (req, res) => {
    clearWebAuthCookie(res);
    req.session.destroy(() => { res.redirect('/login'); });
});


// ==========================================
// 3. KUMPULAN JALUR ADMIN & MANAJEMEN DATA WEB
// ==========================================
app.get('/', requireWebAdmin, (req, res) => {
    db.query("SELECT id, TRIM(nama) AS nama, TRIM(REPLACE(REPLACE(IFNULL(universitas, ''), '\r', ''), '\n', '')) AS universitas, role, tanggal_mulai, tanggal_selesai FROM pengguna ORDER BY role ASC, nama ASC", (err, results) => {
        if (err) return res.send('Error: ' + err.message);
        res.render('index', { penyiar: results, adminUser: req.webUser });
    });
});

app.get('/admin', requireWebAdmin, (req, res) => {
    db.query("SELECT COUNT(*) AS total FROM pengguna WHERE role = 'user'", (err1, result1) => {
        const totalPenyiar = err1 ? 0 : result1[0].total;
        db.query("SELECT COUNT(DISTINCT TRIM(REPLACE(REPLACE(universitas, '\r', ''), '\n', ''))) AS total_kampus FROM pengguna WHERE role = 'user' AND universitas IS NOT NULL AND TRIM(universitas) != '' AND TRIM(universitas) != '-'", (err2, result2) => {
            const totalKampus = err2 ? 0 : result2[0].total_kampus;
            db.query("SELECT COUNT(*) AS onair FROM riwayat_siaran WHERE status_kehadiran = 'On Air'", (errOn, resOn) => {
                const totalOnAir = errOn ? 0 : resOn[0].onair;
                db.query("SELECT id, TRIM(nama) AS nama, TRIM(REPLACE(REPLACE(IFNULL(universitas, ''), '\r', ''), '\n', '')) AS universitas, role FROM pengguna WHERE role = 'user' ORDER BY id DESC LIMIT 6", (err3, result3) => {
                    getKunjunganMode((kunjunganMode) => {
                        res.render('dashboard', {
                            total: totalPenyiar,
                            kampus: totalKampus,
                            onAirCount: totalOnAir,
                            penyiarTerbaru: err3 ? [] : result3,
                            kunjunganMode,
                            adminUser: req.webUser,
                        });
                    });
                });
            });
        });
    });
});

app.get('/tambah', requireWebAdmin, (req, res) => {
    res.render('tambah', { adminUser: req.webUser });
});

app.post('/tambah', requireWebAdmin, (req, res) => {
    const { nama, universitas, password, role, tanggal_mulai, tanggal_selesai } = req.body;
    const sql = `INSERT INTO pengguna (nama, universitas, password, role, tanggal_mulai, tanggal_selesai, target_siaran, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, NOW(), NOW())`;
    
    db.query(sql, [nama, universitas, password, role, tanggal_mulai, tanggal_selesai], (err, result) => {
        if (err) return res.send('Gagal menyimpan data: ' + err.message);
        res.redirect('/');
    });
});

app.get('/admin/laporan', requireWebAdmin, (req, res) => {
    
    const sql = `
        SELECT riwayat_siaran.*, 
               TRIM(pengguna.nama) AS nama_penyiar, 
               COALESCE(ps.program_siaran, 'Belum Pilih Program') AS nama_program, 
               COALESCE(ps.waktu, '-') AS waktu 
        FROM riwayat_siaran 
        JOIN pengguna ON riwayat_siaran.pengguna_id = pengguna.id 
        LEFT JOIN jadwal j ON riwayat_siaran.jadwal_id = j.id
        LEFT JOIN program_siaran ps ON j.program_siaran_id = ps.id 
        ORDER BY riwayat_siaran.updated_at DESC
    `;

    db.query(sql, (err, results) => {
        if (err) console.log("Error Query Admin Laporan:", err);
        res.render('admin-laporan', { laporanList: err ? [] : results, adminUser: req.webUser });
    });
});


// ==========================================
// 4. KUMPULAN JALUR USER / PENYIAR WEB
// ==========================================
app.get('/profil-saya', (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    const userId = req.session.user.id;

    db.query('SELECT * FROM pengguna WHERE id = ?', [userId], (errUser, userResults) => {
        if (errUser || userResults.length === 0) return res.redirect('/login');

        db.query('SELECT * FROM program_siaran', (errProg, programList) => {
            const sqlRiwayat = `SELECT riwayat_siaran.*, program_siaran.program_siaran AS nama_program, program_siaran.waktu, program_siaran.jenis_musik FROM riwayat_siaran JOIN program_siaran ON riwayat_siaran.jadwal_id = program_siaran.id WHERE riwayat_siaran.pengguna_id = ?`;

            db.query(sqlRiwayat, [userId], (errRiwayat, riwayatList) => {
                let sedangOnAir = (riwayatList || []).find(r => r.status_kehadiran === 'On Air');

                const sqlGlobal = `SELECT DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') as tanggal, p.nama AS nama_penyiar, ps.id AS program_id FROM jadwal j JOIN pengguna p ON j.pengguna_id = p.id JOIN program_siaran ps ON j.program_siaran_id = ps.id WHERE j.status = 'Terjadwal'`;
                
                db.query(sqlGlobal, (errGlobal, jadwalGlobal) => {
                    res.render('profil-user', { 
                        user: userResults[0], 
                        programList: programList || [],
                        riwayatList: riwayatList || [],
                        sedangOnAir: sedangOnAir,
                        jadwalGlobal: jadwalGlobal || [] 
                    });
                });
            });
        });
    });
});

app.post('/tambah-jadwal', (req, res) => {
    if (!req.session.user) return res.redirect('/login');

    const userId = req.session.user.id;
    const { tanggal_siaran, program_siaran_id, catatan_penyiar } = req.body;
    const status_kehadiran = 'Pending'; 

    const checkSql = `SELECT * FROM jadwal WHERE tanggal_siaran = ? AND program_siaran_id = ? AND status = 'Terjadwal'`;
    db.query(checkSql, [tanggal_siaran, program_siaran_id], (errCheck, resultsCheck) => {
        if (errCheck) return res.send('Error sistem saat ngecek jadwal: ' + errCheck.message);

        if (resultsCheck.length > 0) {
            return res.send(`
                <script>
                    alert('🚨 WADUH BENTROK! Slot jadwal di tanggal dan jam tersebut sudah diambil penyiar lain.');
                    window.location.href = '/profil-saya';
                </script>
            `);
        }

        const sqlJadwal = `INSERT INTO jadwal (pengguna_id, program_siaran_id, tanggal_siaran, status, created_at, updated_at) VALUES (?, ?, ?, 'Pending', NOW(), NOW())`;
        db.query(sqlJadwal, [userId, program_siaran_id, tanggal_siaran], (errJadwal, resultJadwal) => {
            if (errJadwal) return res.send('Gagal membuat jadwal master: ' + errJadwal.message);

            const jadwalBaruId = resultJadwal.insertId;
            const catatanFinal = `Tgl: ${tanggal_siaran} | ${catatan_penyiar}`;
            const sqlRiwayat = `INSERT INTO riwayat_siaran (jadwal_id, pengguna_id, catatan_penyiar, status_kehadiran, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())`;

            db.query(sqlRiwayat, [jadwalBaruId, userId, catatanFinal, status_kehadiran], (errRiwayat) => {
                if (errRiwayat) return res.send('Gagal mencatat riwayat: ' + errRiwayat.message);
                res.redirect('/profil-saya');
            });
        });
    });
});

app.post('/update-status/:id', (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    const riwayatId = req.params.id;
    const { status_kehadiran } = req.body;
    const userId = req.session.user.id;

    if (status_kehadiran === 'Selesai') return res.redirect(`/laporan-selesai/${riwayatId}`);

    if (status_kehadiran === 'On Air') {
        db.query('UPDATE riwayat_siaran SET status_kehadiran = "Selesai" WHERE pengguna_id = ? AND status_kehadiran = "On Air"', [userId], () => {
            eksekusiUpdate(riwayatId, status_kehadiran, userId, res);
        });
    } else {
        eksekusiUpdate(riwayatId, status_kehadiran, userId, res);
    }
});

function eksekusiUpdate(riwayatId, status_kehadiran, userId, res) {
    db.query(`UPDATE riwayat_siaran SET status_kehadiran = ?, updated_at = NOW() WHERE id = ? AND pengguna_id = ?`, [status_kehadiran, riwayatId, userId], (err) => {
        if (err) return res.send('Gagal memperbarui status: ' + err.message);
        res.redirect('/profil-saya');
    });
}

app.get('/laporan-selesai/:id', (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    db.query('SELECT * FROM riwayat_siaran WHERE id = ?', [req.params.id], (err, results) => {
        if (err || results.length === 0) return res.redirect('/profil-saya');
        res.render('laporan-selesai', { riwayat: results[0] });
    });
});

app.post('/submit-laporan/:id', upload.fields([{ name: 'file_laporan', maxCount: 1 }]), (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    
    const fileLaporan = req.files['file_laporan'] ? req.files['file_laporan'][0].filename : null;

    db.query(`UPDATE riwayat_siaran SET status_kehadiran = 'Selesai', file_laporan = ?, updated_at = NOW() WHERE id = ?`, [fileLaporan, req.params.id], (err) => {
        if (err) return res.send('Gagal menyimpan laporan: ' + err.message);
        res.redirect('/profil-saya');
    });
});


// ==========================================
// 5. KUMPULAN JALUR PROGRAM SIARAN (WEB)
// ==========================================
app.get('/program', requireWebAdmin, (req, res) => {
    db.query('SELECT * FROM program_siaran ORDER BY waktu ASC', (err, results) => {
        if (err) return res.send('Error: ' + err.message);
        res.render('program', { program: results, adminUser: req.webUser });
    });
});


// ==========================================
// 6. KUMPULAN JALUR REST API (KHUSUS EXPO REACT NATIVE)
// ==========================================

app.post('/api/login', (req, res) => {
    const { nama, password } = req.body;
    const sql = 'SELECT * FROM pengguna WHERE nama = ? AND password = ?';
    
    db.query(sql, [nama, password], (err, results) => {
        if (err) return res.status(500).json({ status: 'error', pesan: err.message });

        if (results.length > 0) {
            const userSafe = { ...results[0] };
            delete userSafe.password; // Jangan pernah kirim password di response API
            const token = signAuthToken({
                id: userSafe.id,
                nama: userSafe.nama,
                role: userSafe.role || 'user',
            });
            res.json({ status: 'sukses', pesan: 'Login berhasil!', token, data: userSafe });
        } else {
            res.status(401).json({ status: 'gagal', pesan: 'Nama atau Password salah' });
        }
    });
});

// API Ganti Password (untuk Penyiar maupun Admin yang sedang login)
app.post('/api/ganti-password', requireAuth, (req, res) => {
    const userId = req.authUser && req.authUser.id;
    const passwordLama = String(req.body.password_lama || '');
    const passwordBaru = String(req.body.password_baru || '');

    if (!userId) {
        return res.status(401).json({ status: 'gagal', pesan: 'Sesi tidak valid. Silakan login ulang.' });
    }
    if (!passwordLama || !passwordBaru) {
        return res.status(400).json({ status: 'gagal', pesan: 'Password lama dan password baru wajib diisi.' });
    }
    if (passwordBaru.length < 4) {
        return res.status(400).json({ status: 'gagal', pesan: 'Password baru minimal 4 karakter.' });
    }

    db.query('SELECT password FROM pengguna WHERE id = ?', [userId], (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', pesan: err.message });
        if (!rows || rows.length === 0) {
            return res.status(404).json({ status: 'gagal', pesan: 'Akun tidak ditemukan.' });
        }
        if (String(rows[0].password) !== passwordLama) {
            return res.status(400).json({ status: 'gagal', pesan: 'Password lama tidak sesuai.' });
        }

        db.query('UPDATE pengguna SET password = ?, updated_at = NOW() WHERE id = ?', [passwordBaru, userId], (uErr) => {
            if (uErr) return res.status(500).json({ status: 'error', pesan: uErr.message });
            res.json({ status: 'sukses', pesan: 'Password berhasil diperbarui!' });
        });
    });
});

app.post('/api/admin/tambah-jadwal', requireAdmin, (req, res) => {
  const { pengguna_id, tanggal_siaran, program_siaran_id } = req.body;
  if (!pengguna_id || !tanggal_siaran || !program_siaran_id) {
    return res.status(400).json({ status: 'gagal', pesan: 'Semua kolom wajib diisi!' });
  }

  const checkSql = `SELECT * FROM jadwal WHERE tanggal_siaran = ? AND program_siaran_id = ? AND status = 'Terjadwal'`;
  db.query(checkSql, [tanggal_siaran, program_siaran_id], (errCheck, resultsCheck) => {
    if (errCheck) return res.status(500).json({ status: 'error', pesan: errCheck.message });

    if (resultsCheck.length > 0) {
      return res.json({ status: 'gagal', pesan: 'Slot jadwal di tanggal dan program tersebut sudah terisi!' });
    }

    const sqlJadwal = `INSERT INTO jadwal (pengguna_id, program_siaran_id, tanggal_siaran, status, created_at, updated_at) VALUES (?, ?, ?, 'Terjadwal', NOW(), NOW())`;
    db.query(sqlJadwal, [pengguna_id, program_siaran_id, tanggal_siaran], (errJadwal, resultJadwal) => {
      if (errJadwal) return res.status(500).json({ status: 'error', pesan: errJadwal.message });

      const jadwalBaruId = resultJadwal.insertId;
      const sqlRiwayat = `INSERT INTO riwayat_siaran (jadwal_id, pengguna_id, catatan_penyiar, status_kehadiran, created_at, updated_at) VALUES (?, ?, 'Ditetapkan oleh Admin', 'Proses', NOW(), NOW())`;

      db.query(sqlRiwayat, [jadwalBaruId, pengguna_id], async (errRiwayat) => {
        if (errRiwayat) return res.status(500).json({ status: 'error', pesan: errRiwayat.message });
        let pushSent = 0;
        try {
          const [rP] = await db.promise().query('SELECT program_siaran, waktu FROM program_siaran WHERE id = ?', [program_siaran_id]);
          const namaAcara = rP && rP[0] ? rP[0].program_siaran : 'Program Siaran';
          const waktuAcara = rP && rP[0] ? rP[0].waktu : '';
          pushSent = await sendPushToUser(
            pengguna_id,
            'Jadwal Siaran Baru Ditetapkan',
            `Anda dijadwalkan siaran ${namaAcara} pada ${tanggal_siaran} pukul ${waktuAcara} WIB.`
          );
        } catch (pushErr) {
          console.warn('Push tambah-jadwal warning:', pushErr.message);
        }
        res.json({
          status: 'sukses',
          pesan: pushSent > 0
            ? 'Jadwal berhasil ditetapkan & notifikasi terkirim ke HP penyiar!'
            : 'Jadwal berhasil ditetapkan oleh admin!',
          push_sent: pushSent,
        });
      });
    });
  });
});

// Helper cek apakah program cocok dengan hari (0=Minggu .. 6=Sabtu)
function isProgramMatchDay(jadwalText, dayOfWeek) {
  const s = String(jadwalText || 'SETIAP HARI').toUpperCase().trim();
  if (s.includes('SETIAP HARI')) return true;
  if (s.includes('SENIN') && s.includes('JUMAT')) return dayOfWeek >= 1 && dayOfWeek <= 5;
  if (s.includes('SABTU') && s.includes('MINGGU')) return dayOfWeek === 0 || dayOfWeek === 6;
  const map = { MINGGU: 0, SENIN: 1, SELASA: 2, RABU: 3, KAMIS: 4, JUMAT: 5, SABTU: 6 };
  for (const [namaHari, idx] of Object.entries(map)) {
    if (s.includes(namaHari) && idx === dayOfWeek) return true;
  }
  return false;
}

// Endpoint Admin: Auto-Penjadwalan Adil (Prioritas penyiar yang belum/paling sedikit siaran)
app.post('/api/admin/auto-jadwal', requireAdmin, async (req, res) => {
  const { tanggal_mulai, jumlah_hari = 1, jam_kerja_saja = true } = req.body || {};
  if (!tanggal_mulai || !/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal_mulai))) {
    return res.status(400).json({ status: 'gagal', pesan: 'Tanggal mulai tidak valid (format YYYY-MM-DD).' });
  }

  const targetDays = Math.min(Math.max(parseInt(jumlah_hari, 10) || 1, 1), 7);
  const officeOnly = jam_kerja_saja !== false && jam_kerja_saja !== 'false';

  try {
    const p = db.promise();
    const [penyiarRows] = await p.query(`
      SELECT 
        u.id,
        TRIM(u.nama) AS nama,
        DATE_FORMAT(u.tanggal_mulai, '%Y-%m-%d') AS tanggal_mulai,
        DATE_FORMAT(u.tanggal_selesai, '%Y-%m-%d') AS tanggal_selesai,
        (
          SELECT COUNT(*) FROM riwayat_siaran rs
          WHERE rs.pengguna_id = u.id
            AND rs.status_kehadiran IN ('Selesai', 'On Air', 'Proses')
        ) AS total_beban
      FROM pengguna u
      WHERE u.role = 'user'
      ORDER BY total_beban ASC, u.id ASC
    `);

    if (!penyiarRows || penyiarRows.length === 0) {
      return res.json({ status: 'gagal', pesan: 'Belum ada data penyiar magang di database.' });
    }

    const [programRows] = await p.query('SELECT id, program_siaran, waktu, jadwal FROM program_siaran ORDER BY waktu ASC');
    if (!programRows || programRows.length === 0) {
      return res.json({ status: 'gagal', pesan: 'Belum ada daftar program siaran.' });
    }

    // Siapkan daftar tanggal target (jika 5 hari, otomatis lewati Sabtu & Minggu)
    const dates = [];
    const [sy, sm, sd] = tanggal_mulai.split('-').map(Number);
    const cursor = new Date(Date.UTC(sy, sm - 1, sd));
    let guard = 0;
    while (dates.length < targetDays && guard < 14) {
      const dow = cursor.getUTCDay();
      if (targetDays === 1 || (dow >= 1 && dow <= 5)) {
        const y = cursor.getUTCFullYear();
        const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
        const d = String(cursor.getUTCDate()).padStart(2, '0');
        dates.push({ dateStr: `${y}-${m}-${d}`, dow });
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard++;
    }

    const pool = penyiarRows.map((u) => ({
      ...u,
      bebanAwal: Number(u.total_beban || 0),
      bebanSekarang: Number(u.total_beban || 0),
    }));

    const createdList = [];
    const notifMap = new Map(); // pengguna_id -> array of { tanggal, program, waktu }

    for (const { dateStr, dow } of dates) {
      const [existingRows] = await p.query(
        `SELECT program_siaran_id, pengguna_id FROM jadwal WHERE tanggal_siaran = ? AND status IN ('Terjadwal', 'Pending')`,
        [dateStr]
      );
      const filledPrograms = new Set((existingRows || []).map((r) => Number(r.program_siaran_id)));
      const usedToday = new Set((existingRows || []).map((r) => Number(r.pengguna_id)));

      const dayPrograms = programRows.filter((pr) => {
        if (filledPrograms.has(Number(pr.id))) return false;
        if (!isProgramMatchDay(pr.jadwal, dow)) return false;
        if (officeOnly && pr.waktu && pr.waktu.includes('-')) {
          const startHour = parseInt(pr.waktu.split('-')[0].trim().replace(/\./g, ':').split(':')[0], 10);
          if (Number.isFinite(startHour) && (startHour < 6 || startHour >= 12)) return false;
        }
        return true;
      });

      for (const prog of dayPrograms) {
        // Prioritaskan penyiar yang masa magangnya masih aktif di tanggal tersebut (fallback ke semua jika tidak ada)
        let eligible = pool.filter((u) => {
          const okMulai = !u.tanggal_mulai || dateStr >= u.tanggal_mulai;
          const okSelesai = !u.tanggal_selesai || dateStr <= u.tanggal_selesai;
          return okMulai && okSelesai;
        });
        if (eligible.length === 0) eligible = pool;

        // Urutkan secara adil:
        // 1) Yang belum dapat giliran hari ini didahulukan
        // 2) Yang total siarannya paling sedikit (0 siaran paling utama!)
        // 3) ID terkecil sebagai tie-breaker yang konsisten
        eligible.sort((a, b) => {
          const aUsed = usedToday.has(Number(a.id)) ? 1 : 0;
          const bUsed = usedToday.has(Number(b.id)) ? 1 : 0;
          if (aUsed !== bUsed) return aUsed - bUsed;
          if (a.bebanSekarang !== b.bebanSekarang) return a.bebanSekarang - b.bebanSekarang;
          return Number(a.id) - Number(b.id);
        });

        const chosen = eligible[0];
        if (!chosen) continue;

        const [insJadwal] = await p.query(
          `INSERT INTO jadwal (pengguna_id, program_siaran_id, tanggal_siaran, status, created_at, updated_at) VALUES (?, ?, ?, 'Terjadwal', NOW(), NOW())`,
          [chosen.id, prog.id, dateStr]
        );
        await p.query(
          `INSERT INTO riwayat_siaran (jadwal_id, pengguna_id, catatan_penyiar, status_kehadiran, created_at, updated_at) VALUES (?, ?, 'Dijadwalkan Otomatis oleh Sistem', 'Proses', NOW(), NOW())`,
          [insJadwal.insertId, chosen.id]
        );

        const bebanSebelum = chosen.bebanSekarang;
        chosen.bebanSekarang += 1;
        usedToday.add(Number(chosen.id));

        createdList.push({
          tanggal: dateStr,
          program: prog.program_siaran,
          waktu: prog.waktu,
          penyiar: chosen.nama,
          beban_sebelum: bebanSebelum,
          beban_sesudah: chosen.bebanSekarang,
        });

        if (!notifMap.has(chosen.id)) notifMap.set(chosen.id, []);
        notifMap.get(chosen.id).push({ tanggal: dateStr, program: prog.program_siaran, waktu: prog.waktu });
      }
    }

    if (createdList.length === 0) {
      return res.json({
        status: 'sukses',
        total_dibuat: 0,
        detail: [],
        pesan: 'Semua slot pada tanggal yang dipilih sudah terisi penuh.',
      });
    }

    // Kirim notifikasi Web Push secara paralel ke penyiar yang baru dijadwalkan
    await Promise.allSettled(
      Array.from(notifMap.entries()).map(([uid, items]) => {
        const first = items[0];
        const body =
          items.length === 1
            ? `Anda dijadwalkan otomatis: ${first.program} pada ${first.tanggal} (${first.waktu} WIB).`
            : `Anda mendapat ${items.length} jadwal siaran baru mulai ${first.tanggal} (${first.program}). Cek aplikasi JB Radio!`;
        return sendPushToUser(uid, 'Jadwal Siaran Otomatis Baru', body);
      })
    );

    res.json({
      status: 'sukses',
      total_dibuat: createdList.length,
      detail: createdList,
      pesan: `Berhasil membuat ${createdList.length} jadwal secara otomatis & adil!`,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', pesan: 'Gagal auto-jadwal: ' + err.message });
  }
});

// Endpoint Admin: Hapus semua jadwal & riwayat siaran lama (bersih untuk siklus baru)
app.post('/api/admin/reset-jadwal', requireAdmin, async (req, res) => {
  try {
    await ensureAuxTables();
    const p = db.promise();
    await p.query('DELETE FROM riwayat_siaran');
    await p.query('DELETE FROM push_reminder_logs');
    await p.query('DELETE FROM jadwal');
    res.json({
      status: 'sukses',
      pesan: 'Semua jadwal & riwayat siaran lama berhasil dibersihkan!',
    });
  } catch (err) {
    res.status(500).json({ status: 'error', pesan: 'Gagal menghapus jadwal: ' + err.message });
  }
});

app.get('/api/admin/penyiar-list', requireAdmin, (req, res) => {
  const query = "SELECT id, nama, universitas FROM pengguna WHERE role = 'user' ORDER BY nama ASC";
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ status: 'gagal', pesan: err.message });
    res.json({ status: 'sukses', data: results });
  });
});

// Endpoint Admin: Daftar penyiar lengkap dengan hitung total siaran selesai yang aman
app.get('/api/admin/penyiar-statistik', requireAdmin, (req, res) => {
    const query = `
        SELECT 
            id, 
            TRIM(nama) AS nama, 
            TRIM(REPLACE(REPLACE(IFNULL(universitas, ''), '\r', ''), '\n', '')) AS universitas, 
            (SELECT COUNT(*) FROM riwayat_siaran rs WHERE rs.pengguna_id = pengguna.id AND rs.status_kehadiran = 'Selesai') AS total_siaran_selesai
        FROM pengguna
        WHERE role = 'user'
        ORDER BY total_siaran_selesai DESC, nama ASC
    `;
    db.query(query, (err, results) => {
        if (err) {
            console.log("❌ ERROR STATISTIK PENYIAR:", err.message);
            return res.status(500).json({ status: 'gagal', pesan: err.message });
        }
        res.json({ status: 'sukses', data: results });
    });
});

// Endpoint Admin: Mengambil riwayat naskah/laporan yang dikirim oleh penyiar tertentu
app.get('/api/admin/penyiar-naskah/:pengguna_id', requireAdmin, (req, res) => {
    const penggunaId = req.params.pengguna_id;
    const query = `
        SELECT 
            rs.id,
            rs.file_laporan,
            rs.status_kehadiran,
            rs.updated_at,
            ps.program_siaran AS nama_acara,
            ps.waktu,
            DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') AS tanggal
        FROM riwayat_siaran rs
        JOIN jadwal j ON rs.jadwal_id = j.id
        JOIN program_siaran ps ON j.program_siaran_id = ps.id
        WHERE rs.pengguna_id = ? AND rs.file_laporan IS NOT NULL AND rs.file_laporan != ''
        ORDER BY rs.updated_at DESC
    `;
    db.query(query, [penggunaId], (err, results) => {
        if (err) return res.status(500).json({ status: 'gagal', pesan: err.message });
        res.json({ status: 'sukses', data: results });
    });
});

app.get('/api/profil/:id', requireAuth, (req, res) => {
    const userId = req.params.id;
    const query = "SELECT id, nama, universitas, waktu_magang FROM pengguna WHERE id = ?";
    db.query(query, [userId], (err, results) => {
        if (err) {
            return res.status(500).json({ status: 'error', pesan: err.message });
        }
        if (results.length > 0) {
            res.json({ status: 'sukses', profil: results[0] });
        } else {
            res.status(404).json({ status: 'gagal', pesan: 'Pengguna tidak ditemukan' });
        }
    });
});

app.get('/api/jadwal', (req, res) => {
    db.query('SELECT * FROM program_siaran', (errProg, programList) => {
        if (errProg) return res.status(500).json({ status: 'error', pesan: errProg.message });

        const sqlGlobal = `
            SELECT 
                DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') as tanggal, 
                p.nama AS nama_penyiar, 
                ps.id AS program_id,
                ps.program_siaran AS nama_acara,
                ps.waktu
            FROM jadwal j
            JOIN pengguna p ON j.pengguna_id = p.id
            JOIN program_siaran ps ON j.program_siaran_id = ps.id
            WHERE j.status = 'Terjadwal'
        `;
        
        db.query(sqlGlobal, (errGlobal, jadwalGlobal) => {
            if (errGlobal) return res.status(500).json({ status: 'error', pesan: errGlobal.message });

            res.json({
                status: 'sukses',
                program: programList,
                jadwal_terisi: jadwalGlobal
            });
        });
    });
});

app.get('/api/jadwal/:pengguna_id', requireAuth, (req, res) => {
    const penggunaId = req.params.pengguna_id;
    
    // Kueri diperbarui agar mengambil status riwayat yang paling relevan tanpa mendobelkan kartu
    const sqlRiwayatUser = `
        SELECT 
            rs.*, 
            p.program_siaran AS nama_acara, 
            p.waktu, 
            p.jenis_musik, 
            pg.nama AS nama_penyiar,
            DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') AS tanggal,
            j.id AS jadwal_id_master
        FROM riwayat_siaran rs
        JOIN jadwal j ON rs.jadwal_id = j.id
        JOIN program_siaran p ON j.program_siaran_id = p.id
        JOIN pengguna pg ON rs.pengguna_id = pg.id
        WHERE rs.pengguna_id = ? 
          AND rs.status_kehadiran != 'Ditolak'
          AND rs.id IN (
              SELECT MAX(rs2.id) 
              FROM riwayat_siaran rs2 
              WHERE rs2.jadwal_id = rs.jadwal_id AND rs2.pengguna_id = rs.pengguna_id
          )
        ORDER BY rs.updated_at DESC
    `;
    
    db.query(sqlRiwayatUser, [penggunaId], (err, results) => {
        if (err) {
            return res.status(500).json({ status: 'error', pesan: err.message });
        }
        res.json({ status: 'sukses', jadwal_terisi: results });
    });
});

app.post('/api/tambah-jadwal-mobile', requireAuth, (req, res) => {
    const { pengguna_id, tanggal_siaran, program_siaran_id, catatan_penyiar } = req.body;
    const status_kehadiran = 'Pending'; 

    const sqlJadwal = `INSERT INTO jadwal (pengguna_id, program_siaran_id, tanggal_siaran, status, created_at, updated_at) VALUES (?, ?, ?, 'Pending', NOW(), NOW())`;
    
    db.query(sqlJadwal, [pengguna_id, program_siaran_id, tanggal_siaran], (errJadwal, resultJadwal) => {
        if (errJadwal) return res.status(500).json({ status: 'error', pesan: errJadwal.message });

        const jadwalBaruId = resultJadwal.insertId;
        const catatanFinal = `[PENGAJUAN TAMBAH JADWAL] Tgl: ${tanggal_siaran} | ${catatan_penyiar}`;
        
        const sqlRiwayat = `INSERT INTO riwayat_siaran (jadwal_id, pengguna_id, catatan_penyiar, status_kehadiran, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())`;

        db.query(sqlRiwayat, [jadwalBaruId, pengguna_id, catatanFinal, status_kehadiran], (errRiwayat) => {
            if (errRiwayat) return res.status(500).json({ status: 'error', pesan: errRiwayat.message });
            res.json({ status: 'sukses', pesan: 'Pengajuan berhasil dikirim dan menunggu persetujuan Admin!' });
        });
    });
});

// Endpoint Penyiar: Mengajukan Ganti Jadwal (Clean, tanpa duplikasi kartu)
app.post('/api/ganti-jadwal-mobile', requireAuth, (req, res) => {
    const { pengguna_id, jadwal_lama_id, catatan_penyiar } = req.body;
    if (!pengguna_id || !jadwal_lama_id || !catatan_penyiar) {
        return res.status(400).json({ status: 'gagal', pesan: 'Semua kolom wajib diisi!' });
    }

    db.query(`UPDATE jadwal SET status = 'Pending', updated_at = NOW() WHERE id = ?`, [jadwal_lama_id], (err1) => {
        if (err1) return res.status(500).json({ status: 'error', pesan: err1.message });

        const catatanFinal = `[PENGAJUAN GANTI JADWAL] Alasan: ${catatan_penyiar}`;
        const sqlRiwayat = `INSERT INTO riwayat_siaran (jadwal_id, pengguna_id, catatan_penyiar, status_kehadiran, created_at, updated_at) VALUES (?, ?, ?, 'Pending', NOW(), NOW())`;

        db.query(sqlRiwayat, [jadwal_lama_id, pengguna_id, catatanFinal], (err2) => {
            if (err2) return res.status(500).json({ status: 'error', pesan: err2.message });
            res.json({ status: 'sukses', pesan: 'Pengajuan ganti jadwal berhasil dikirim dan menunggu persetujuan Admin!' });
        });
    });
});

app.get('/api/admin/pengajuan-list', requireAdmin, (req, res) => {
    const sql = `
        SELECT 
            rs.id AS riwayat_id,
            j.id AS jadwal_id,
            p.nama AS nama_penyiar,
            ps.program_siaran AS nama_acara,
            ps.waktu,
            DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') AS tanggal,
            rs.catatan_penyiar
        FROM riwayat_siaran rs
        JOIN jadwal j ON rs.jadwal_id = j.id
        JOIN pengguna p ON rs.pengguna_id = p.id
        JOIN program_siaran ps ON j.program_siaran_id = ps.id
        WHERE rs.status_kehadiran = 'Pending'
        ORDER BY rs.created_at DESC
    `;
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ status: 'error', pesan: err.message });
        res.json({ status: 'sukses', data: results });
    });
});

app.post('/api/admin/proses-pengajuan', requireAdmin, (req, res) => {
    const { jadwal_id, riwayat_id, aksi } = req.body;

    if (aksi === 'Setuju') {
        // PERIKSA JENIS PENGAJUAN (Apakah ini pengajuan TAMBAH atau GANTI)
        // Kita cek dari riwayat_siaran sebelum mengambil tindakan
        db.query(`SELECT pengguna_id, catatan_penyiar FROM riwayat_siaran WHERE id = ?`, [riwayat_id], (err, results) => {
            if (err) return res.status(500).json({ status: 'error', pesan: err.message });
            
            if (results.length > 0) {
                const catatan = results[0].catatan_penyiar || '';
                const targetUserId = results[0].pengguna_id;
                
                // JIKA INI ADALAH PENGAJUAN "GANTI JADWAL"
                if (catatan.includes('[PENGAJUAN GANTI JADWAL]')) {
                    // 1. Hapus riwayat lamanya
                    db.query(`DELETE FROM riwayat_siaran WHERE id = ?`, [riwayat_id], (err1) => {
                        if (err1) return res.status(500).json({ status: 'error', pesan: err1.message });
                        
                        // 2. Hapus jadwal utamanya agar hilang total dari kalender dan beranda penyiar
                        db.query(`DELETE FROM jadwal WHERE id = ?`, [jadwal_id], async (err2) => {
                            if (err2) return res.status(500).json({ status: 'error', pesan: err2.message });
                            await sendPushToUser(targetUserId, 'Pengajuan Ganti Jadwal Disetujui', 'Admin telah menyetujui permohonan ganti jadwal Anda.');
                            return res.json({ 
                                status: 'sukses', 
                                pesan: 'Pengajuan Ganti Jadwal disetujui. Jadwal lama berhasil dihapus dari sistem!' 
                            });
                        });
                    });
                } 
                // JIKA INI ADALAH PENGAJUAN "TAMBAH JADWAL BARU" (Bukan Ganti)
                else {
                    db.query(`UPDATE jadwal SET status = 'Terjadwal', updated_at = NOW() WHERE id = ?`, [jadwal_id], (err1) => {
                        if (err1) return res.status(500).json({ status: 'error', pesan: err1.message });
                        
                        db.query(`UPDATE riwayat_siaran SET status_kehadiran = 'Proses', updated_at = NOW() WHERE id = ?`, [riwayat_id], async (err2) => {
                            if (err2) return res.status(500).json({ status: 'error', pesan: err2.message });
                            await sendPushToUser(targetUserId, 'Pengajuan Jadwal Disetujui', 'Jadwal siaran baru Anda telah disetujui oleh Admin!');
                            return res.json({ status: 'sukses', pesan: 'Jadwal Baru berhasil disetujui!' });
                        });
                    });
                }
            } else {
                return res.status(404).json({ status: 'gagal', pesan: 'Data pengajuan tidak ditemukan.' });
            }
        });
        
    } else {
        // JIKA ADMIN MENOLAK PENGAJUAN (DITOLAK)
        // Kembalikan status jadwal lama seperti semula (Terjadwal/Proses) agar penyiar tetap wajib siaran
        db.query(`SELECT catatan_penyiar FROM riwayat_siaran WHERE id = ?`, [riwayat_id], (err, results) => {
            if (err) return res.status(500).json({ status: 'error', pesan: err.message });
            
            const catatan = results.length > 0 ? (results[0].catatan_penyiar || '') : '';
            
            if (catatan.includes('[PENGAJUAN GANTI JADWAL]')) {
                // Tolak ganti jadwal -> Kembalikan jadwal lamanya biar dia tetap siaran
                db.query(`UPDATE jadwal SET status = 'Terjadwal', updated_at = NOW() WHERE id = ?`, [jadwal_id], () => {
                    db.query(`UPDATE riwayat_siaran SET status_kehadiran = 'Proses', updated_at = NOW() WHERE id = ?`, [riwayat_id], () => {
                        return res.json({ status: 'sukses', pesan: 'Pengajuan ganti jadwal ditolak. Penyiar harus tetap siaran di jadwal awal.' });
                    });
                });
            } else {
                // Tolak tambah jadwal baru -> Jadwalnya dibatalkan (Ditolak)
                db.query(`UPDATE jadwal SET status = 'Ditolak', updated_at = NOW() WHERE id = ?`, [jadwal_id], () => {
                    db.query(`UPDATE riwayat_siaran SET status_kehadiran = 'Ditolak', updated_at = NOW() WHERE id = ?`, [riwayat_id], () => {
                        return res.json({ status: 'sukses', pesan: 'Pengajuan jadwal baru ditolak.' });
                    });
                });
            }
        });
    }
});

app.post('/api/update-status', requireAuth, (req, res) => {
    const { riwayat_id, status_kehadiran, pengguna_id } = req.body;

    if (status_kehadiran === 'On Air') {
        db.query('UPDATE riwayat_siaran SET status_kehadiran = "Selesai" WHERE pengguna_id = ? AND status_kehadiran = "On Air"', [pengguna_id], () => {
            db.query(
                `UPDATE riwayat_siaran SET status_kehadiran = ?, waktu_mulai_onair = NOW(), updated_at = NOW() WHERE id = ?`, 
                [status_kehadiran, riwayat_id], 
                (err) => {
                    if (err) return res.status(500).json({ status: 'error', pesan: err.message });
                    res.json({ status: 'sukses', pesan: 'Status berhasil diubah menjadi On Air!' });
                }
            );
        });
    } else {
        db.query(`UPDATE riwayat_siaran SET status_kehadiran = ?, updated_at = NOW() WHERE id = ?`, [status_kehadiran, riwayat_id], (err) => {
            if (err) return res.status(500).json({ status: 'error', pesan: err.message });
            res.json({ status: 'sukses', pesan: `Status berhasil diubah menjadi ${status_kehadiran}` });
        });
    }
});

app.post('/api/submit-laporan-naskah-saja', requireAuth, (req, res) => {
    const { riwayat_id, naskah_nama, naskah_data } = req.body;

    if (!riwayat_id || !naskah_data) {
        return res.status(400).json({ status: 'error', pesan: 'ID Riwayat atau file naskah tidak ditemukan.' });
    }

    try {
        let mimeType = 'application/pdf';
        if (naskah_data.startsWith('data:')) {
            const match = naskah_data.match(/^data:([^;]+);base64,/);
            if (match && match[1]) mimeType = match[1];
        }
        const cleanNaskahData = naskah_data.includes(',') ? naskah_data.split(',')[1] : naskah_data;
        const naskahExt = path.extname(naskah_nama || '') || '.pdf';
        const naskahFilename = 'naskah_' + Date.now() + naskahExt;

        // Simpan ke disk lokal jika bukan serverless (tidak mengganggu Vercel)
        if (!process.env.VERCEL) {
            try {
                const naskahFullPath = path.join(uploadDir, naskahFilename);
                fs.writeFileSync(naskahFullPath, Buffer.from(cleanNaskahData, 'base64'));
            } catch (fsErr) {
                console.warn('Skip disk write:', fsErr.message);
            }
        }

        // Simpan permanen ke database cloud (TiDB / MySQL) agar selalu bisa dibuka 24 jam
        ensureAuxTables().then(() => {
            db.query(
                `INSERT INTO naskah_files (filename, mime_type, file_data) VALUES (?, ?, ?)`,
                [naskahFilename, mimeType, cleanNaskahData],
                (fileErr) => {
                    if (fileErr) {
                        console.error('Gagal simpan file ke DB:', fileErr);
                        return res.status(500).json({ status: 'error', pesan: 'Gagal menyimpan file naskah: ' + fileErr.message });
                    }

                    db.query(
                        `UPDATE riwayat_siaran SET status_kehadiran = 'Selesai', file_laporan = ?, updated_at = NOW() WHERE id = ?`,
                        [naskahFilename, riwayat_id],
                        (err) => {
                            if (err) {
                                console.error("Gagal update DB:", err);
                                return res.status(500).json({ status: 'error', pesan: 'Gagal update database: ' + err.message });
                            }
                            res.json({ status: 'sukses', pesan: 'Laporan naskah berhasil disimpan!' });
                        }
                    );
                }
            );
        }).catch((tblErr) => {
            res.status(500).json({ status: 'error', pesan: 'Gagal menyiapkan tabel naskah: ' + tblErr.message });
        });
    } catch (e) {
        console.error("Gagal decode Base64 Naskah:", e);
        res.status(500).json({ status: 'error', pesan: 'Gagal memproses file di server: ' + e.message });
    }
});

app.get('/api/riwayat/:pengguna_id', requireAuth, (req, res) => {
    const penggunaId = req.params.pengguna_id;
    
    const sqlRiwayatSelesai = `
        SELECT 
            rs.*, 
            p.program_siaran AS nama_acara, 
            p.waktu, 
            p.jenis_musik, 
            DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') AS tanggal
        FROM riwayat_siaran rs
        JOIN jadwal j ON rs.jadwal_id = j.id
        JOIN program_siaran p ON j.program_siaran_id = p.id
        WHERE rs.pengguna_id = ? AND rs.status_kehadiran = 'Selesai'
        ORDER BY rs.updated_at DESC
    `;
    
    db.query(sqlRiwayatSelesai, [penggunaId], (err, results) => {
        if (err) {
            return res.status(500).json({ status: 'error', pesan: err.message });
        }
        res.json({ status: 'sukses', riwayat_selesai: results });
    });
});

app.post('/api/register', (req, res) => {
    const { nama, universitas, password, tanggal_mulai, tanggal_selesai } = req.body;
    const role = 'user';
    const sql = `INSERT INTO pengguna (nama, universitas, password, role, tanggal_mulai, tanggal_selesai, target_siaran, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, NOW(), NOW())`;

    db.query(sql, [nama, universitas, password, role, tanggal_mulai, tanggal_selesai], (err, result) => {
        if (err) return res.status(500).json({ status: 'error', pesan: 'Gagal mendaftar: ' + err.message });
        res.json({ status: 'sukses', pesan: 'Registrasi berhasil!' });
    });
});

app.get('/api/jadwal-global', (req, res) => {
    const sql = `
        SELECT 
            DATE_FORMAT(j.tanggal_siaran, '%Y-%m-%d') as tanggal, 
            IFNULL(rs.status_kehadiran, j.status) as status, 
            IFNULL(p.nama, 'JB Radio (Belum Ditugaskan)') as nama_penyiar, 
            ps.program_siaran as nama_acara, 
            ps.waktu, 
            ps.jenis_musik
        FROM jadwal j
        JOIN program_siaran ps ON j.program_siaran_id = ps.id
        LEFT JOIN riwayat_siaran rs ON rs.jadwal_id = j.id
        LEFT JOIN pengguna p ON rs.pengguna_id = p.id
        WHERE j.status != 'Pending' AND j.status != 'Ditolak'
    `;
    
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ status: 'error', pesan: err.message });
        res.json({ status: 'sukses', data: results });
    });
});

app.post('/api/ulasan', (req, res) => {
  const { nama_pendengar, rating, komentar } = req.body;
  if (!nama_pendengar || !rating || !komentar) {
    return res.status(400).json({ status: 'gagal', pesan: 'Semua kolom wajib diisi!' });
  }

  const query = 'INSERT INTO ulasan_pendengar (nama_pendengar, rating, komentar) VALUES (?, ?, ?)';
  db.query(query, [nama_pendengar, rating, komentar], (err, result) => {
    if (err) {
      console.log(err);
      return res.status(500).json({ status: 'gagal', pesan: 'Gagal menyimpan ulasan ke database' });
    }
    res.json({ status: 'sukses', pesan: 'Terima kasih atas ulasan Anda!' });
  });
});

// Endpoint Publik: Melihat daftar ulasan pendengar (tanpa perlu login)
app.get('/api/ulasan-publik', (req, res) => {
  const query = 'SELECT id, nama_pendengar, rating, komentar, created_at FROM ulasan_pendengar ORDER BY created_at DESC LIMIT 50';
  db.query(query, (err, results) => {
    if (err) {
      return res.status(500).json({ status: 'gagal', pesan: 'Gagal mengambil ulasan' });
    }
    res.json({ status: 'sukses', data: results });
  });
});

app.get('/api/admin/ulasan', requireAdmin, (req, res) => {
  const query = 'SELECT * FROM ulasan_pendengar ORDER BY created_at DESC';
  db.query(query, (err, results) => {
    if (err) {
      console.log(err);
      return res.status(500).json({ status: 'gagal', pesan: 'Gagal mengambil data ulasan admin' });
    }
    res.json({ status: 'sukses', data: results });
  });
});

// Endpoint Pendengar: Mengirim Pesan / Request Lagu
app.post('/api/pesan/kirim', (req, res) => {
    const { nama, wilayah, pesan } = req.body;
    if (!nama || !wilayah || !pesan) {
        return res.status(400).json({ status: 'gagal', pesan: 'Semua kolom wajib diisi!' });
    }

    const query = 'INSERT INTO pesan_pendengar (nama, wilayah, pesan, created_at) VALUES (?, ?, ?, NOW())';
    db.query(query, [nama, wilayah, pesan], (err, result) => {
        if (err) {
            return res.status(500).json({ status: 'gagal', pesan: 'Gagal mengirim pesan ke server.' });
        }
        res.json({ status: 'sukses', pesan: 'Pesan berhasil dikirim!' });
    });
});

// Endpoint untuk Mengambil Daftar Live Chat Publik (Khusus Hari Ini WIB)
app.get('/api/pesan/live', (req, res) => {
    const query = `
        SELECT * FROM pesan_pendengar
        WHERE DATE(DATE_ADD(created_at, INTERVAL 7 HOUR)) = DATE(DATE_ADD(NOW(), INTERVAL 7 HOUR))
        ORDER BY id DESC
        LIMIT 50
    `;
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ status: 'gagal', pesan: 'Gagal memuat pesan.' });
        }
        res.json({ status: 'sukses', data: results });
    });
});


// ==========================================
// 7. MENYALAKAN SERVER UTAMA
// ==========================================
if (require.main === module) {
    app.listen(port, () => {
        console.log(`Server Node.js berjalan lancar di http://localhost:${port}`);
    });
}

module.exports = app;