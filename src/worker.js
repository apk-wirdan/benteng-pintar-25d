/* ==========================================================================
   BENTENG PINTAR 2.5D — CLOUDFLARE PAGES WORKER (_worker.js) + D1 SQLITE
   Siap di-upload langsung lewat Browser Cloudflare Pages (Direct Upload ZIP)
   Binding D1 wajib bernama: DB
   ========================================================================== */

const DEFAULT_PIN_ADMIN = '1234';

const DEFAULT_PAYWALL = {
  aktif: true,
  mulaiArenaBerbayar: 2,
  modeBayar: 'paket',
  harga: 5000,
  gopayNomor: '082281661514',
  gopayNama: 'Wiradiansyah',
  merchantNama: 'APLIKASI WIRDAN',
  nmid: 'ID1026645650015',
  waAdmin: '6282281661514',
  catatan: 'Scan QRIS APLIKASI WIRDAN atau transfer ke GoPay 082281661514 a.n. Wiradiansyah, lalu klik Konfirmasi.'
};

let _schemaReady = false;

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function formatWIB(d = new Date()) {
  const wib = new Date(d.getTime() + 7 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(wib.getUTCDate())}/${pad(wib.getUTCMonth() + 1)}/${wib.getUTCFullYear()} ${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}`;
}

function parseLencana(val) {
  const arr = String(val || '').split(',').map((s) => s.trim()).filter(Boolean);
  return arr.length ? arr : ['Penjaga Pemula'];
}

async function ensureSchema(db) {
  if (_schemaReady || !db) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS app_config (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS profil_siswa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL UNIQUE COLLATE NOCASE,
      kelas TEXT DEFAULT '-',
      level INTEGER DEFAULT 1,
      koin INTEGER DEFAULT 0,
      skor_tertinggi INTEGER DEFAULT 0,
      lencana TEXT DEFAULT 'Penjaga Pemula',
      raja TEXT DEFAULT 'guardian',
      arena_terakhir INTEGER DEFAULT 0,
      status_terakhir TEXT DEFAULT 'Baru Bergabung',
      wave_terakhir INTEGER DEFAULT 0,
      skor_terakhir INTEGER DEFAULT 0,
      akses_premium TEXT DEFAULT '',
      terakhir_main TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS riwayat_skor (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      waktu TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT DEFAULT '-',
      arena INTEGER DEFAULT 1,
      skor INTEGER DEFAULT 0,
      koin INTEGER DEFAULT 0,
      wave INTEGER DEFAULT 1,
      benar_mat INTEGER DEFAULT 0,
      benar_fig INTEGER DEFAULT 0,
      benar_log INTEGER DEFAULT 0,
      max_combo INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Kalah'
    )`,
    `CREATE TABLE IF NOT EXISTS riwayat_pembayaran (
      id_bayar TEXT PRIMARY KEY,
      waktu TEXT NOT NULL,
      nama_player TEXT NOT NULL,
      target_arena INTEGER DEFAULT 2,
      mode_bayar TEXT DEFAULT 'Paket Semua Arena',
      nominal INTEGER DEFAULT 5000,
      metode TEXT DEFAULT 'QRIS',
      catatan TEXT DEFAULT '-',
      status TEXT DEFAULT 'Menunggu'
    )`,
    `CREATE TABLE IF NOT EXISTS bank_soal_matematika (
      id TEXT PRIMARY KEY, kategori TEXT NOT NULL, pertanyaan TEXT NOT NULL,
      target_angka INTEGER DEFAULT 0, opsi_a TEXT NOT NULL, opsi_b TEXT NOT NULL,
      opsi_c TEXT NOT NULL, opsi_d TEXT NOT NULL, jawaban TEXT NOT NULL, penjelasan TEXT DEFAULT ''
    )`,
    `CREATE TABLE IF NOT EXISTS bank_soal_figural (
      id TEXT PRIMARY KEY, tipe_soal TEXT NOT NULL, pertanyaan TEXT NOT NULL,
      target_bentuk TEXT NOT NULL, target_rotasi INTEGER DEFAULT 0,
      opsi_a TEXT NOT NULL, opsi_b TEXT NOT NULL, opsi_c TEXT NOT NULL,
      jawaban TEXT NOT NULL, penjelasan TEXT DEFAULT ''
    )`,
    `CREATE TABLE IF NOT EXISTS bank_soal_logika (
      id TEXT PRIMARY KEY, aturan TEXT NOT NULL, gerbang_a TEXT NOT NULL,
      gerbang_b TEXT NOT NULL, gerbang_c TEXT NOT NULL, jawaban TEXT NOT NULL
    )`
  ];
  await db.batch(stmts.map((s) => db.prepare(s)));
  _schemaReady = true;
}

async function getConfig(db, key, fallback) {
  if (!db) return fallback;
  try {
    const row = await db.prepare('SELECT value FROM app_config WHERE key = ?').bind(key).first();
    return row && row.value !== undefined ? row.value : fallback;
  } catch {
    return fallback;
  }
}

async function setConfig(db, key, val) {
  await db.prepare('INSERT OR REPLACE INTO app_config (key, value) VALUES (?, ?)').bind(key, String(val)).run();
}

async function getPaywallConfig(db) {
  try {
    const raw = await getConfig(db, 'paywall_config', '');
    if (!raw) return { ...DEFAULT_PAYWALL };
    const p = JSON.parse(raw);
    return {
      aktif: p.aktif !== undefined ? !!p.aktif : DEFAULT_PAYWALL.aktif,
      mulaiArenaBerbayar: Math.min(12, Math.max(2, Number(p.mulaiArenaBerbayar) || DEFAULT_PAYWALL.mulaiArenaBerbayar)),
      modeBayar: p.modeBayar === 'per_arena' ? 'per_arena' : 'paket',
      harga: Math.max(0, Number(p.harga !== undefined ? p.harga : DEFAULT_PAYWALL.harga) || 0),
      gopayNomor: String(p.gopayNomor || DEFAULT_PAYWALL.gopayNomor).trim(),
      gopayNama: String(p.gopayNama || DEFAULT_PAYWALL.gopayNama).trim(),
      merchantNama: String(p.merchantNama || DEFAULT_PAYWALL.merchantNama).trim(),
      nmid: String(p.nmid || DEFAULT_PAYWALL.nmid).trim(),
      waAdmin: String(p.waAdmin || DEFAULT_PAYWALL.waAdmin).replace(/[^0-9]/g, '') || DEFAULT_PAYWALL.waAdmin,
      catatan: String(p.catatan || DEFAULT_PAYWALL.catatan).trim()
    };
  } catch {
    return { ...DEFAULT_PAYWALL };
  }
}

async function getDriveAssetIds(db) {
  try {
    const raw = await getConfig(db, 'drive_asset_ids', '{}');
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

async function validasiPin(db, pinInput) {
  const pin = await getConfig(db, 'pin_admin', DEFAULT_PIN_ADMIN);
  if (!pin) return true;
  return String(pinInput || '').trim() === String(pin).trim();
}

function mapProfilRow(r) {
  return {
    nama: r.nama,
    kelas: r.kelas || '-',
    level: Math.max(1, Number(r.level) || 1),
    koin: Number(r.koin) || 0,
    skorTerbaik: Number(r.skor_tertinggi) || 0,
    lencana: parseLencana(r.lencana),
    raja: r.raja || 'guardian',
    lastArena: Number(r.arena_terakhir) || 0,
    lastStatus: r.status_terakhir || '',
    lastWave: Number(r.wave_terakhir) || 0,
    lastSkor: Number(r.skor_terakhir) || 0,
    aksesPremium: r.akses_premium || '',
    updatedMs: r.terakhir_main ? Date.parse(r.terakhir_main) || 0 : 0
  };
}

async function ambilDaftarPemainInternal(db) {
  const res = await db.prepare('SELECT * FROM profil_siswa ORDER BY skor_tertinggi DESC, level DESC LIMIT 200').all();
  return (res.results || []).map((r) => ({
    nama: r.nama,
    level: Math.max(1, Number(r.level) || 1),
    koin: Number(r.koin) || 0,
    skorTerbaik: Number(r.skor_tertinggi) || 0,
    raja: r.raja || 'guardian',
    lastArena: Number(r.arena_terakhir) || 0,
    lastStatus: r.status_terakhir || 'Baru Bergabung',
    lastWave: Number(r.wave_terakhir) || 0,
    lastSkor: Number(r.skor_terakhir) || 0,
    updatedMs: r.terakhir_main ? Date.parse(r.terakhir_main) || 0 : 0
  }));
}

async function ambilLeaderboard(db) {
  const res = await db.prepare('SELECT nama, kelas, skor_tertinggi FROM profil_siswa ORDER BY skor_tertinggi DESC LIMIT 25').all();
  return (res.results || []).map((r) => ({ nama: r.nama, kelas: r.kelas || '-', skor: Number(r.skor_tertinggi) || 0 }));
}

async function ambilDataDashboardAdmin(db) {
  const antreanRes = await db.prepare('SELECT * FROM riwayat_pembayaran ORDER BY rowid DESC LIMIT 80').all();
  const pemainRes = await db.prepare('SELECT nama, level, skor_tertinggi, akses_premium FROM profil_siswa ORDER BY nama COLLATE NOCASE ASC LIMIT 300').all();
  return {
    config: await getPaywallConfig(db),
    antrean: (antreanRes.results || []).map((r) => ({
      idBayar: r.id_bayar,
      waktu: r.waktu,
      nama: r.nama_player,
      targetArena: Number(r.target_arena) || 2,
      modeBayar: r.mode_bayar || 'Paket Semua Arena',
      nominal: Number(r.nominal) || 0,
      metode: r.metode || 'QRIS',
      catatan: r.catatan || '-',
      status: r.status || 'Menunggu'
    })),
    pemain: (pemainRes.results || []).map((p) => ({
      nama: p.nama,
      level: Number(p.level) || 1,
      skorTerbaik: Number(p.skor_tertinggi) || 0,
      aksesPremium: p.akses_premium || ''
    }))
  };
}

function buatFallbackSoal() {
  const mat = [];
  for (let i = 1; i <= 30; i++) {
    const a = 3 + (i % 9), b = 2 + ((i * 3) % 8), h = a * b;
    const ops = [`${a} × ${b}`, `${a + 1} × ${b}`, `${a} × ${b + 1}`, `${Math.max(1, a - 1)} × ${b}`];
    mat.push({ id: `FM${i}`, kategori: 'Perkalian', pertanyaan: `${a} × ${b}`, targetAngka: h, opsiA: ops[0], opsiB: ops[1], opsiC: ops[2], opsiD: ops[3], jawaban: 'A', penjelasan: `${a} × ${b} = ${h}` });
  }
  const fig = [
    { id: 'FF1', tipeSoal: 'Cocokkan Bentuk', pertanyaan: 'Pilih Segitiga Merah yang pas!', targetBentuk: 'Segitiga Merah', targetRotasi: 0, opsiA: 'Segitiga Merah:0', opsiB: 'Lingkaran Merah:0', opsiC: 'Persegi Merah:0', jawaban: 'A', penjelasan: 'Segitiga Merah cocok!' },
    { id: 'FF2', tipeSoal: 'Cocokkan Bentuk', pertanyaan: 'Pilih Bintang Emas yang pas!', targetBentuk: 'Bintang Emas', targetRotasi: 0, opsiA: 'Persegi Emas:0', opsiB: 'Bintang Emas:0', opsiC: 'Lingkaran Emas:0', jawaban: 'B', penjelasan: 'Bintang Emas cocok!' }
  ];
  const log = [
    { id: 'FL1', aturan: 'Bos selalu masuk lewat gerbang Segitiga Hijau!', gerbangA: 'Segitiga Hijau', gerbangB: 'Lingkaran Biru', gerbangC: 'Persegi Merah', jawaban: 'A' },
    { id: 'FL2', aturan: 'Bos selalu menghindari Persegi dan memilih Bintang Emas!', gerbangA: 'Persegi Merah', gerbangB: 'Bintang Emas', gerbangC: 'Lingkaran Biru', jawaban: 'B' }
  ];
  return { mat, fig, log };
}

async function handleRpc(method, args, env) {
  const db = env.DB;
  if (!db) {
    return { sukses: false, pesan: 'Database D1 (binding: DB) belum dihubungkan di Settings -> Bindings Cloudflare Pages!' };
  }
  await ensureSchema(db);

  switch (method) {
    case 'loginAtauDaftar': {
      const nama = String(args[0] || '').trim();
      const heroRaja = ['pyro', 'guardian', 'frost', 'tinkerer'].includes(args[1]) ? args[1] : 'guardian';
      if (!nama) return { sukses: false, pesan: 'Nama Komandan Benteng wajib diisi!' };
      const nowIso = new Date().toISOString();

      let row = await db.prepare('SELECT * FROM profil_siswa WHERE nama = ? COLLATE NOCASE').bind(nama).first();
      if (!row) {
        await db.prepare(
          `INSERT INTO profil_siswa (nama, kelas, level, koin, skor_tertinggi, lencana, raja, arena_terakhir, status_terakhir, wave_terakhir, skor_terakhir, akses_premium, terakhir_main)
           VALUES (?, '-', 1, 0, 0, 'Penjaga Pemula', ?, 0, 'Baru Bergabung', 0, 0, '', ?)`
        ).bind(nama, heroRaja, nowIso).run();
        row = await db.prepare('SELECT * FROM profil_siswa WHERE nama = ? COLLATE NOCASE').bind(nama).first();
      } else {
        await db.prepare('UPDATE profil_siswa SET raja = ?, terakhir_main = ? WHERE id = ?').bind(heroRaja, nowIso, row.id).run();
        row.raja = heroRaja;
      }

      const mRes = await db.prepare('SELECT * FROM bank_soal_matematika').all();
      const fRes = await db.prepare('SELECT * FROM bank_soal_figural').all();
      const lRes = await db.prepare('SELECT * FROM bank_soal_logika').all();
      const fb = buatFallbackSoal();

      const soalMat = (mRes.results && mRes.results.length)
        ? mRes.results.map((r) => ({ id: r.id, kategori: r.kategori, pertanyaan: r.pertanyaan, targetAngka: Number(r.target_angka) || 0, opsiA: r.opsi_a, opsiB: r.opsi_b, opsiC: r.opsi_c, opsiD: r.opsi_d, jawaban: r.jawaban, penjelasan: r.penjelasan }))
        : fb.mat;
      const soalFig = (fRes.results && fRes.results.length)
        ? fRes.results.map((r) => ({ id: r.id, tipeSoal: r.tipe_soal, pertanyaan: r.pertanyaan, targetBentuk: r.target_bentuk, targetRotasi: Number(r.target_rotasi) || 0, opsiA: r.opsi_a, opsiB: r.opsi_b, opsiC: r.opsi_c, jawaban: r.jawaban, penjelasan: r.penjelasan }))
        : fb.fig;
      const soalLog = (lRes.results && lRes.results.length)
        ? lRes.results.map((r) => ({ id: r.id, aturan: r.aturan, gerbangA: r.gerbang_a, gerbangB: r.gerbang_b, gerbangC: r.gerbang_c, jawaban: r.jawaban }))
        : fb.log;

      return {
        sukses: true,
        profil: mapProfilRow(row),
        daftarPemain: await ambilDaftarPemainInternal(db),
        soalMatematika: soalMat,
        soalFigural: soalFig,
        soalLogika: soalLog,
        ringkasanBank: {
          totalDatabase: soalMat.length + soalFig.length + soalLog.length,
          totalMat: soalMat.length,
          totalFig: soalFig.length,
          totalLog: soalLog.length
        },
        leaderboard: await ambilLeaderboard(db),
        paywallConfig: await getPaywallConfig(db)
      };
    }

    case 'simpanHasilGame': {
      const pl = args[0] || {};
      const nama = String(pl.nama || '').trim();
      if (!nama) return { sukses: false };
      const arenaLvl = Math.max(1, Number(pl.arenaLevel) || 1);
      const skor = Math.max(0, Number(pl.skor) || 0);
      const koinAdd = Math.max(0, Number(pl.koinDidapat) || 0);
      const wave = Math.max(1, Number(pl.waveTercapai) || 1);
      const menang = String(pl.status || '') === 'Menang';
      const raja = ['pyro', 'guardian', 'frost', 'tinkerer'].includes(pl.raja) ? pl.raja : 'guardian';
      const nowIso = new Date().toISOString();

      await db.prepare(
        `INSERT INTO riwayat_skor (waktu, nama, kelas, arena, skor, koin, wave, benar_mat, benar_fig, benar_log, max_combo, status)
         VALUES (?, ?, '-', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(formatWIB(), nama, arenaLvl, skor, koinAdd, wave, Number(pl.benarMat) || 0, Number(pl.benarFig) || 0, Number(pl.benarLog) || 0, Number(pl.maxCombo) || 0, menang ? 'Menang' : 'Kalah').run();

      let row = await db.prepare('SELECT * FROM profil_siswa WHERE nama = ? COLLATE NOCASE').bind(nama).first();
      const lencanaBaru = [];
      if (row) {
        const lvlBaru = menang ? Math.max(Number(row.level) || 1, Math.min(12, arenaLvl + 1)) : (Number(row.level) || 1);
        const koinBaru = (Number(row.koin) || 0) + koinAdd;
        const skorBaru = Math.max(Number(row.skor_tertinggi) || 0, skor);
        const lenc = parseLencana(row.lencana);
        const cekLencana = (nm) => { if (!lenc.includes(nm)) { lenc.push(nm); lencanaBaru.push(nm); } };
        if (menang && arenaLvl >= 1) cekLencana('Penakluk Arena ' + arenaLvl);
        if (menang && arenaLvl >= 12) cekLencana('Legenda Naga Kristal');
        if ((Number(pl.maxCombo) || 0) >= 5) cekLencana('Kombo Kilat');

        await db.prepare(
          `UPDATE profil_siswa SET level = ?, koin = ?, skor_tertinggi = ?, lencana = ?, raja = ?,
           arena_terakhir = ?, status_terakhir = ?, wave_terakhir = ?, skor_terakhir = ?, terakhir_main = ? WHERE id = ?`
        ).bind(lvlBaru, koinBaru, skorBaru, lenc.join(', '), raja, arenaLvl, menang ? 'Menang' : 'Kalah', wave, skor, nowIso, row.id).run();
        row = await db.prepare('SELECT * FROM profil_siswa WHERE id = ?').bind(row.id).first();
      }

      return {
        sukses: true,
        profil: row ? mapProfilRow(row) : null,
        leaderboard: await ambilLeaderboard(db),
        daftarPemain: await ambilDaftarPemainInternal(db),
        lencanaBaru
      };
    }

    case 'ambilDaftarPemain': {
      return { sukses: true, daftar: await ambilDaftarPemainInternal(db) };
    }

    case 'resetDataPemain': {
      const [namaTarget, pinInput] = args;
      if (!(await validasiPin(db, pinInput))) return { sukses: false, pesan: 'PIN Guru/Admin salah!' };
      await db.prepare(
        `UPDATE profil_siswa SET level = 1, koin = 0, skor_tertinggi = 0, lencana = 'Penjaga Pemula',
         arena_terakhir = 0, status_terakhir = 'Direset', wave_terakhir = 0, skor_terakhir = 0 WHERE nama = ? COLLATE NOCASE`
      ).bind(String(namaTarget || '').trim()).run();
      return { sukses: true, pesan: 'Progres pemain berhasil direset!', daftar: await ambilDaftarPemainInternal(db) };
    }

    case 'hapusDataPemain': {
      const [namaTarget, pinInput] = args;
      if (!(await validasiPin(db, pinInput))) return { sukses: false, pesan: 'PIN Guru/Admin salah!' };
      await db.prepare('DELETE FROM profil_siswa WHERE nama = ? COLLATE NOCASE').bind(String(namaTarget || '').trim()).run();
      return { sukses: true, pesan: 'Pemain berhasil dihapus!', daftar: await ambilDaftarPemainInternal(db) };
    }

    case 'ambilGambarQris': {
      return { sukses: true, dataUrl: '/qris_pembayaran.jpg' };
    }

    case 'ajukanPembayaranArena': {
      const [namaPlayer, targetArena, metode, catatan] = args;
      const nama = String(namaPlayer || '').trim();
      if (!nama) return { sukses: false, pesan: 'Nama pemain tidak ditemukan.' };
      const lvl = Math.min(12, Math.max(2, Number(targetArena) || 2));
      const cfg = await getPaywallConfig(db);
      const idBayar = 'BP-' + Date.now().toString().slice(-6) + '-' + Math.floor(100 + Math.random() * 900);
      const waktu = formatWIB();
      await db.prepare(
        `INSERT INTO riwayat_pembayaran (id_bayar, waktu, nama_player, target_arena, mode_bayar, nominal, metode, catatan, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu')`
      ).bind(idBayar, waktu, nama, lvl, cfg.modeBayar === 'per_arena' ? 'Per Arena' : 'Paket Semua Arena', cfg.harga, String(metode || 'QRIS'), String(catatan || '-').slice(0, 120)).run();
      return { sukses: true, idBayar, waktu, nominal: cfg.harga, targetArena: lvl, modeBayar: cfg.modeBayar };
    }

    case 'cekStatusAksesPlayer': {
      const nama = String(args[0] || '').trim();
      const row = nama ? await db.prepare('SELECT level, akses_premium FROM profil_siswa WHERE nama = ? COLLATE NOCASE').bind(nama).first() : null;
      return {
        sukses: !!row,
        aksesPremium: row ? (row.akses_premium || '') : '',
        level: row ? (Number(row.level) || 1) : 1,
        paywallConfig: await getPaywallConfig(db)
      };
    }

    case 'verifikasiAdmin': {
      if (!(await validasiPin(db, args[0]))) return { sukses: false, pesan: 'PIN Admin salah! Default: 1234' };
      const dash = await ambilDataDashboardAdmin(db);
      const driveAssetIds = await getDriveAssetIds(db);
      return { sukses: true, ...dash, driveAssetIds };
    }

    case 'simpanDriveAssetsAdmin': {
      const [pinInput, rawJson] = args;
      if (!(await validasiPin(db, pinInput))) return { sukses: false, pesan: 'PIN Admin salah!' };
      let parsed = {};
      const txt = String(rawJson || '').trim();
      if (txt) {
        try {
          parsed = JSON.parse(txt);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return { sukses: false, pesan: 'Format harus berupa objek JSON { "arena_1_hutan": "FILE_ID", ... }' };
          }
        } catch (e) {
          return { sukses: false, pesan: 'JSON tidak valid: ' + e.message };
        }
      }
      await setConfig(db, 'drive_asset_ids', JSON.stringify(parsed));
      return {
        sukses: true,
        driveAssetIds: parsed,
        pesan: '✅ ' + Object.keys(parsed).length + ' ID aset gambar berhasil disimpan ke Cloudflare D1!'
      };
    }

    case 'simpanConfigPaywallAdmin': {
      const [pinInput, c] = args;
      if (!(await validasiPin(db, pinInput))) return { sukses: false, pesan: 'PIN Admin salah!' };
      const lama = await getPaywallConfig(db);
      const bersih = {
        aktif: c && c.aktif !== undefined ? !!c.aktif : lama.aktif,
        mulaiArenaBerbayar: Math.min(12, Math.max(2, Number(c && c.mulaiArenaBerbayar) || lama.mulaiArenaBerbayar)),
        modeBayar: c && c.modeBayar === 'per_arena' ? 'per_arena' : 'paket',
        harga: Math.max(0, Number(c && c.harga !== undefined ? c.harga : lama.harga) || 0),
        gopayNomor: String((c && c.gopayNomor) || lama.gopayNomor).trim(),
        gopayNama: String((c && c.gopayNama) || lama.gopayNama).trim(),
        merchantNama: String((c && c.merchantNama) || lama.merchantNama).trim(),
        nmid: String((c && c.nmid) || lama.nmid).trim(),
        waAdmin: String((c && (c.waAdmin || c.gopayNomor)) || lama.waAdmin).replace(/[^0-9]/g, '').replace(/^0/, '62') || lama.waAdmin,
        catatan: String((c && c.catatan) || lama.catatan).trim()
      };
      await setConfig(db, 'paywall_config', JSON.stringify(bersih));
      return { sukses: true, config: bersih, pesan: '✅ Pengaturan berbayar tersimpan di Cloudflare D1!' };
    }

    case 'prosesPembayaranAdmin': {
      const [pinInput, idBayar, aksi] = args;
      if (!(await validasiPin(db, pinInput))) return { sukses: false, pesan: 'PIN Admin salah!' };
      const row = await db.prepare('SELECT * FROM riwayat_pembayaran WHERE id_bayar = ?').bind(String(idBayar || '').trim()).first();
      if (!row) return { sukses: false, pesan: 'ID Pembayaran tidak ditemukan.' };
      const statusBaru = aksi === 'setuju' ? 'Disetujui' : 'Ditolak';
      await db.prepare('UPDATE riwayat_pembayaran SET status = ? WHERE id_bayar = ?').bind(statusBaru, row.id_bayar).run();

      if (aksi === 'setuju') {
        const isPerArena = String(row.mode_bayar || '').toLowerCase().includes('per arena');
        const pRow = await db.prepare('SELECT id, akses_premium FROM profil_siswa WHERE nama = ? COLLATE NOCASE').bind(row.nama_player).first();
        if (pRow) {
          let finalVal = isPerArena ? String(Number(row.target_arena) || 2) : 'ALL';
          const cur = String(pRow.akses_premium || '').trim().toUpperCase();
          if (cur === 'ALL') finalVal = 'ALL';
          else if (finalVal !== 'ALL') finalVal = String(Math.max(Number(cur) || 0, Number(finalVal) || 0));
          await db.prepare('UPDATE profil_siswa SET akses_premium = ? WHERE id = ?').bind(finalVal, pRow.id).run();
        }
      }
      const dash = await ambilDataDashboardAdmin(db);
      return { sukses: true, pesan: aksi === 'setuju' ? '✅ Pembayaran disetujui & arena pemain sudah terbuka!' : '❌ Pengajuan ditolak.', ...dash };
    }

    case 'aturAksesPemainAdmin': {
      const [pinInput, namaPlayer, aksesVal] = args;
      if (!(await validasiPin(db, pinInput))) return { sukses: false, pesan: 'PIN Admin salah!' };
      const val = String(aksesVal || '').trim().toUpperCase();
      await db.prepare('UPDATE profil_siswa SET akses_premium = ? WHERE nama = ? COLLATE NOCASE').bind(val === '0' ? '' : val, String(namaPlayer || '').trim()).run();
      const dash = await ambilDataDashboardAdmin(db);
      return { sukses: true, pesan: `✅ Akses arena untuk ${namaPlayer} diperbarui!`, ...dash };
    }

    case 'muatSatuMusikBGM':
      return { dataUrl: null };
    case 'muatSatuPetaArena':
    case 'muatHeroUtama':
    case 'muatAsetSatuArena':
      return {};

    default:
      return { sukses: false, pesan: 'Metode RPC tidak dikenal: ' + method };
  }
}


/* ==================== CLOUDFLARE R2 ASSET ENGINE ==================== */

const R2_MAP_KEYS = [
  'arena_1_hutan', 'arena_2_es', 'arena_3_pelangi', 'arena_4_lahar',
  'arena_5_laut', 'arena_6_piramida', 'arena_7_awan', 'arena_8_galaksi',
  'arena_9_jamur', 'arena_10_permen', 'arena_11_jam', 'arena_12_kristal'
];

const R2_AUDIO_KEYS = [
  'bgm_menu_ceria', 'bgm_arena_misteri', 'bgm_arena_perang',
  'bgm_aksi_cepat', 'bgm_bos_epik', 'bgm_arena_hutan_jamur_kaca',
  'bgm_arena_kerajaan_permen_&_kue', 'bgn_arena_jam', 'bgn_arena_kristal'
];

function guessContentType(key) {
  const k = String(key || '').toLowerCase();
  if (k.endsWith('.png')) return 'image/png';
  if (k.endsWith('.jpg') || k.endsWith('.jpeg')) return 'image/jpeg';
  if (k.endsWith('.webp')) return 'image/webp';
  if (k.endsWith('.gif')) return 'image/gif';
  if (k.endsWith('.svg')) return 'image/svg+xml';
  if (k.endsWith('.mp3')) return 'audio/mpeg';
  if (k.endsWith('.ogg')) return 'audio/ogg';
  if (k.endsWith('.wav')) return 'audio/wav';
  return 'application/octet-stream';
}

function normBaseName(key) {
  const base = String(key || '').split('/').pop() || '';
  return base.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_&]+/g, '_').replace(/^_+|_+$/g, '');
}

async function listAllR2Objects(bucket) {
  const all = [];
  if (!bucket) return all;
  let cursor = undefined;
  for (let page = 0; page < 10; page++) {
    const res = await bucket.list({ cursor, limit: 500 });
    if (res && Array.isArray(res.objects)) {
      for (const o of res.objects) all.push(o);
    }
    if (!res || !res.truncated) break;
    cursor = res.cursor;
  }
  return all;
}

async function buildR2Manifest(bucket) {
  const manifest = { connected: !!bucket, totalFiles: 0, images: {}, audio: {}, files: [] };
  if (!bucket) return manifest;
  const objs = await listAllR2Objects(bucket);
  manifest.totalFiles = objs.length;

  const isImgExt = (k) => /\.(png|jpe?g|webp|gif)$/i.test(k);
  const isAudExt = (k) => /\.(mp3|ogg|wav|m4a)$/i.test(k);

  for (const o of objs) {
    const key = o.key;
    if (!key || key.endsWith('/')) continue;
    const base = normBaseName(key);
    const baseNoHd = base.replace(/_hd$/i, '');
    const url = '/r2/' + key.split('/').map(encodeURIComponent).join('/');
    manifest.files.push({ key, size: o.size || 0, url });

    if (isImgExt(key)) {
      // Simpan mapping tepat & versi tanpa _hd (prioritaskan PNG untuk sprite, JPG/PNG untuk peta)
      if (!manifest.images[baseNoHd] || /\.png$/i.test(key)) {
        manifest.images[baseNoHd] = url;
      }
      if (base !== baseNoHd && !manifest.images[base]) {
        manifest.images[base] = url;
      }
      // Alias otomatis arena_<N> -> arena_<N>_<nama>
      const mNum = baseNoHd.match(/^arena_(\d{1,2})(?:_|$)/);
      if (mNum) {
        const idx = Number(mNum[1]) - 1;
        if (idx >= 0 && idx < R2_MAP_KEYS.length && !manifest.images[R2_MAP_KEYS[idx]]) {
          manifest.images[R2_MAP_KEYS[idx]] = url;
        }
      }
      // Alias banner
      if (baseNoHd.includes('banner') && !manifest.images['banner_benteng_pintar']) {
        manifest.images['banner_benteng_pintar'] = url;
      }
    } else if (isAudExt(key)) {
      manifest.audio[base] = url;
      manifest.audio[baseNoHd] = url;
      // Fuzzy match untuk nama file MP3 dengan simbol & / spasi
      for (const ak of R2_AUDIO_KEYS) {
        const akNorm = ak.toLowerCase().replace(/[^a-z0-9]+/g, '');
        const bNorm = base.replace(/[^a-z0-9]+/g, '');
        if (bNorm === akNorm || bNorm.includes(akNorm) || akNorm.includes(bNorm)) {
          if (!manifest.audio[ak]) manifest.audio[ak] = url;
        }
      }
    }
  }
  return manifest;
}

async function serveFromR2(bucket, rawKey, request) {
  if (!bucket || !rawKey) return null;
  const decodedKey = rawKey.split('/').map((seg) => {
    try { return decodeURIComponent(seg); } catch { return seg; }
  }).join('/');

  const rangeHeader = request.headers.get('Range');
  const getOpts = rangeHeader ? { range: request.headers } : undefined;
  const obj = await bucket.get(decodedKey, getOpts);
  if (!obj) return null;

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get('Content-Type')) headers.set('Content-Type', guessContentType(decodedKey));
  headers.set('ETag', obj.httpEtag);
  headers.set('Cache-Control', 'public, max-age=86400');
  headers.set('Accept-Ranges', 'bytes');

  if (obj.range && typeof obj.range.offset === 'number') {
    const start = obj.range.offset;
    const len = obj.range.length;
    const end = start + len - 1;
    headers.set('Content-Range', `bytes ${start}-${end}/${obj.size}`);
    headers.set('Content-Length', String(len));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { status: 200, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Serve file langsung dari Cloudflare R2: /r2/<objectKey>
    if (path.startsWith('/r2/')) {
      if (!env.R2_ASSETS) return new Response('R2_ASSETS binding belum aktif', { status: 404 });
      const key = path.slice(4);
      const r2Res = await serveFromR2(env.R2_ASSETS, key, request);
      return r2Res || new Response('Asset tidak ditemukan di R2', { status: 404 });
    }

    // 2. Serve /assets/<filename> dari R2 terlebih dahulu, fallback ke public/assets/
    if (path.startsWith('/assets/')) {
      if (env.R2_ASSETS) {
        const key = path.slice(8);
        const r2Res = await serveFromR2(env.R2_ASSETS, key, request);
        if (r2Res) return r2Res;
      }
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return new Response('Asset tidak ditemukan', { status: 404 });
    }

    // 3. Health check D1 + R2: /api/health
    if (path === '/api/health') {
      let dbConnected = false;
      let bankSoal = { mat: 0, fig: 0, log: 0 };
      if (env.DB) {
        try {
          await ensureSchema(env.DB);
          dbConnected = true;
          const m = await env.DB.prepare('SELECT COUNT(*) as c FROM bank_soal_matematika').first();
          const f = await env.DB.prepare('SELECT COUNT(*) as c FROM bank_soal_figural').first();
          const l = await env.DB.prepare('SELECT COUNT(*) as c FROM bank_soal_logika').first();
          bankSoal = { mat: m?.c || 0, fig: f?.c || 0, log: l?.c || 0 };
        } catch {}
      }
      let r2Connected = !!env.R2_ASSETS;
      let r2Files = 0;
      if (env.R2_ASSETS) {
        try {
          const mf = await buildR2Manifest(env.R2_ASSETS);
          r2Files = mf.totalFiles;
        } catch {}
      }
      return jsonResp({ ok: dbConnected, dbConnected, r2Connected, r2Files, bankSoal });
    }

    // 4. Initial config + R2 manifest: /api/init
    if (path === '/api/init') {
      let paywallConfig = { ...DEFAULT_PAYWALL };
      let driveAssetIds = {};
      if (env.DB) {
        try {
          await ensureSchema(env.DB);
          paywallConfig = await getPaywallConfig(env.DB);
          driveAssetIds = await getDriveAssetIds(env.DB);
        } catch {}
      }
      let r2Manifest = { connected: false, totalFiles: 0, images: {}, audio: {} };
      if (env.R2_ASSETS) {
        try {
          const mf = await buildR2Manifest(env.R2_ASSETS);
          r2Manifest = { connected: mf.connected, totalFiles: mf.totalFiles, images: mf.images, audio: mf.audio };
        } catch {}
      }
      return jsonResp({ paywallConfig, driveAssetIds, r2Manifest });
    }

    // 5. Admin R2 Manifest & Direct Browser Upload: /api/admin/r2-list & /api/admin/r2-upload
    if (path === '/api/admin/r2-list' && request.method === 'POST') {
      try {
        const body = await request.json();
        if (!(await validasiPin(env.DB, body.pin))) return jsonResp({ sukses: false, pesan: 'PIN Admin salah!' }, 403);
        const mf = await buildR2Manifest(env.R2_ASSETS);
        return jsonResp({ sukses: true, ...mf });
      } catch (err) {
        return jsonResp({ sukses: false, pesan: String(err.message || err) }, 500);
      }
    }

    if (path === '/api/admin/r2-upload' && request.method === 'POST') {
      try {
        if (!env.R2_ASSETS) return jsonResp({ sukses: false, pesan: 'Binding R2_ASSETS belum terpasang di wrangler.toml!' }, 400);
        const pin = request.headers.get('X-Admin-Pin') || '';
        if (!(await validasiPin(env.DB, pin))) return jsonResp({ sukses: false, pesan: 'PIN Admin salah!' }, 403);
        const rawName = request.headers.get('X-File-Name') || '';
        const fileName = decodeURIComponent(rawName).replace(/^\/+/, '').trim();
        if (!fileName) return jsonResp({ sukses: false, pesan: 'Nama file kosong.' }, 400);
        const ct = request.headers.get('Content-Type') || guessContentType(fileName);
        await env.R2_ASSETS.put(fileName, request.body, {
          httpMetadata: { contentType: ct }
        });
        return jsonResp({ sukses: true, key: fileName, url: '/r2/' + encodeURIComponent(fileName) });
      } catch (err) {
        return jsonResp({ sukses: false, pesan: String(err.message || err) }, 500);
      }
    }

    // 6. RPC endpoint: /api/rpc
    if (path === '/api/rpc' && request.method === 'POST') {
      try {
        const body = await request.json();
        const result = await handleRpc(body.method, Array.isArray(body.args) ? body.args : [], env);
        return jsonResp(result);
      } catch (err) {
        return jsonResp({ __error: String(err && err.message ? err.message : err) }, 500);
      }
    }

    // 7. Static assets dari folder ./public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Benteng Pintar 2.5D Worker aktif.', { status: 200 });
  }
};
