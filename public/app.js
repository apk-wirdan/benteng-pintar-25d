/* ==================== CLOUDFLARE D1 RPC BRIDGE ==================== */
(function() {
  if (typeof window === 'undefined') return;
  if (window.google && window.google.script && window.google.script.run) return;
  function makeRunner(okCb, errCb) {
    var handler = {
      get: function(_target, prop) {
        if (prop === 'withSuccessHandler') return function(fn) { return makeRunner(fn, errCb); };
        if (prop === 'withFailureHandler') return function(fn) { return makeRunner(okCb, fn); };
        if (prop === 'withUserObject') return function() { return makeRunner(okCb, errCb); };
        return function() {
          var args = Array.prototype.slice.call(arguments);
          fetch('/api/rpc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ method: String(prop), args: args })
          })
          .then(function(res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
          })
          .then(function(data) {
            if (data && data.__error) throw new Error(data.__error);
            if (typeof okCb === 'function') okCb(data);
          })
          .catch(function(err) {
            if (typeof errCb === 'function') errCb(err);
          });
        };
      }
    };
    return new Proxy({}, handler);
  }
  window.google = window.google || {};
  window.google.script = { run: makeRunner(null, null) };
  // Muat PAYWALL_CONFIG & DRIVE_ASSET_IDS dari Cloudflare D1 saat halaman dibuka
  fetch('/api/init')
    .then(function(r) { return r.ok ? r.json() : null; })
    .then(function(d) {
      if (!d) return;
      if (d.paywallConfig) {
        window.PAYWALL_CONFIG = d.paywallConfig;
        if (typeof state !== 'undefined') state.paywall = d.paywallConfig;
      }
      if (d.r2Manifest) {
        window.R2_MANIFEST = d.r2Manifest;
      }
      if (d.driveAssetIds && Object.keys(d.driveAssetIds).length > 0) {
        window.DRIVE_ASSET_IDS = d.driveAssetIds;
      }
      if ((d.r2Manifest && d.r2Manifest.totalFiles > 0) || (d.driveAssetIds && Object.keys(d.driveAssetIds).length > 0)) {
        if (typeof muatSemuaAset === 'function') muatSemuaAset();
      }
      if (typeof state !== 'undefined' && state.profil && typeof renderLobby === 'function') renderLobby();
    })
    .catch(function() {});
})();
/* ================================================================== */

/* ==========================================================================
     BENTENG PINTAR 2.5D — JAVASCRIPT.HTML (VERSI REFACTOR BERSIH)
     - Tanpa monkey-patching berlapis (setiap fungsi didefinisikan 1 kali)
     - CDN-first loader gambar (Base64 hanya fallback jika CDN gagal)
     - 1 panggilan simpanHasilGame() ke server (bebas race condition)
     - Proteksi PIN Guru pada Reset & Hapus data di Papan Legenda
     ========================================================================== */

  var $ = function(id) { return document.getElementById(id); };
  var rand = function(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; };
  var acak = function(arr) {
    var a = (arr || []).slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = rand(0, i), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };

  /* ==================== 1. DATA 12 ARENA, 4 HERO, 24 MINION, 12 BOS ==================== */
  var TOTAL_ARENAS = 12;
  var ARENA_RAW = [
    [1,'ARENA 1: LEMBAH HUTAN','forest','🍃 Daun & Kunang-kunang','boss_slime','Raja Slime Raksasa','enemy_goblin','Prajurit Goblin','enemy_kumbang','Kumbang Badak Baja',['#1b4332','#52b788'],[.92,.12],
      [[[.05,.96],[.22,.80],[.33,.68],[.46,.56],[.58,.66],[.73,.65],[.76,.49],[.68,.36],[.77,.23],[.92,.12]],[[.20,.25],[.36,.37],[.49,.49],[.58,.66],[.73,.65],[.76,.49],[.68,.36],[.77,.23],[.92,.12]]],
      [[.28,.74,0,1],[.58,.34],[.66,.37],[.75,.25],[.48,.78],[.29,.50,1,0,'Batu Lumut Ungu'],[.62,.52,1,0,'Tenda Usang']],'Raja Slime membelah 1× di 50% HP!'],
    [2,'ARENA 2: DANAU KRISTAL ES','snow','🌨️ Badai Salju & Kabut Es','boss_golem','Golem Robot Es','enemy_es_imp','Imp Salju','enemy_es_yeti','Beruang Yeti Es',['#0284c7','#bae6fd'],[.87,.12],
      [[[.03,.96],[.22,.80],[.36,.65],[.48,.52],[.60,.68],[.76,.69],[.84,.52],[.76,.28],[.87,.12]],[[.15,.16],[.28,.32],[.40,.45],[.48,.52],[.60,.41],[.75,.26],[.87,.12]]],
      [[.23,.64,0,1],[.38,.85],[.71,.36],[.78,.41],[.31,.46,1,0,'Pilar Es Kiri'],[.47,.69,1,0,'Pilar Es Tengah'],[.68,.56,1,0,'Batu Salju']],'Golem Es kebal perlambatan & serangannya berat!'],
    [3,'ARENA 3: BENTENG PELANGI','rainbow','✨ Hujan Bintang & Aurora','boss_naga','Naga Boneka Pelangi','enemy_pelangi_imp','Boneka Peri Nakal','enemy_pelangi_knight','Ksatria Mainan Kristal',['#581c87','#f472b6'],[.86,.17],
      [[[.24,.23],[.33,.36],[.46,.52],[.62,.67],[.75,.83],[.88,.72],[.82,.48],[.74,.37],[.86,.17]],[[.14,.96],[.24,.81],[.38,.66],[.48,.55],[.62,.67],[.75,.83],[.88,.72],[.82,.48],[.74,.37],[.86,.17]]],
      [[.24,.42,0,1],[.39,.31],[.22,.83],[.39,.66],[.52,.50],[.81,.61],[.85,.49],[.31,.54,1,0,'Rumpun Cahaya'],[.67,.34,1,0,'Gerbang Kristal']],'Naga Pelangi melayang cepat di jembatan kristal!'],
    [4,'ARENA 4: GURUN LAHAR','lava','🌋 Hujan Bara & Abu Magma','boss_magma','Titan Magma Gurun','enemy_lahar_imp','Imp Bara Api','enemy_lahar_badak','Kumbang Magma',['#7c2d12','#f97316'],[.84,.36],
      [[[.09,.28],[.22,.38],[.22,.66],[.32,.78],[.43,.72],[.46,.50],[.55,.36],[.70,.44],[.84,.36]],[[.05,.88],[.22,.74],[.43,.72],[.46,.50],[.55,.36],[.72,.44],[.82,.64],[.70,.76],[.57,.65],[.70,.44],[.84,.36]]],
      [[.14,.39,0,1],[.20,.86],[.36,.73],[.72,.39],[.82,.50],[.34,.46,1,0,'Semburan Lava'],[.66,.58,1,0,'Batu Magma']],'Titan Magma tahan Api (-25%), lemah Es (+25%)!'],
    [5,'ARENA 5: KERAJAAN BAWAH LAUT','underwater','🫧 Gelembung & Sinar Laut','boss_kraken','Raja Kraken Gurita','enemy_laut_ikan','Pengintai Ikan Karang','enemy_laut_kepiting','Kepiting Baja Karang',['#083344','#0e7490'],[.85,.30],
      [[[.04,.86],[.22,.72],[.21,.50],[.36,.38],[.46,.58],[.64,.56],[.76,.44],[.85,.30]],[[.04,.86],[.34,.72],[.50,.56],[.72,.50],[.85,.30]]],
      [[.15,.51,0,1],[.20,.40],[.27,.35],[.36,.80],[.64,.47],[.87,.68],[.41,.28,1,0,'Kerang Ungu'],[.56,.41,1,0,'Anemon Laut']],'Tinta Kraken kurangi jarak Hero! Lemah Es (+25%).'],
    [6,'ARENA 6: GURUN PIRAMIDA EMAS','sandstorm','🌪️ Badai Pasir Emas','boss_firaun','Raja Mumi Firaun','enemy_piramida_mumi','Mumi Kecil Lincah','enemy_piramida_anubis','Prajurit Anubis Pasir',['#78350f','#d97706'],[.86,.34],
      [[[.03,.82],[.22,.68],[.36,.78],[.54,.64],[.46,.56],[.64,.44],[.76,.48],[.86,.34]],[[.03,.82],[.22,.68],[.36,.78],[.68,.78],[.80,.66],[.72,.54],[.86,.34]]],
      [[.23,.79,0,1],[.42,.63],[.58,.70],[.71,.44],[.85,.54],[.35,.60,1,0,'Obelisk Pasir'],[.69,.61,1,0,'Patung Scarab']],'Firaun panggil 2 Anubis di 50% HP! Lemah Api (+30%).'],
    [7,'ARENA 7: KOTA AWAN PETIR','thunder','⛈️ Awan Badai & Kilat','boss_garuda','Garuda Petir Raksasa','enemy_awan_roh','Roh Awan Petir','enemy_awan_golem','Golem Awan Baja',['#1e3a8a','#38bdf8'],[.85,.22],
      [[[.08,.94],[.26,.76],[.38,.62],[.54,.50],[.68,.40],[.78,.30],[.85,.22]],[[.08,.94],[.26,.76],[.42,.56],[.58,.46],[.72,.36],[.85,.22]]],
      [[.20,.66,0,1],[.35,.80],[.73,.26],[.84,.36],[.45,.60,1,0,'Kristal Petir'],[.59,.32,1,0,'Pilar Awan']],'Petir Berantai Garuda sambar 2 Hero! Lemah Es (+25%).'],
    [8,'ARENA 8: BENTENG GALAKSI','galaxy','🌌 Hujan Bintang Nebula','boss_galaksi','Kaisar Galaksi Kosmik','enemy_galaksi_alien','Alien Bintang Mini','enemy_galaksi_golem','Golem Meteor Kosmik',['#1e1b4b','#581c87'],[.75,.36],
      [[[.04,.94],[.24,.76],[.42,.60],[.56,.60],[.66,.48],[.75,.36]],[[.04,.94],[.24,.76],[.42,.60],[.56,.60],[.66,.48],[.75,.36]]],
      [[.25,.59,0,1],[.22,.52],[.28,.45],[.35,.40],[.51,.74],[.60,.78],[.70,.67],[.39,.87,1,0,'Batu Meteor'],[.81,.77,1,0,'Roda Kosmik']],'Perisai Nebula aktif berkala! Pakai Hero Lv.3 & 3 Ulti.'],
    [9,'ARENA 9: HUTAN JAMUR BERCAHAYA','spores','🍄 Spora Bercahaya & Kunang-kunang','boss_jamur','Raja Jamur Bercahaya','enemy_jamur_spora','Imp Spora Jamur','enemy_jamur_golem','Golem Jamur Lumut',['#0f2e2b','#14b8a6'],[.77,.34],
      [[[.04,.96],[.18,.78],[.31,.68],[.46,.72],[.64,.83],[.78,.74],[.77,.61],[.63,.50],[.70,.42],[.77,.34]],[[.04,.52],[.22,.50],[.34,.36],[.49,.32],[.60,.48],[.70,.42],[.77,.34]]],
      [[.33,.54,0,1],[.44,.40],[.61,.40],[.47,.79],[.70,.72],[.74,.52],[.50,.61,1,0,'Batu Jamur Lumut'],[.59,.65,1,0,'Jamur Ungu Raksasa']],'Raja Jamur regenerasi +6% HP tiap 6 detik! Lemah Api (+30%).'],
    [10,'ARENA 10: KERAJAAN PERMEN & KUE','candy','🍬 Hujan Taburan Permen & Gula','boss_permen','Raja Kue & Cupcake','enemy_permen_gummy','Prajurit Gummy Bear','enemy_permen_biskuit','Ksatria Biskuit Baja',['#831843','#f472b6'],[.76,.42],
      [[[.04,.90],[.22,.76],[.38,.80],[.56,.74],[.74,.81],[.85,.72],[.80,.57],[.68,.49],[.76,.42]],[[.09,.25],[.22,.37],[.16,.52],[.30,.44],[.37,.38],[.51,.33],[.62,.46],[.76,.42]]],
      [[.23,.66,0,1],[.14,.38],[.37,.67],[.48,.41],[.64,.42],[.78,.52],[.77,.72],[.55,.52,1,0,'Biskuit Raksasa'],[.69,.59,1,0,'Cupcake Krim']],'Krim Lengket perlambat serangan Hero! Lemah Es (+25%).'],
    [11,'ARENA 11: KOTA MESIN WAKTU','clockwork','⚙️ Percikan Waktu & Roda Gigi','boss_jam','Raja Jam Waktu Kronos','enemy_jam_drone','Robot Roda Gigi','enemy_jam_sentinel','Ksatria Mesin Perunggu',['#451a03','#f59e0b'],[.77,.36],
      [[[.10,.88],[.28,.71],[.43,.63],[.55,.64],[.68,.78],[.78,.67],[.66,.50],[.77,.36]],[[.06,.30],[.24,.41],[.35,.36],[.48,.31],[.62,.46],[.77,.36]]],
      [[.25,.65,0,1],[.18,.43],[.31,.80],[.46,.76],[.46,.36],[.56,.27],[.70,.66],[.74,.48],[.36,.48,1,0,'Mesin Roda Gigi'],[.63,.39,1,0,'Cerobong Uap']],'Kronos kebal Stun & bekukan 1 Hero! Lemah Meriam Bintang (+25%).'],
    [12,'ARENA 12: ISTANA KRISTAL NAGA','crystal','💎 Badai Kristal & Rune Naga','boss_kristal','Kaisar Naga Kristal','enemy_kristal_imp','Naga Kristal Mini','enemy_kristal_golem','Golem Obsidian Kristal',['#1e103d','#a855f7'],[.76,.36],
      [[[.09,.88],[.22,.78],[.38,.86],[.48,.71],[.60,.56],[.76,.36]],[[.13,.22],[.28,.20],[.43,.29],[.55,.42],[.76,.36]]],
      [[.28,.70,0,1],[.24,.39],[.35,.29],[.36,.77],[.79,.73],[.85,.56],[.78,.91],[.31,.59,1,0,'Kristal Amethyst'],[.71,.74,1,0,'Pilar Kristal Naga']],'Perisai Kristal pantulkan damage & panggil 2 Naga Mini di 50% HP!']
  ];

  var NAMA_ARENA_HISTORY = {
    1: 'Lembah Hutan', 2: 'Danau Es', 3: 'Benteng Pelangi', 4: 'Gurun Lahar',
    5: 'Bawah Laut', 6: 'Piramida Emas', 7: 'Awan Petir', 8: 'Benteng Galaksi',
    9: 'Hutan Jamur', 10: 'Kerajaan Permen', 11: 'Kota Mesin Waktu', 12: 'Istana Kristal Naga'
  };

  var ARENAS = {}, BESTIARY = [];
  ARENA_RAW.forEach(function(r) {
    ARENAS[r[0]] = {
      level: r[0], nama: r[1], bgClass: 'arena-bg-' + r[0], weatherType: r[2], weatherLabel: r[3],
      bgmTrack: 'arena' + r[0], bosKey: r[4], bosNama: r[5], fastKey: r[6], fastName: r[7],
      tankKey: r[8], tankName: r[9], fallbackColors: r[10], castle: { x: r[11][0], y: r[11][1] },
      lanes: r[12], deskripsi: r[14],
      pads: r[13].map(function(p) { return { x: p[0], y: p[1], blocked: !!p[2], unlocked: !!p[3], obsName: p[4] || 'Rintangan' }; })
    };
    BESTIARY.push(
      { key: r[6], nama: r[7], role: 'Arena ' + r[0] + ' • Cepat • 20 🪙', isBoss: false, desc: 'Menyerang Hero jarak dekat & menjatuhkan 20 koin berserakan.' },
      { key: r[8], nama: r[9], role: 'Arena ' + r[0] + ' • Tank 4× HP • 50 🪙', isBoss: false, desc: 'Berdarah 4× tebal dengan serangan kuat & drop 50 koin.' },
      { key: r[4], nama: r[5], role: 'Bos Arena ' + r[0] + ' • 100 🪙', isBoss: true, desc: r[14] }
    );
  });

  var HERO_DEFS = {
    pyro:     { id:'pyro', sprite:'hero_pyro', nama:'Penyihir Api', short:'Api', ikon:'🔥', harga:100, color:'#f97316', hp:175, range:195, damage:34, cd:1.32, mode:'aoe_fire', spd:155, reach:48 },
    guardian: { id:'guardian', sprite:'hero_guardian', nama:'Penjaga Benteng', short:'Perisai', ikon:'🛡️', harga:100, color:'#facc15', hp:330, range:190, damage:38, cd:1.08, mode:'aoe_stun', spd:240, reach:105 },
    frost:    { id:'frost', sprite:'hero_frost', nama:'Pemanah Es', short:'Es', ikon:'❄️', harga:100, color:'#38bdf8', hp:170, range:250, damage:27, cd:0.72, mode:'ice_arrow', spd:180, reach:40 },
    tinkerer: { id:'tinkerer', sprite:'hero_tinkerer', nama:'Meriam Bintang', short:'Meriam', ikon:'💣', harga:100, color:'#fbbf24', hp:195, range:270, damage:62, cd:1.62, mode:'star_bomb', spd:140, reach:32 }
  };

  // Ubah false -> true untuk sprite musuh yang gambar aslinya menghadap ke KIRI
  var MUSUH_HADAP_KIRI = {
    enemy_goblin: false, enemy_kumbang: false, boss_slime: false,
    enemy_es_imp: false, enemy_es_yeti: false, boss_golem: false,
    enemy_pelangi_imp: false, enemy_pelangi_knight: false, boss_naga: false,
    enemy_lahar_imp: false, enemy_lahar_badak: false, boss_magma: false,
    enemy_laut_ikan: false, enemy_laut_kepiting: false, boss_kraken: false,
    enemy_piramida_mumi: false, enemy_piramida_anubis: false, boss_firaun: false,
    enemy_awan_roh: false, enemy_awan_golem: false, boss_garuda: false,
    enemy_galaksi_alien: false, enemy_galaksi_golem: false, boss_galaksi: false,
    enemy_jamur_spora: false, enemy_jamur_golem: false, boss_jamur: false,
    enemy_permen_gummy: false, enemy_permen_biskuit: false, boss_permen: false,
    enemy_jam_drone: false, enemy_jam_sentinel: false, boss_jam: false,
    enemy_kristal_imp: false, enemy_kristal_golem: false, boss_kristal: false
  };

  var _flipMobOverride = (function() {
    try { return JSON.parse(localStorage.getItem('bp_enemy_flip_v1') || '{}'); }
    catch (e) { return {}; }
  })();

  var HARGA_TOWER = 100, HARGA_ULTI = 200, LW = 1280, LH = 720;
  var POSISI_MIN_Y_RAJA = 0.00, GESER_TURUN_RAJA = 0.03;
  var viewW = 1280, viewH = 720, unitScale = 1, canvas, ctx, miniCanvas, miniCtx;
  var pointer = { x: -999, y: -999, active: false }, floatUI = { anchor: null, hero: 'pyro' };
  var _deletedPlayersSession = {};

  var state = {
    profil: null, mat: [], fig: [], log: [], lb: [],
    bank: { totalDatabase: 350, totalMat: 240, totalFig: 80, totalLog: 30 },
    soundOn: true, musicOn: true, ignoreRot: false,
    selectedKing: (function() { try { return localStorage.getItem('bp_selected_king') || 'guardian'; } catch (e) { return 'guardian'; } })(),
    activePlayerName: (function() { try { return localStorage.getItem('bp_active_player') || ''; } catch (e) { return ''; } })(),
    roster: [], rosterTab: 'legenda',
    sprites: {}, spriteUrls: {}, arenaImgs: {}, arenaUrls: {}
  };

  var game = {
    running: false, paused: false, manPause: false, speed: 1, lvl: 1,
    hp: 10, maxHp: 10, gold: 100, mana: 65, maxMana: 100, wave: 1, totalWaves: 4,
    score: 0, coinsReward: 0, combo: 0, maxCombo: 0, bMat: 0, bFig: 0, bLog: 0,
    skOpen: { meteor: false, freeze: false, ult: false },
    king: null, pads: [], towers: [], enemies: [], projs: [], eProjs: [], coins: [],
    meteors: [], blasts: [], rings: [], slashes: [], parts: [], floats: [], weather: [],
    queue: [], spawnT: 1, waveT: 0, bossOut: false, bossWait: false, trapOk: false,
    uMat: [], uFig: [], uLog: [], raf: null, lastT: 0, clock: 0, shakeT: 0, shakeP: 0
  };

  /* ==================== 2. AUDIO ORKESTRA + SFX + MUSIK GAME OVER ==================== */
  var aCtx = null, mComp = null, bGain = null, lastVoice = { h: 0, m: 0, c: 0 };
  var bgm = { track: 'menu', step: 0, id: null, open: false };
  var goAudioState = { nodes: [], loopTimer: null };

  var ORCH = {
    menu:   [240, 293.7, [1,1.19,1.5,1.19,1.06,1.19,1.5,1.19]],
    arena1: [205, 329.6, [1,1.19,1.5,1.19,1,1.19,1.59,1.5]],
    arena2: [220, 261.6, [1,1.19,1.5,2,1.89,1.5,1.19,1]],
    arena3: [195, 392.0, [1,1.19,1.5,1.19,1.06,1.19,1.59,1.5]],
    arena4: [178, 293.7, [1,1.06,1,1.5,1.59,1.5,1.19,1.06]],
    arena5: [225, 220.0, [1,1.19,1.5,1.78,1.5,1.19,1.12,1]],
    arena6: [195, 293.7, [1,1.06,1.26,1.33,1.5,1.59,1.5,1.26]],
    arena7: [175, 370.0, [1,1.19,1.5,1.19,1.33,1.5,1.78,1.5]],
    arena8: [165, 246.9, [1,1.19,1.5,2,1.89,1.5,1.19,1]],
    arena9: [215, 277.2, [1,1.19,1.33,1.5,1.78,1.5,1.33,1.19]],
    arena10:[190, 392.0, [1,1.12,1.26,1.5,1.68,1.5,1.26,1.12]],
    arena11:[170, 311.1, [1,1.19,1.5,1.59,1.5,1.19,1.06,1]],
    arena12:[158, 261.6, [1,1.06,1.33,1.5,1.89,1.5,1.33,1.06]],
    boss:   [150, 293.7, [1,1.06,1.5,1.59,1.5,1.06,1,0.94]]
  };

  function initAudio() {
    if (!aCtx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      aCtx = new C();
      mComp = aCtx.createDynamicsCompressor();
      mComp.connect(aCtx.destination);
      bGain = aCtx.createGain();
      bGain.gain.value = 0.68;
      bGain.connect(mComp);
    }
    if (aCtx.state === 'suspended') aCtx.resume();
    return aCtx;
  }

  function tone(f, d, type, v, dl, toBgm) {
    if ((!toBgm && !state.soundOn) || (toBgm && !state.musicOn)) return;
    try {
      var c = initAudio(); if (!c) return;
      var t = c.currentTime + (dl || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(v || 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g);
      g.connect(toBgm ? bGain : mComp);
      o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  }

  function sfxVoice(f0, f1, f2, dur, vol, kind) {
    if (!state.soundOn) return;
    var now = performance.now();
    if (now - lastVoice[kind] < 320) return;
    lastVoice[kind] = now;
    try {
      var c = initAudio(); if (!c) return;
      var t = c.currentTime, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      bp.type = 'bandpass'; bp.frequency.value = f2; bp.Q.value = 3.5;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(bp); bp.connect(g); g.connect(mComp);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }

  function sfxHero(t) {
    var r = 0.94 + Math.random() * 0.12;
    if (t === 'guardian') { sfxVoice(210 * r, 165 * r, 1250, 0.22, 0.2, 'h'); tone(1350 * r, 0.08, 'triangle', 0.05, 0.02); }
    else if (t === 'pyro') sfxVoice(350 * r, 260 * r, 1600, 0.22, 0.18, 'h');
    else if (t === 'frost') { sfxVoice(410 * r, 310 * r, 1950, 0.16, 0.16, 'h'); tone(860 * r, 0.06, 'sine', 0.05, 0.01); }
    else sfxVoice(155 * r, 105 * r, 1000, 0.24, 0.21, 'h');
  }
  function sfxMob(isBoss) { sfxVoice(isBoss ? 150 : 380, isBoss ? 75 : 220, isBoss ? 880 : 1850, isBoss ? 0.42 : 0.18, isBoss ? 0.24 : 0.14, 'm'); }
  function sfxCoin() { var n = performance.now(); if (n - lastVoice.c < 65) return; lastVoice.c = n; tone(1174, 0.06, 'sine', 0.1, 0); tone(1568, 0.1, 'triangle', 0.11, 0.04); }
  function sfxOk()   { tone(523, 0.09, 'sine', 0.13, 0); tone(659, 0.11, 'sine', 0.13, 0.07); tone(784, 0.14, 'triangle', 0.13, 0.14); }
  function sfxBad()  { tone(230, 0.13, 'triangle', 0.1, 0); tone(170, 0.16, 'triangle', 0.1, 0.09); }
  function sfxBoom() { tone(165, 0.18, 'sawtooth', 0.09, 0); tone(95, 0.24, 'triangle', 0.08, 0.05); }
  function sfxUlt()  { [523, 698, 880, 1174].forEach(function(n, i) { tone(n, 0.16, 'triangle', 0.14, i * 0.06); }); }

  var BGM_MP3_MAP = {
    menu: 'bgm_menu_ceria',
    arena1: 'bgm_arena_misteri',
    arena2: 'bgm_arena_misteri',
    arena3: 'bgm_arena_perang',
    arena4: 'bgm_arena_perang',
    arena5: 'bgm_arena_misteri',
    arena6: 'bgm_arena_misteri',
    arena7: 'bgm_aksi_cepat',
    arena8: 'bgm_aksi_cepat',
    arena9: 'bgm_arena_hutan_jamur_kaca',
    arena10: 'bgm_arena_kerajaan_permen_&_kue',
    arena11: 'bgn_arena_jam',
    arena12: 'bgn_arena_kristal',
    boss: 'bgm_bos_epik'
  };
  var mp3RawCache = {}, mp3BufCache = {}, mp3Loading = {}, mp3Decoding = {};
  var currentMp3Source = null, currentMp3Key = '';

  function base64ToArrayBuffer(dataUrl) {
    var b64 = String(dataUrl || '').split(',')[1] || '';
    if (!b64) return null;
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function stopSynthBGM() {
    if (bgm.id) { clearInterval(bgm.id); bgm.id = null; }
  }

  function stopBGM() {
    stopSynthBGM();
    if (currentMp3Source) {
      try { currentMp3Source.stop(0); } catch (e) {}
      try { currentMp3Source.disconnect(); } catch (e) {}
      currentMp3Source = null;
      currentMp3Key = '';
    }
  }

  var mp3CacheOrder = [];
  var MAX_MP3_CACHE = 2;

  function pangkasCacheMP3(keepKey) {
    while (mp3CacheOrder.length > MAX_MP3_CACHE) {
      var oldKey = mp3CacheOrder.shift();
      if (oldKey && oldKey !== keepKey && oldKey !== currentMp3Key) {
        delete mp3BufCache[oldKey];
      }
    }
  }

  function decodeMP3Buffer(mp3Key) {
    if (!mp3Key || mp3BufCache[mp3Key] || mp3Decoding[mp3Key] || !mp3RawCache[mp3Key]) return;
    var c = initAudio();
    if (!c) return;
    mp3Decoding[mp3Key] = true;
    // Langsung lepaskan buffer mentah agar tidak menggandakan pemakaian RAM di browser HP
    var rawBuf = mp3RawCache[mp3Key];
    delete mp3RawCache[mp3Key];
    try {
      var onOk = function(audioBuf) {
        mp3Decoding[mp3Key] = false;
        mp3BufCache[mp3Key] = audioBuf;
        mp3CacheOrder = mp3CacheOrder.filter(function(k) { return k !== mp3Key; });
        mp3CacheOrder.push(mp3Key);
        pangkasCacheMP3(mp3Key);
        if (BGM_MP3_MAP[bgm.track] === mp3Key && state.musicOn && bgm.open) {
          mulaiBGM(bgm.track);
        }
      };
      var onErr = function() { mp3Decoding[mp3Key] = false; };
      var prom = c.decodeAudioData(rawBuf, onOk, onErr);
      if (prom && prom.catch) prom.catch(onErr);
    } catch (e) {
      mp3Decoding[mp3Key] = false;
    }
  }

  function preloadMP3(mp3Key) {
    if (!mp3Key || mp3BufCache[mp3Key] || mp3RawCache[mp3Key] || mp3Loading[mp3Key]) {
      if (mp3RawCache[mp3Key] && !mp3BufCache[mp3Key] && bgm.open) decodeMP3Buffer(mp3Key);
      return;
    }
    mp3Loading[mp3Key] = true;
    var r2Aud = (window.R2_MANIFEST && window.R2_MANIFEST.audio) || {};
    var mp3Url = r2Aud[mp3Key] || ('/assets/' + encodeURIComponent(mp3Key) + '.mp3');
    fetch(mp3Url)
      .then(function(res) {
        if (!res.ok) throw new Error('no local mp3');
        var ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('text/html') !== -1) throw new Error('html fallback');
        return res.arrayBuffer();
      })
      .then(function(ab) {
        mp3Loading[mp3Key] = false;
        if (!ab || ab.byteLength < 1024) return;
        mp3RawCache[mp3Key] = ab;
        if (bgm.open) decodeMP3Buffer(mp3Key);
      })
      .catch(function() {
        mp3Loading[mp3Key] = false;
      });
  }

  function putarMp3Buffer(mp3Key, audioBuf) {
    var c = initAudio();
    if (!c || !audioBuf) return false;
    try {
      var src = c.createBufferSource();
      var g = c.createGain();
      src.buffer = audioBuf;
      src.loop = true;
      g.gain.value = 0.55;
      src.connect(g);
      g.connect(bGain || c.destination);
      src.start(0);
      currentMp3Source = src;
      currentMp3Key = mp3Key;
      return true;
    } catch (e) {
      return false;
    }
  }

  function mulaiBGM(key) {
    var k = ORCH[key] ? key : 'menu';
    var mp3Key = BGM_MP3_MAP[k] || 'bgm_menu_ceria';
    var buf = mp3BufCache[mp3Key];

    if (bgm.track === k && ((buf && currentMp3Source && currentMp3Key === mp3Key) || (!buf && bgm.id))) return;

    bgm.track = k; bgm.step = 0;
    stopBGM();
    if (!state.musicOn) return;

    if (buf && bgm.open) {
      if (putarMp3Buffer(mp3Key, buf)) return;
    }

    // Muat & decode 1 MP3 aktif saja agar RAM browser HP tetap ringan & tidak reload sendiri
    preloadMP3(mp3Key);

    // Sementara MP3 sedang diunduh/decode, putar musik orkestra sintetis sebagai cadangan
    var tr = ORCH[k], sec = tr[0] / 1000;
    bgm.id = setInterval(function() {
      if (!state.musicOn || !bgm.open) return;
      var i = bgm.step % 8, f = tr[1] * tr[2][i];
      tone(f, sec * 0.85, 'sawtooth', k === 'boss' ? 0.036 : 0.028, 0, true);
      if (i % 4 === 0) tone(f * 0.5, sec * 3.0, 'sawtooth', k === 'boss' ? 0.06 : 0.045, 0, true);
      if (i === 0 || i === 3 || i === 6) tone(tr[1] * 0.25, 0.32, 'sine', k === 'boss' ? 0.22 : 0.16, 0, true);
      bgm.step++;
    }, tr[0]);
  }

  function hentikanMusikGameOver() {
    if (goAudioState.loopTimer) { clearInterval(goAudioState.loopTimer); goAudioState.loopTimer = null; }
    goAudioState.nodes.forEach(function(n) {
      try { if (n.stop) n.stop(0); } catch (e) {}
      try { if (n.disconnect) n.disconnect(); } catch (e) {}
    });
    goAudioState.nodes = [];
  }

  function mainkanNadaGameOver(c, freq, startOffset, dur, type, vol, slideTo) {
    var t0 = c.currentTime + startOffset;
    var osc = c.createOscillator(), filter = c.createBiquadFilter(), gain = c.createGain();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'sine' ? 600 : 1250, t0);
    filter.frequency.exponentialRampToValueAtTime(340, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.14, t0 + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(filter); filter.connect(gain); gain.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    goAudioState.nodes.push(osc, filter, gain);
  }

  function putarMusikGameOver() {
    stopBGM();
    hentikanMusikGameOver();
    if (!state.musicOn && !state.soundOn) return;
    var c = initAudio(); if (!c) return;

    mainkanNadaGameOver(c, 118, 0.00, 0.70, 'sine', 0.34, 42);
    mainkanNadaGameOver(c, 293.66, 0.04, 0.42, 'sawtooth', 0.14);
    mainkanNadaGameOver(c, 277.18, 0.44, 0.42, 'sawtooth', 0.14);
    mainkanNadaGameOver(c, 261.63, 0.84, 0.42, 'sawtooth', 0.14);
    mainkanNadaGameOver(c, 246.94, 1.24, 0.45, 'sawtooth', 0.13);
    mainkanNadaGameOver(c, 98, 1.70, 1.15, 'sine', 0.30, 38);
    mainkanNadaGameOver(c, 233.08, 1.70, 0.55, 'sawtooth', 0.13);
    mainkanNadaGameOver(c, 220.00, 2.22, 0.55, 'sawtooth', 0.13);
    mainkanNadaGameOver(c, 73.42, 2.78, 2.20, 'triangle', 0.22);
    mainkanNadaGameOver(c, 146.83, 2.78, 2.10, 'sawtooth', 0.11);
    mainkanNadaGameOver(c, 174.61, 2.78, 2.10, 'triangle', 0.12);
    mainkanNadaGameOver(c, 220.00, 2.78, 2.10, 'sine', 0.11);

    goAudioState.loopTimer = setInterval(function() {
      if (!state.musicOn) return;
      var ov = $('gameover-overlay');
      if (!ov || ov.classList.contains('hidden')) { hentikanMusikGameOver(); return; }
      var ac = initAudio(); if (!ac) return;
      [[293.66, 0.0, 0.9], [261.63, 0.9, 0.9], [233.08, 1.8, 0.9], [220.00, 2.7, 1.4]].forEach(function(n) {
        mainkanNadaGameOver(ac, n[0], n[1], n[2], 'triangle', 0.08);
      });
      mainkanNadaGameOver(ac, 73.42, 0.0, 2.0, 'sine', 0.14);
      mainkanNadaGameOver(ac, 65.41, 2.1, 2.0, 'sine', 0.13);
    }, 4400);
  }

  function unlockAudio() {
    var c = initAudio();
    if (c && c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) {} }
    if (bgm.open) return;
    bgm.open = true;
    // Pancing 1 sampel hening agar Safari iOS & Chrome Android langsung membuka kunci Web Audio
    if (c) {
      try {
        var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
        s.buffer = b; s.connect(c.destination); s.start(0);
      } catch (e) {}
    }
    var curKey = BGM_MP3_MAP[bgm.track] || 'bgm_menu_ceria';
    if (mp3RawCache[curKey] && !mp3BufCache[curKey]) decodeMP3Buffer(curKey);
    if (state.musicOn) mulaiBGM(bgm.track);
  }
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  function toggleMusic() {
    bgm.open = true; state.musicOn = !state.musicOn;
    ['btn-music', 'btn-music-lobby'].forEach(function(id) {
      var b = $(id);
      if (b) { b.innerText = state.musicOn ? '🎻' : '🔇'; b.classList.toggle('active-toggle', state.musicOn); }
    });
    if (state.musicOn) mulaiBGM(bgm.track); else stopBGM();
  }
  function toggleSound() {
    state.soundOn = !state.soundOn;
    var b = $('btn-sound');
    if (b) b.innerText = state.soundOn ? '🔊' : '🔈';
    if (state.soundOn) sfxOk();
  }

  /* ==================== 3. CDN-FIRST LOADER ASET GAMBAR (FALLBACK BASE64) ==================== */
  var MAP_ARENA_KEYS = {
    arena_1_hutan: 1, arena_2_es: 2, arena_3_pelangi: 3, arena_4_lahar: 4,
    arena_5_laut: 5, arena_6_piramida: 6, arena_7_awan: 7, arena_8_galaksi: 8,
    arena_9_jamur: 9, arena_10_permen: 10, arena_11_jam: 11, arena_12_kristal: 12
  };

  var _lobbyRefreshTimer = null;
  function segarkanTampilanAset() {
    document.querySelectorAll('#login-heroes-row .sprite-slot').forEach(function(slot) {
      var sk = slot.getAttribute('data-sprite');
      if (state.spriteUrls[sk] && !slot.querySelector('img')) {
        slot.innerHTML = '<img src="' + state.spriteUrls[sk] + '" alt="' + sk + '">';
      }
    });
    if (state.profil && $('lobby-screen').classList.contains('active')) {
      clearTimeout(_lobbyRefreshTimer);
      _lobbyRefreshTimer = setTimeout(renderLobby, 220);
    }
    if (game.running) { renderCanvas(); renderMini(); }
  }

  function simpanAsetHasil(key, im, urlFinal, isArena) {
    if (key === 'banner_benteng_pintar') {
      var box = $('login-banner-box');
      if (box) box.style.backgroundImage = 'linear-gradient(180deg,rgba(11,17,32,.52),rgba(11,17,32,.85)),url("' + urlFinal + '")';
      return;
    }
    if (isArena) {
      var lvl = MAP_ARENA_KEYS[key];
      if (!lvl) return;
      state.arenaUrls[lvl] = urlFinal;
      state.arenaImgs[lvl] = im;
      var card = $('arena-card-' + lvl);
      if (card) card.style.backgroundImage = 'url("' + urlFinal + '")';
    } else {
      state.sprites[key] = im;
      state.spriteUrls[key] = urlFinal;
    }
    segarkanTampilanAset();
  }

  function muatFallbackSatuPetaBase64(key) {
    var lvl = MAP_ARENA_KEYS[key];
    if (!lvl || state.arenaImgs[lvl]) return;
    if (typeof google === 'undefined' || !google.script || !google.script.run) return;
    google.script.run.withSuccessHandler(function(res) {
      if (!res || !res.dataUrl) return;
      var im = new Image();
      im.onload = function() { simpanAsetHasil(key, im, res.dataUrl, true); };
      im.src = res.dataUrl;
    }).withFailureHandler(function() {}).muatSatuPetaArena(lvl);
  }

  function muatSatuGambarCdn(key, fileId, isArena, doneCb) {
    // Gunakan =s0 & uc?export=view untuk sprite PNG agar transparansi (alpha) tidak berubah jadi hitam oleh thumbnail Drive
    var urlUtama = isArena
      ? ('https://lh3.googleusercontent.com/d/' + fileId + '=s1080')
      : ('https://lh3.googleusercontent.com/d/' + fileId + '=s0');
    var urlCadangan = isArena
      ? ('https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1080')
      : ('https://drive.google.com/uc?export=view&id=' + fileId);

    var selesai = false;
    var finish = function() { if (!selesai) { selesai = true; if (doneCb) doneCb(); } };

    var img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = function() { simpanAsetHasil(key, img, urlUtama, isArena); finish(); };
    img.onerror = function() {
      var img2 = new Image();
      img2.referrerPolicy = 'no-referrer';
      img2.onload = function() { simpanAsetHasil(key, img2, urlCadangan, isArena); finish(); };
      img2.onerror = function() {
        if (isArena) muatFallbackSatuPetaBase64(key);
        finish();
      };
      img2.src = urlCadangan;
    };
    img.src = urlUtama;
  }

  function muatFallbackHeroBase64() {
    if (typeof google === 'undefined' || !google.script || !google.script.run) return;
    google.script.run.withSuccessHandler(function(map) {
      if (!map) return;
      Object.keys(map).forEach(function(k) {
        var im = new Image();
        im.onload = function() { simpanAsetHasil(k, im, map[k], false); };
        im.src = map[k];
      });
    }).withFailureHandler(function() {}).muatHeroUtama();
  }

  function muatSatuGambarLokal(key, isArena, doneCb) {
    var lvl = MAP_ARENA_KEYS[key];
    var kandidat = isArena
      ? [
          '/assets/' + key + '.jpg',
          '/assets/' + key + '.png',
          '/assets/' + key + '_hd.jpg',
          '/assets/' + key + '_hd.png',
          '/assets/' + key + '.jpeg',
          '/assets/' + key + '.webp'
        ].concat(lvl ? ['/assets/arena_' + lvl + '.jpg', '/assets/arena_' + lvl + '.png'] : [])
      : [
          '/assets/' + key + '_hd.png',
          '/assets/' + key + '.png',
          '/assets/' + key + '_hd.jpg',
          '/assets/' + key + '.jpg',
          '/assets/' + key + '.webp'
        ];

    var i = 0;
    function cobaBerikutnya() {
      if (i >= kandidat.length) { if (doneCb) doneCb(false); return; }
      var url = kandidat[i++];
      var img = new Image();
      img.onload = function() {
        if (img.naturalWidth > 0) {
          simpanAsetHasil(key, img, url, isArena);
          if (doneCb) doneCb(true);
        } else {
          cobaBerikutnya();
        }
      };
      img.onerror = cobaBerikutnya;
      img.src = url;
    }
    cobaBerikutnya();
  }

  function muatSatuAsetPintar(key, isArena, doneCb) {
    var r2Imgs = (window.R2_MANIFEST && window.R2_MANIFEST.images) || {};
    if (r2Imgs[key]) {
      var im = new Image();
      im.onload = function() {
        if (im.naturalWidth > 0) { simpanAsetHasil(key, im, r2Imgs[key], isArena); if (doneCb) doneCb(true); }
        else muatSatuGambarLokal(key, isArena, doneCb);
      };
      im.onerror = function() { muatSatuGambarLokal(key, isArena, doneCb); };
      im.src = r2Imgs[key];
      return;
    }
    var ids = window.DRIVE_ASSET_IDS || {};
    if (ids[key]) {
      muatSatuGambarCdn(key, ids[key], isArena, doneCb);
    } else {
      muatSatuGambarLokal(key, isArena, doneCb);
    }
  }

  function muatSemuaAset() {
    var st = $('login-status');
    var prio = ['hero_pyro', 'hero_guardian', 'hero_frost', 'hero_tinkerer', 'banner_benteng_pintar'];
    var antrean = [];
    prio.forEach(function(k) { antrean.push({ k: k, a: false }); });
    Object.keys(MAP_ARENA_KEYS).forEach(function(k) { antrean.push({ k: k, a: true }); });

    var aktif = 0, idxQ = 0, MAX_CONC = 4;
    function jalanAntrean() {
      while (aktif < MAX_CONC && idxQ < antrean.length) {
        var item = antrean[idxQ++];
        aktif++;
        muatSatuAsetPintar(item.k, item.a, function() {
          aktif--;
          jalanAntrean();
        });
      }
    }
    jalanAntrean();
    if (st) st.innerText = '✨ Aset 12 Arena & Karakter HD siap!';
  }

  function muatSpriteArena(lvl) {
    var cfg = ARENAS[lvl];
    if (!cfg) return;
    [cfg.fastKey, cfg.tankKey, cfg.bosKey].forEach(function(k) {
      if (k && !state.sprites[k]) {
        muatSatuAsetPintar(k, false);
      }
    });
  }

  var _bestiaryLoaded = false;
  function muatSpriteBestiary() {
    if (_bestiaryLoaded) return;
    _bestiaryLoaded = true;
    var antrean = [];
    (BESTIARY || []).forEach(function(m) {
      if (m && m.key && !state.sprites[m.key]) antrean.push(m.key);
    });
    var aktif = 0, idxQ = 0;
    function jalan() {
      while (aktif < 4 && idxQ < antrean.length) {
        var k = antrean[idxQ++];
        aktif++;
        muatSatuAsetPintar(k, false, function() { aktif--; jalan(); });
      }
    }
    jalan();
  }

  /* ==================== 4. ARAH HADAP MUSUH & PREVIEW KITAB MUSUH ==================== */
  function normKeyMusuh(k) { return k === 'mini_slime' ? 'boss_slime' : String(k || ''); }
  function apakahMusuhAsliHadapKiri(key) {
    var k = normKeyMusuh(key);
    if (Object.prototype.hasOwnProperty.call(_flipMobOverride, k)) return !!_flipMobOverride[k];
    return !!MUSUH_HADAP_KIRI[k];
  }
  function toggleBalikArahMusuh(key) {
    var k = normKeyMusuh(key);
    _flipMobOverride[k] = !apakahMusuhAsliHadapKiri(k);
    try { localStorage.setItem('bp_enemy_flip_v1', JSON.stringify(_flipMobOverride)); } catch (e) {}
    sfxOk();
    renderLobby();
  }

  /* ==================== 5. LOGIN, PILIH RAJA, & PAPAN LEGENDA ==================== */
  function tampilkanLayar(id) {
    document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
    $(id).classList.add('active');
    document.body.classList.toggle('in-battle', id === 'game-screen');
    if (id !== 'game-screen') $('rotate-overlay').classList.add('hidden');
  }

  function ambilNamaRajaPlayer() {
    var nama = (state.profil && state.profil.nama) || state.activePlayerName || '';
    nama = String(nama).trim();
    if (!nama) return 'RAJA';
    nama = nama.replace(/^raja\s+/i, '').trim();
    return 'RAJA ' + nama.toUpperCase();
  }

  function pilihRajaUtama(heroId) {
    if (!HERO_DEFS[heroId]) heroId = 'guardian';
    state.selectedKing = heroId;
    try { localStorage.setItem('bp_selected_king', heroId); } catch (e) {}
    document.querySelectorAll('.king-choice').forEach(function(el) {
      el.classList.toggle('selected-king', el.getAttribute('data-hero') === heroId);
    });
    if (bgm.open) sfxHero(heroId);
  }

  function bacaRosterLokal() {
    try { return JSON.parse(localStorage.getItem('bp_roster_v1') || '[]'); } catch (e) { return []; }
  }
  function simpanRosterLokal(arr) {
    try { localStorage.setItem('bp_roster_v1', JSON.stringify(arr || [])); } catch (e) {}
  }

  function urutkanPapanLegenda(arr) {
    return (arr || []).slice().sort(function(a, b) {
      var sa = Number(a.skorTerbaik) || 0, sb = Number(b.skorTerbaik) || 0;
      if (sb !== sa) return sb - sa;
      var la = a.tamatSemua ? (TOTAL_ARENAS + 1) : (Number(a.level) || 1);
      var lb = b.tamatSemua ? (TOTAL_ARENAS + 1) : (Number(b.level) || 1);
      if (lb !== la) return lb - la;
      return (b.updatedMs || 0) - (a.updatedMs || 0);
    });
  }

  function gabungRosterLegenda(daftarServer, timpaPenuh) {
    var map = {};
    if (!timpaPenuh) {
      (bacaRosterLokal() || []).forEach(function(p) {
        if (p && p.nama && !_deletedPlayersSession[p.nama.toLowerCase()]) map[p.nama.toLowerCase()] = p;
      });
    }
    (daftarServer || []).forEach(function(p) {
      if (!p || !p.nama) return;
      var k = p.nama.toLowerCase();
      if (_deletedPlayersSession[k]) return;
      var prev = map[k];
      if (!prev || timpaPenuh) {
        map[k] = p;
      } else {
        var maxLv = Math.max(prev.tamatSemua ? (TOTAL_ARENAS + 1) : (Number(prev.level) || 1), p.tamatSemua ? (TOTAL_ARENAS + 1) : (Number(p.level) || 1));
        var pBaru = (Number(p.updatedMs) || 0) >= (Number(prev.updatedMs) || 0);
        map[k] = {
          nama: p.nama, level: Math.min(TOTAL_ARENAS, maxLv), tamatSemua: maxLv > TOTAL_ARENAS,
          koin: Math.max(Number(prev.koin) || 0, Number(p.koin) || 0),
          raja: pBaru ? (p.raja || prev.raja || 'guardian') : (prev.raja || p.raja || 'guardian'),
          skorTerbaik: Math.max(Number(prev.skorTerbaik) || 0, Number(p.skorTerbaik) || 0),
          lastArena: (pBaru && p.lastArena) ? p.lastArena : (prev.lastArena || p.lastArena || 0),
          lastStatus: (pBaru && p.lastStatus) ? p.lastStatus : (prev.lastStatus || p.lastStatus || 'Baru Bergabung'),
          lastWave: (pBaru && p.lastWave) ? p.lastWave : (prev.lastWave || p.lastWave || 0),
          lastSkor: (pBaru && p.lastSkor !== undefined) ? p.lastSkor : (prev.lastSkor || 0),
          updatedMs: Math.max(Number(prev.updatedMs) || 0, Number(p.updatedMs) || 0)
        };
      }
    });
    var hasil = [];
    for (var id in map) hasil.push(map[id]);
    state.roster = urutkanPapanLegenda(hasil);
    simpanRosterLokal(state.roster);
    renderDaftarPemain();
  }

  function catatHistoryPlayerLokal(nama, lvlTerbuka, koin, skor, rajaId, arenaDimainkan, statusAkhir, waveAkhir) {
    if (!nama) return;
    var k = nama.toLowerCase();
    delete _deletedPlayersSession[k];
    var list = bacaRosterLokal() || [];
    var prev = list.find(function(x) { return x && x.nama && x.nama.toLowerCase() === k; });
    var rec = {
      nama: nama,
      level: Math.min(TOTAL_ARENAS, Math.max(1, Number(lvlTerbuka) || (prev ? prev.level : 1))),
      tamatSemua: (Number(lvlTerbuka) || 1) > TOTAL_ARENAS || (prev && prev.tamatSemua),
      koin: Math.max(Number(koin) || 0, prev ? (Number(prev.koin) || 0) : 0),
      raja: rajaId || state.selectedKing || (prev && prev.raja) || 'guardian',
      skorTerbaik: Math.max(Number(skor) || 0, prev ? (Number(prev.skorTerbaik) || 0) : 0),
      lastArena: arenaDimainkan ? Number(arenaDimainkan) : (prev ? (Number(prev.lastArena) || 0) : 0),
      lastStatus: statusAkhir || (prev && prev.lastStatus) || 'Baru Bergabung',
      lastWave: waveAkhir ? Number(waveAkhir) : (prev ? (Number(prev.lastWave) || 0) : 0),
      lastSkor: skor !== undefined ? Number(skor) : (prev ? (Number(prev.lastSkor) || 0) : 0),
      updatedMs: Date.now()
    };
    gabungRosterLegenda([rec], false);
  }

  function gantiTabRoster(tab) {
    state.rosterTab = tab || 'legenda';
    ['legenda', 'baru', 'akhir'].forEach(function(t) {
      var b = $('rtab-' + t);
      if (b) b.classList.toggle('active', state.rosterTab === t);
    });
    renderDaftarPemain();
  }

  function muatDaftarPemain() {
    state.roster = urutkanPapanLegenda((bacaRosterLokal() || []).filter(function(p) {
      return p && p.nama && !_deletedPlayersSession[p.nama.toLowerCase()];
    }));
    renderDaftarPemain();

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(res) {
          if (res && res.sukses && Array.isArray(res.daftar)) gabungRosterLegenda(res.daftar, false);
        })
        .withFailureHandler(function() {})
        .ambilDaftarPemain();
    }
  }

  function renderDaftarPemain() {
    var box = $('player-roster-list');
    if (!box) return;
    var all = urutkanPapanLegenda(state.roster || []);
    var baru = all.filter(function(p) { return (Number(p.level) || 1) <= 1 && !p.tamatSemua; });
    var akhir = all.filter(function(p) { return (Number(p.level) || 1) >= 2 || p.tamatSemua; });

    if ($('rtab-legenda')) $('rtab-legenda').innerText = '🏆 Legenda (' + all.length + ')';
    if ($('rtab-baru')) $('rtab-baru').innerText = '🆕 Baru (' + baru.length + ')';
    if ($('rtab-akhir')) $('rtab-akhir').innerText = '🗺️ Lanjutan (' + akhir.length + ')';

    var list = state.rosterTab === 'baru' ? baru : (state.rosterTab === 'akhir' ? akhir : all);
    if (!list.length) {
      box.innerHTML = '<p class="roster-empty">Belum ada data player. Ketik nama di atas lalu mulai bertempur!</p>';
      return;
    }

    box.innerHTML = list.map(function(p, idx) {
      var rk = HERO_DEFS[p.raja] || HERO_DEFS.guardian;
      var thumb = state.spriteUrls[rk.sprite] ? '<img src="' + state.spriteUrls[rk.sprite] + '" alt="' + rk.short + '">' : rk.ikon;
      var medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : '#' + (idx + 1)));
      var topCls = idx === 0 ? ' legend-top-1' : (idx === 1 ? ' legend-top-2' : (idx === 2 ? ' legend-top-3' : ''));
      var namaTampil = 'RAJA ' + String(p.nama || '').replace(/^raja\s+/i, '').trim().toUpperCase();

      var histTxt = '🆕 Belum bertempur (Siap Arena 1)', histCls = '';
      if (p.lastArena && Number(p.lastArena) >= 1) {
        var nmArena = NAMA_ARENA_HISTORY[p.lastArena] || ('Arena ' + p.lastArena);
        var stLow = String(p.lastStatus || '').toLowerCase();
        var ikonSt = stLow.indexOf('menang') !== -1 ? '✅ Menang' : (stLow.indexOf('kalah') !== -1 ? '💀 Kalah' : ('⚔️ ' + (p.lastStatus || 'Main')));
        histCls = stLow.indexOf('menang') !== -1 ? ' hist-win' : (stLow.indexOf('kalah') !== -1 ? ' hist-lose' : '');
        histTxt = '📍 History: Arena ' + p.lastArena + ' (' + nmArena + ') • ' + ikonSt + (p.lastWave ? (' W' + p.lastWave) : '');
      } else if (p.tamatSemua) {
        histTxt = '👑 History: Tamat Arena ' + TOTAL_ARENAS + ' (Istana Kristal Naga)'; histCls = ' hist-win';
      } else if (Number(p.level) > 1) {
        var arPrev = Math.min(TOTAL_ARENAS, Number(p.level) - 1);
        histTxt = '📍 History: Lulus Arena ' + arPrev + ' (' + (NAMA_ARENA_HISTORY[arPrev] || '') + ')'; histCls = ' hist-win';
      } else if (String(p.lastStatus || '').toLowerCase().indexOf('reset') !== -1) {
        histTxt = '🔄 History direset (Mulai Arena 1)';
      }

      var progresTxt = p.tamatSemua ? ('👑 Tamat ' + TOTAL_ARENAS + '/' + TOTAL_ARENAS) : ('🗺️ Terbuka: Arena ' + p.level + '/' + TOTAL_ARENAS);
      var safeName = p.nama.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

      return '<div class="roster-item legend-row' + topCls + '">' +
        '<div class="legend-rank-badge">' + medal + '</div>' +
        '<div class="legend-king-thumb">' + thumb + '</div>' +
        '<div class="roster-info">' +
          '<div class="roster-name">👑 ' + namaTampil + '</div>' +
          '<div class="legend-stats-line">⭐ ' + (p.skorTerbaik || 0) + ' • 🪙 ' + (p.koin || 0) + ' • ' + progresTxt + '</div>' +
          '<div class="legend-history-pill' + histCls + '">' + histTxt + '</div>' +
        '</div>' +
        '<div class="roster-actions">' +
          '<button type="button" class="r-btn r-btn-play" onclick="pilihPemainDariDaftar(\'' + safeName + '\',\'' + rk.id + '\')">▶ Main</button>' +
          '<button type="button" class="r-btn r-btn-reset" onclick="resetPemainDariDaftar(\'' + safeName + '\')" title="Reset progres (PIN Guru)">🔄</button>' +
          '<button type="button" class="r-btn r-btn-del" onclick="hapusPemainDariDaftar(\'' + safeName + '\')" title="Hapus player (PIN Guru)">🗑️</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function pilihPemainDariDaftar(nama, rajaId) {
    var inp = $('input-nama');
    if (inp) inp.value = nama;
    pilihRajaUtama(rajaId || 'guardian');
    prosesLogin(nama);
  }

  function resetPemainDariDaftar(nama) {
    var pin = prompt('🔒 Masukkan PIN Guru untuk mereset progres "' + nama + '" ke Arena 1:');
    if (pin === null) return;
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(r) {
          if (!r || !r.sukses) { alert((r && r.pesan) || 'Gagal mereset data.'); return; }
          if (Array.isArray(r.daftar)) gabungRosterLegenda(r.daftar, true);
          sfxOk();
        })
        .withFailureHandler(function() { alert('Gagal terhubung ke server.'); })
        .resetDataPemain(nama, pin);
    } else {
      var k = nama.toLowerCase();
      state.roster = (state.roster || []).map(function(p) {
        return p.nama.toLowerCase() === k ? Object.assign({}, p, { level: 1, tamatSemua: false, koin: 0, skorTerbaik: 0, lastArena: 0, lastStatus: 'Baru Direset', lastWave: 0, lastSkor: 0, updatedMs: Date.now() }) : p;
      });
      simpanRosterLokal(state.roster); renderDaftarPemain();
    }
  }

  function hapusPemainDariDaftar(nama) {
    var pin = prompt('🔒 Masukkan PIN Guru untuk menghapus permanen "' + nama + '":');
    if (pin === null) return;
    var k = nama.toLowerCase();
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(r) {
          if (!r || !r.sukses) { alert((r && r.pesan) || 'Gagal menghapus data.'); return; }
          _deletedPlayersSession[k] = true;
          if (state.activePlayerName && state.activePlayerName.toLowerCase() === k) {
            state.activePlayerName = '';
            try { localStorage.removeItem('bp_active_player'); } catch (e) {}
          }
          if (Array.isArray(r.daftar)) gabungRosterLegenda(r.daftar, true);
          sfxOk();
        })
        .withFailureHandler(function() { alert('Gagal terhubung ke server.'); })
        .hapusDataPemain(nama, pin);
    } else {
      _deletedPlayersSession[k] = true;
      state.roster = (state.roster || []).filter(function(p) { return p.nama.toLowerCase() !== k; });
      simpanRosterLokal(state.roster); renderDaftarPemain();
    }
  }

  function buatSoalLokal() {
    var mat = [], fig = [], w = ['Merah','Biru','Hijau','Kuning','Ungu','Oranye'];
    var bentukRot = ['Segitiga', 'Panah', 'Hati', 'Persegi Panjang'];
    for (var i = 1; i <= 40; i++) {
      var a = rand(3, 25), b = rand(2, Math.max(3, a - 1)), t = i % 3;
      if (t === 0) {
        var h = a + b, o = acak([a+' + '+b, (a+1)+' + '+b, a+' + '+(b+2), (a-1)+' + '+b]);
        mat.push({ id:'LM'+i, kategori:'Penjumlahan', pertanyaan:a+' + '+b, targetAngka:h, opsiA:o[0], opsiB:o[1], opsiC:o[2], opsiD:o[3], jawaban:'ABCD'[o.indexOf(a+' + '+b)], penjelasan:a+' + '+b+' = '+h });
      } else if (t === 1) {
        var s = [2,3,5][i%3], st = rand(1, 10), nx = st + s * 4, o2 = acak([String(nx), String(nx+2), String(nx-1), String(nx+s)]);
        mat.push({ id:'LD'+i, kategori:'Deret Angka', pertanyaan:[st,st+s,st+2*s,st+3*s].join(', ')+', ... Berikutnya?', targetAngka:nx, opsiA:o2[0], opsiB:o2[1], opsiC:o2[2], opsiD:o2[3], jawaban:'ABCD'[o2.indexOf(String(nx))], penjelasan:'Pola +'+s+' -> '+nx });
      } else {
        var hs = a - b, o3 = acak([String(hs), String(hs+2), String(hs+1), String(Math.max(0,hs-1))]);
        mat.push({ id:'LC'+i, kategori:'Soal Cerita', pertanyaan:'Pahlawan punya '+a+' koin, dipakai '+b+' koin. Sisanya?', targetAngka:hs, opsiA:o3[0], opsiB:o3[1], opsiC:o3[2], opsiD:o3[3], jawaban:'ABCD'[o3.indexOf(String(hs))], penjelasan:a+' - '+b+' = '+hs });
      }
      var wr = w[i % 6], btk = bentukRot[i % bentukRot.length] + ' ' + wr, oF = acak([btk+':0', 'Lingkaran '+wr+':0', 'Persegi '+wr+':0']);
      fig.push({ id:'LF'+i, tipeSoal:'Cocokkan Bentuk', pertanyaan:'Pilih bentuk '+btk+' yang pas!', targetBentuk:btk, targetRotasi:0, opsiA:oF[0], opsiB:oF[1], opsiC:oF[2], jawaban:'ABC'[oF.indexOf(btk+':0')], penjelasan:btk+' cocok!' });
    }
    return { mat: acak(mat), fig: acak(fig) };
  }

  function masukOffline(nama) {
    var cad = buatSoalLokal();
    state.mat = cad.mat; state.fig = cad.fig;
    state.profil = { nama: nama, kelas: '-', level: 1, koin: 0, lencana: ['Penjaga Pemula'], raja: state.selectedKing };
    state.lb = [{ nama: nama, kelas: '-', skor: 0 }];
    catatHistoryPlayerLokal(nama, 1, 0, 0, state.selectedKing, 0, 'Baru Bergabung', 0);
    if (!game.running) { renderLobby(); tampilkanLayar('lobby-screen'); mulaiBGM('menu'); }
  }

  var _loginInFlight = false;
  function prosesLogin(namaDariDaftar) {
    if (_loginInFlight) return;
    unlockAudio();
    var inp = $('input-nama'), st = $('login-status'), btn = $('btn-masuk');
    var nama = (typeof namaDariDaftar === 'string' && namaDariDaftar.trim())
      ? namaDariDaftar.trim()
      : (inp ? inp.value.trim() : '');

    if (!nama) {
      if (st) st.innerText = '⚠️ Ketik Nama Komandan Benteng / Player terlebih dahulu!';
      if (inp) inp.focus();
      sfxBad();
      return;
    }

    state.activePlayerName = nama;
    try { localStorage.setItem('bp_active_player', nama); } catch (e) {}
    catatHistoryPlayerLokal(nama, 1, 0, 0, state.selectedKing, 0, 'Baru Bergabung', 0);

    if (btn) btn.disabled = true;
    if (st) st.innerText = 'Memuat Markas untuk ' + nama + '...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      _loginInFlight = true;
      google.script.run
        .withSuccessHandler(function(r) {
          _loginInFlight = false;
          if (btn) btn.disabled = false;
          if (!r || !r.sukses) { if (st) st.innerText = (r && r.pesan) || 'Gagal login.'; return; }
          state.profil = r.profil;
          state.profil.raja = state.selectedKing;
          state.mat = acak(r.soalMatematika || []);
          state.fig = acak(r.soalFigural || []);
          state.log = acak(r.soalLogika || []);
          if (r.ringkasanBank) state.bank = r.ringkasanBank;
          state.lb = r.leaderboard || [];
          if (r.paywallConfig) state.paywall = r.paywallConfig;
          if (Array.isArray(r.daftarPemain)) gabungRosterLegenda(r.daftarPemain, false);
          if (st) st.innerText = '';
          if (!game.running) { sfxOk(); renderLobby(); tampilkanLayar('lobby-screen'); mulaiBGM('menu'); }
        })
        .withFailureHandler(function() { _loginInFlight = false; if (btn) btn.disabled = false; masukOffline(nama); })
        .loginAtauDaftar(nama, state.selectedKing);
    } else {
      if (btn) btn.disabled = false;
      masukOffline(nama);
    }
  }

  function bukaTabLobby(t, b) {
    document.querySelectorAll('.tab-btn,.tab-panel').forEach(function(e) { e.classList.remove('active'); });
    if (b) b.classList.add('active');
    $('tab-' + t).classList.add('active');
    if (t === 'bestiary') muatSpriteBestiary();
  }
  function keluarKeLogin() { tampilkanLayar('login-screen'); mulaiBGM('menu'); muatDaftarPemain(); }
  function klikArenaTerkunci(l) { sfxBad(); alert('🔒 Arena ' + l + ' terkunci! Tamatkan Arena ' + (l - 1) + ' terlebih dahulu.'); }

  function renderLobby() {
    var p = state.profil; if (!p) return;
    var maxLvl = Math.max(1, Number(p.level) || 1);
    var rk = HERO_DEFS[state.selectedKing] || HERO_DEFS.guardian;

    $('lobby-avatar-box').innerHTML = state.spriteUrls[rk.sprite] ? '<img src="' + state.spriteUrls[rk.sprite] + '" alt="Raja">' : rk.ikon;
    $('lobby-nama').innerText = '👑 ' + ambilNamaRajaPlayer();
    $('lobby-level').innerText = '⭐ Arena: ' + Math.min(TOTAL_ARENAS, maxLvl) + '/' + TOTAL_ARENAS;
    $('lobby-koin').innerText = '🪙 ' + p.koin + ' Koin';
    $('bank-total-label').innerText = state.bank.totalDatabase + ' Soal Teracak';
    $('bank-detail-label').innerText = state.bank.totalMat + ' Mat • ' + state.bank.totalFig + ' Fig • ' + state.bank.totalLog + ' Log';
    $('lobby-lencana').innerHTML = (p.lencana || ['Penjaga Pemula']).map(function(b) { return '<span class="badge-pill">🏅 ' + b + '</span>'; }).join('');

    var ag = $('arena-cards-grid'); ag.innerHTML = '';
    var pw = ambilPaywallAktif();
    for (var l = 1; l <= TOTAL_ARENAS; l++) {
      var a = ARENAS[l], lk = l > maxLvl, perluBayar = apakahArenaPerluBayar(l), u = state.spriteUrls[a.bosKey], c = document.createElement('div');
      var flipCls = apakahMusuhAsliHadapKiri(a.bosKey) ? ' class="mob-flipped-right"' : '';
      c.id = 'arena-card-' + l;
      c.className = 'arena-card ' + a.bgClass + (lk ? ' is-locked' : (perluBayar ? ' is-paid-lock' : ''));
      if (state.arenaUrls[l]) c.style.backgroundImage = 'url("' + state.arenaUrls[l] + '")';
      var paidBadge = perluBayar ? '<div class="arena-paid-pill">💎 BERBAYAR • ' + formatRupiah(pw.harga) + '</div>' : '';
      var btnHtml = lk
        ? '<button type="button" class="btn-arena-go locked-btn" onclick="klikArenaTerkunci(' + l + ')">🔒 Tamatkan Arena ' + (l - 1) + '</button>'
        : (perluBayar
            ? '<button type="button" class="btn-arena-go paid-btn" onclick="bukaModalBayarArena(' + l + ')">💳 BUKA ARENA ' + l + ' (' + formatRupiah(pw.harga) + ')</button>'
            : '<button type="button" class="btn-arena-go" onclick="mulaiArena(' + l + ')">' + (l < maxLvl ? '✅ MAIN LAGI ARENA ' + l : '⚔️ SERBU ARENA ' + l) + '</button>');
      c.innerHTML =
        '<div><div class="arena-top"><div><div class="arena-title-tag">' + (lk ? '🔒 ' : (perluBayar ? '💎 ' : '')) + a.nama + '</div><p class="arena-sub-tag">' + a.deskripsi + '</p></div>' +
        '<div class="arena-boss-thumb">' + (lk ? '🔒' : (u ? '<img src="' + u + '"' + flipCls + '>' : '👑')) + '</div></div>' +
        '<div class="arena-obs-pill">' + a.weatherLabel + ' • 👑 ' + a.bosNama + '</div>' + paidBadge + '</div>' +
        btnHtml;
      ag.appendChild(c);
    }

    $('bestiary-grid').innerHTML = BESTIARY.map(function(m) {
      var u = state.spriteUrls[m.key], dibalik = apakahMusuhAsliHadapKiri(m.key);
      return '<div class="bestiary-card' + (m.isBoss ? ' is-boss' : '') + '">' +
        '<div class="bestiary-img">' + (u ? '<img src="' + u + '"' + (dibalik ? ' class="mob-flipped-right"' : '') + '>' : (m.isBoss ? '👑' : '👹')) + '</div>' +
        '<div class="bestiary-name">' + m.nama + '</div>' +
        '<div class="bestiary-role">' + m.role + '</div>' +
        '<div class="bestiary-desc">' + m.desc + '</div>' +
        '<button type="button" class="btn-flip-mob' + (dibalik ? ' is-flipped' : '') + '" onclick="toggleBalikArahMusuh(\'' + m.key + '\')">' + (dibalik ? '➡️ Dibalik ke Kanan' : '🔄 Balik ke Kanan') + '</button>' +
      '</div>';
    }).join('');

    $('leaderboard-list').innerHTML = state.lb.length ? state.lb.map(function(r, i) {
      return '<div class="lb-row' + (i === 0 ? ' top-1' : '') + '"><span>' + (['🥇','🥈','🥉'][i] || '#' + (i + 1)) + ' ' + r.nama + '</span><span>⭐ ' + r.skor + '</span></div>';
    }).join('') : '<p class="bestiary-intro">Belum ada legenda!</p>';
  }

  /* ==================== 6. RESPONSIF KANVAS & AUTO-LANDSCAPE HP ==================== */
  function sx(x) { return (x / LW) * viewW; }
  function sy(y) { return (y / LH) * viewH; }

  function koordinatLayarKeGame(ev) {
    var r = canvas.getBoundingClientRect();
    var cx = (ev.touches && ev.touches.length) ? ev.touches[0].clientX : ev.clientX;
    var cy = (ev.touches && ev.touches.length) ? ev.touches[0].clientY : ev.clientY;
    var st = $('moba-stage-frame');
    if (st && st.classList.contains('force-landscape')) {
      return { x: ((cy - r.top) / r.height) * LW, y: ((r.right - cx) / r.width) * LH };
    }
    return { x: ((cx - r.left) / r.width) * LW, y: ((cy - r.top) / r.height) * LH };
  }

  function resizeCanvas() {
    var st = $('moba-stage-frame');
    if ($('rotate-overlay')) $('rotate-overlay').classList.add('hidden');
    if (!st || !canvas) return;

    var hpPortrait = game.running && window.innerHeight > window.innerWidth && window.innerWidth < 900;
    st.classList.toggle('force-landscape', hpPortrait);

    var w = Math.max(1, Math.round(st.clientWidth || (hpPortrait ? window.innerHeight : window.innerWidth)));
    var h = Math.max(1, Math.round(st.clientHeight || (hpPortrait ? window.innerWidth : window.innerHeight)));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    viewW = w; viewH = h;
    unitScale = Math.max(0.55, Math.min(1.28, Math.min(w / 1080, h / 600)));

    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    posTags();
  }

  function abaikanPeringatanRotasi() { state.ignoreRot = true; $('rotate-overlay').classList.add('hidden'); }
  function aktifkanLayarPenuhLandscape() {
    var el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) try { var p = req.call(el); if (p && p.then) p.then(function() { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function(){}); }).catch(function(){}); } catch(e){}
    state.ignoreRot = true; $('rotate-overlay').classList.add('hidden'); setTimeout(resizeCanvas, 220);
  }
  function toggleFullscreen() {
    if (!(document.fullscreenElement || document.webkitFullscreenElement)) aktifkanLayarPenuhLandscape();
    else { var ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex) try { ex.call(document); } catch(e){} }
  }
  window.addEventListener('resize', function() { if (game.running) resizeCanvas(); });
  window.addEventListener('orientationchange', function() { setTimeout(function() { if (game.running) resizeCanvas(); }, 250); });

  /* ==================== 7. KARAKTER RAJA PENJAGA BENTENG ==================== */
  function hitungPosisiAmanRaja(lvl) {
    var cfg = ARENAS[lvl] || ARENAS[1];
    var sc = unitScale || 1;
    var tinggiRajaDanBar = (122 + 34) * sc;
    var minNyDariPiksel = (typeof viewH === 'number' && viewH > 0) ? Math.min(0.42, (tinggiRajaDanBar + 8) / viewH) : POSISI_MIN_Y_RAJA;
    var minNy = Math.max(POSISI_MIN_Y_RAJA, minNyDariPiksel);
    return {
      x: Math.min(0.88, Math.max(0.14, cfg.castle.x)) * LW,
      y: Math.min(0.80, Math.max(minNy, cfg.castle.y + GESER_TURUN_RAJA)) * LH
    };
  }

  function buatKarakterRaja(lvl) {
    var def = HERO_DEFS[state.selectedKing] || HERO_DEFS.guardian;
    var pos = hitungPosisiAmanRaja(lvl);
    game.king = {
      type: def.id, x: pos.x, y: pos.y, hx: pos.x, hy: pos.y,
      hitsLeft: 10, maxHits: 10, range: def.range + 55, damage: def.damage,
      cd: def.cd, mode: def.mode, t: 0.25, lunge: 0, atkA: 0, aim: null, flash: 0, left: true,
      msg: '👑 Siaga! Pasang prajuritmu!', msgTimer: 3.6, msgType: 'info',
      lastWarnCd: 0, lastWaveSpoken: 1, bossWarned: false
    };
    game.hp = 10; game.maxHp = 10;
  }

  function rajaBicara(teks, tipe, durasi, paksa) {
    var k = game.king; if (!k) return;
    if (!paksa && k.msgTimer > 0.6 && k.msgType === 'danger' && tipe !== 'danger') return;
    k.msg = teks; k.msgType = tipe || 'info'; k.msgTimer = durasi || 3.2;
  }

  function updateKarakterRaja(dt) {
    var k = game.king; if (!k || dt <= 0) return;
    var pos = hitungPosisiAmanRaja(game.lvl);
    k.x = k.hx = pos.x; k.y = k.hy = pos.y;

    if (k.lunge > 0) k.lunge = Math.max(0, k.lunge - dt * 2.5);
    if (k.flash > 0) k.flash = Math.max(0, k.flash - dt);
    if (k.t > 0) k.t -= dt;
    if (k.msgTimer > 0) k.msgTimer = Math.max(0, k.msgTimer - dt);
    if (k.lastWarnCd > 0) k.lastWarnCd = Math.max(0, k.lastWarnCd - dt);

    var musuhMendekat = false;
    for (var i = game.enemies.length - 1; i >= 0; i--) {
      var e = game.enemies[i];
      if (e.pts && e.pts.length) e.pts[e.pts.length - 1] = { x: k.x, y: k.y };
      var distK = Math.hypot(e.x - k.x, e.y - k.y);
      var atLastWp = e.pts && e.wp >= e.pts.length - 1;
      if (distK < 330) musuhMendekat = true;

      if (!e.atKing && (distK <= 76 || (atLastWp && distK <= 95))) {
        e.atKing = true; e.kingAtkT = 0.7;
        var ang = Math.atan2(e.y - k.y, e.x - k.x);
        e.x = k.x + Math.cos(ang) * 64; e.y = k.y + Math.sin(ang) * 44;
      }

      if (e.atKing) {
        e.stun = Math.max(e.stun, 0.18);
        e.left = e.x > k.x;
        if (e.frz <= 0 && e.stun <= 0.25) {
          e.kingAtkT = (e.kingAtkT || 0) - dt;
          if (e.kingAtkT <= 0) {
            e.kingAtkT = e.cd || 1.45; e.atkA = 1;
            k.hitsLeft = Math.max(0, k.hitsLeft - 1); game.hp = k.hitsLeft;
            k.flash = 0.28; game.shakeT = 0.2; game.shakeP = 6;
            sfxBoom(); fxRing(k.x, k.y, '#ef4444', 95, 0.35); fxPart(k.x, k.y - 36, '#f43f5e', 7);
            fxText(k.x, k.y - 108, '👑 -1 (' + k.hitsLeft + '/10)', '#fb7185');
            updateHUD();
            if (k.hitsLeft <= 0) { rajaBicara('💀 Benteng kita tumbang!', 'danger', 3, true); akhiri(false); return; }
            if (k.hitsLeft <= 3) rajaBicara('🆘 BAHAYA! Tinggal ' + k.hitsLeft + ' nyawa lagi!', 'danger', 3.4, true);
            else rajaBicara('💢 Awas! Aku diserang musuh!', 'danger', 2.8, true);
          }
        }
      }
    }

    var inR = game.enemies.filter(function(e) { return Math.hypot(e.x - k.x, e.y - k.y) <= k.range; });
    inR.sort(function(a, b) {
      if (!!b.atKing !== !!a.atKing) return b.atKing ? 1 : -1;
      return Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y);
    });

    if (inR.length) {
      var tgt = inR[0];
      k.left = tgt.x < k.x; k.aim = Math.atan2(tgt.y - k.y, tgt.x - k.x);
      if (k.t <= 0) {
        k.t = k.cd; k.lunge = 1; k.atkA = k.aim; sfxHero(k.type);
        if (k.mode === 'aoe_fire') { sfxBoom(); fxRing(k.x, k.y, '#f97316', k.range * 0.85, 0.4); inR.forEach(function(e) { hitMob(e, k.damage, false, 0, true); }); }
        else if (k.mode === 'aoe_stun') { game.slashes.push({ x: k.x + Math.cos(k.atkA) * 44, y: k.y - 44, ang: k.atkA, col: '#fde047', r: 78, age: 0, dur: 0.25 }); fxRing(k.x, k.y, '#facc15', 130, 0.34); inR.forEach(function(e) { if (Math.hypot(e.x - k.x, e.y - k.y) <= 145) hitMob(e, k.damage, false, 0.8, false); }); }
        else game.projs.push({ x: k.x + Math.cos(k.atkA) * 34, y: k.y - 54, tgt: tgt, spd: k.mode === 'star_bomb' ? 480 : 700, dmg: k.damage, mode: k.mode, pr: 0, ang: k.atkA });
      }
    } else { k.aim = null; }

    if (game.wave !== k.lastWaveSpoken) {
      k.lastWaveSpoken = game.wave;
      rajaBicara(game.wave >= game.totalWaves ? '👑 BOS TIBA! Siapkan semua pasukan!' : ('⚔️ Gelombang ' + game.wave + ' datang! Tetap waspada!'), game.wave >= game.totalWaves ? 'danger' : 'info', 3.6, true);
    } else if (game.bossOut && !k.bossWarned) {
      k.bossWarned = true; rajaBicara('🚨 Hadang Bosnya! Upgrade prajuritmu!', 'danger', 4.0, true);
    } else if (k.lastWarnCd <= 0 && k.msgTimer <= 0) {
      var heroKritis = game.towers.some(function(tw) { return tw.hp / tw.maxHp <= 0.4; });
      if (musuhMendekat) { rajaBicara('⚠️ Musuh mendekati benteng!', 'warn', 3.0); k.lastWarnCd = 5.5; }
      else if (heroKritis) { rajaBicara('💚 Prajuritmu terluka! Upgrade sekarang!', 'warn', 3.0); k.lastWarnCd = 6.5; }
      else if (game.coins.length >= 4) { rajaBicara('🪙 Koin berserakan! Cepat pungut!', 'cheer', 2.8); k.lastWarnCd = 6.5; }
      else if (!game.towers.length) { rajaBicara('🎯 Klik pad biru & jawab soal untuk bangun Hero!', 'info', 3.2); k.lastWarnCd = 7.0; }
      else if (game.enemies.length > 0 && Math.random() < 0.015) {
        var komentar = ['🔥 Pertahanan bagus! Teruskan!', '🛡️ Jaga barisan depan!', '⭐ Kumpulkan koin untuk buka tower baru!'];
        rajaBicara(komentar[rand(0, komentar.length - 1)], 'cheer', 2.8); k.lastWarnCd = 8.0;
      }
    }
  }

  /* ==================== 8. ENGINE PERTARUNGAN 8 ARENA ==================== */
  function mulaiArena(lvl) {
    var maxLvl = Math.max(1, (state.profil && Number(state.profil.level)) || 1);
    if (lvl > maxLvl) { klikArenaTerkunci(lvl); return; }
    if (apakahArenaPerluBayar(lvl)) { bukaModalBayarArena(lvl); return; }
    unlockAudio();
    tutupLayarGameOver();
    if (game.raf) cancelAnimationFrame(game.raf);
    var cfg = ARENAS[lvl] || ARENAS[1];

    Object.assign(game, {
      running: true, paused: false, manPause: false, speed: 1, lvl: cfg.level,
      hp: 10, maxHp: 10, gold: 100, mana: 65, wave: 1, score: 0, coinsReward: 0,
      combo: 0, maxCombo: 0, bMat: 0, bFig: 0, bLog: 0,
      skOpen: { meteor: false, freeze: false, ult: false },
      towers: [], enemies: [], projs: [], eProjs: [], coins: [], meteors: [], blasts: [],
      rings: [], slashes: [], parts: [], floats: [], queue: [], waveT: 0, clock: 0,
      bossOut: false, bossWait: false, uMat: [], uFig: [], uLog: []
    });
    state.mat = acak(state.mat); state.fig = acak(state.fig); state.log = acak(state.log);
    floatUI.anchor = null;

    game.pads = cfg.pads.map(function(p, i) {
      return { id: i, x: p.x * LW, y: p.y * LH, nx: p.x, ny: p.y, blocked: p.blocked, unlocked: p.unlocked, obsName: p.obsName, golden: false, tower: null, q: ambilSoal('mat') };
    });

    $('hud-commander-name').innerText = '👑 ' + ambilNamaRajaPlayer();
    $('boss-hp-wrap').classList.add('hidden');
    $('floating-popover').classList.add('hidden');
    $('modal-logika').classList.add('hidden');
    $('btn-speed').innerText = 'x1';
    $('btn-speed').classList.remove('active-toggle');
    $('btn-pause').innerText = '⏸️';

    tampilkanLayar('game-screen');
    canvas = $('game-canvas'); ctx = canvas.getContext('2d');
    miniCanvas = $('minimap-canvas'); miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;

    var st = $('moba-stage-frame');
    var gerak = function(ev) {
      if (!game.running) return;
      var pt = koordinatLayarKeGame(ev);
      pointer.x = pt.x; pointer.y = pt.y; pointer.active = true;
    };
    st.onpointermove = gerak; st.ontouchmove = gerak;
    st.onpointerleave = function() { pointer.active = false; };
    canvas.onclick = function(ev) {
      if (!game.running) return;
      var pt = koordinatLayarKeGame(ev);
      pointer.x = pt.x; pointer.y = pt.y; pointer.active = true;
      for (var i = 0; i < game.pads.length; i++) {
        var p = game.pads[i];
        if (Math.hypot(pt.x - p.x, pt.y - p.y) <= 58) { klikPad(p); return; }
      }
    };

    resizeCanvas();
    buatKarakterRaja(cfg.level);
    initWeather(cfg.weatherType);
    mulaiBGM(cfg.bgmTrack);
    buatTags();
    startWave(1);
    updateHUD();
    toast('🪙 1 Tower aktif! Pungut koin monster (20/50/100 🪙) dengan kursor!');

    // Muat 3 sprite (2 minion + 1 bos) khusus arena ini lewat CDN agar RAM HP hemat
    muatSpriteArena(cfg.level);

    // Fallback Base64 hanya jika peta arena masih gagal dimuat lewat CDN setelah 2.5 detik
    var lvlAktif = cfg.level;
    setTimeout(function() {
      if (!game.running || game.lvl !== lvlAktif) return;
      var petaAda = state.arenaImgs[lvlAktif] && state.arenaImgs[lvlAktif].complete && state.arenaImgs[lvlAktif].naturalWidth;
      var bosAda = state.sprites[cfg.bosKey] && state.sprites[cfg.bosKey].complete && state.sprites[cfg.bosKey].naturalWidth;
      if ((!petaAda || !bosAda) && typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run.withSuccessHandler(function(res) {
          if (!res) return;
          if (res.mapUrl && !state.arenaImgs[res.level]) {
            var im = new Image();
            im.onload = function() { state.arenaImgs[res.level] = im; state.arenaUrls[res.level] = res.mapUrl; segarkanTampilanAset(); };
            im.src = res.mapUrl;
          }
          if (res.sprites) {
            Object.keys(res.sprites).forEach(function(k) {
              if (state.sprites[k]) return;
              var sp = new Image();
              sp.onload = function() { simpanAsetHasil(k, sp, res.sprites[k], false); };
              sp.src = res.sprites[k];
            });
          }
        }).withFailureHandler(function() {}).muatAsetSatuArena(lvlAktif);
      }
    }, 2500);

    game.lastT = performance.now();
    game.raf = requestAnimationFrame(loop);
  }

  function klikPad(p) { if (p.blocked) bukaSoalMelayangFigural(p); else if (!p.unlocked) bukaUnlockTower(p); else bukaSoalBenteng(p); }

  function startWave(w) {
    game.wave = w; game.queue = [];
    var cfg = ARENAS[game.lvl], lv = game.lvl;
    if (w < game.totalWaves) {
      var cnt = 3 + Math.min(10, lv * 2) + w * 2;
      for (var i = 0; i < cnt; i++) {
        var tk = (i % 3 === 2) || (w === 3 && i % 2 === 1) || (lv >= 4 && i % 4 === 1);
        game.queue.push({
          key: tk ? cfg.tankKey : cfg.fastKey, lane: i % cfg.lanes.length,
          hp: (tk ? (72 + w * 28 + lv * 22) : (36 + w * 16 + lv * 12)) * 4,
          spd: tk ? (26 + Math.min(12, lv * 1.6)) : (38 + Math.min(16, lv * 2)),
          dmg: Math.round((tk ? (42 + lv * 14) : (24 + lv * 9)) * (1 + (w - 1) * 0.26)),
          rng: tk ? 132 : 118, cd: tk ? 1.55 : 1.35, drop: tk ? 50 : 20, sz: tk ? 84 : 70, boss: false
        });
      }
      game.spawnT = 0.9; banner('⚔️ GELOMBANG ' + w + ' — ' + cfg.fastName.toUpperCase() + ' & ' + cfg.tankName.toUpperCase() + '!');
    } else {
      game.bossWait = true; mulaiBGM('boss'); sfxMob(true);
      banner('🚨 BOS ' + cfg.bosNama.toUpperCase() + ' (100 🪙) TIBA!');
      setTimeout(function() { if (game.running && game.bossWait) { game.bossWait = false; bukaModalBos(); } }, 1350);
    }
    updateHUD();
  }

  function spawnMob(s) {
    var pts = ARENAS[game.lvl].lanes[s.lane % ARENAS[game.lvl].lanes.length].map(function(p) { return { x: p[0] * LW, y: p[1] * LH }; });
    if (game.king && pts.length) pts[pts.length - 1] = { x: game.king.x, y: game.king.y };
    var e = {
      key: s.key, pts: pts, wp: s.wp || 1, x: s.sx != null ? s.sx : pts[0].x, y: s.sy != null ? s.sy : pts[0].y,
      hp: s.hp, maxHp: s.maxHp || s.hp, spd: s.spd, dmg: s.dmg, rng: s.rng, cd: s.cd, drop: s.drop, sz: s.sz,
      boss: !!s.boss, atkT: 0.85, atkA: 0, left: false, slow: 0, stun: s.stun || 0, frz: 0, flash: 0, split: !!s.split, ph: Math.random() * 6
    };
    game.enemies.push(e); return e;
  }

  function fxPart(x, y, c, n) { for (var i = 0; i < (n || 6); i++) { var a = Math.random() * 6.28, s = 70 + Math.random() * 120; game.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 45, r: 3.5 + Math.random() * 3.5, c: c, age: 0, dur: 0.44 }); } }
  function fxRing(x, y, c, r, d) { game.rings.push({ x: x, y: y, c: c, r: r, age: 0, dur: d || 0.4 }); }
  function fxText(x, y, t, c) { game.floats.push({ x: x + rand(-10, 10), y: y, t: t, c: c || '#fef08a', age: 0, dur: 0.85 }); }

  function sebarKoin(x, y, total) {
    var n = total >= 100 ? 10 : (total >= 50 ? 5 : (total >= 20 ? 4 : 2)), v = Math.floor(total / n), rem = total - v * n;
    for (var i = 0; i < n; i++) {
      var a = (6.28 * i) / n + (Math.random() - 0.5) * 0.5, sp = (total >= 100 ? 110 : 72) + Math.random() * 45;
      game.coins.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, z: 16, vz: 155 + Math.random() * 75, v: v + (i === 0 ? rem : 0), big: total >= 100, spin: Math.random() * 6, mag: false, b: 0 });
    }
  }

  function hitMob(e, dmg, ice, stun, fire, srcTower) {
    var d = dmg, st = stun || 0;
    if (e.key === 'boss_magma' || e.key === 'boss_kraken') { if (fire) d *= 0.75; if (ice) d *= 1.25; }
    if ((e.key === 'boss_firaun' || e.key === 'boss_jamur') && fire) d *= 1.30;
    if (e.key === 'boss_permen' && ice) d *= 1.25;
    if (e.key === 'boss_garuda' && ice) { d *= 1.25; e.slow = Math.max(e.slow, 4); }
    if (e.key === 'boss_jam') {
      st = 0; // Kronos kebal Stun
      if (srcTower && srcTower.type === 'tinkerer') d *= 1.25;
    }
    if (e.key === 'boss_galaksi' && (Math.floor(game.clock / 6) % 2 === 1) && dmg < 120) { d *= 0.6; fxText(e.x, e.y - 95, '🛡️ Nebula!', '#c084fc'); }
    if (e.key === 'boss_kristal' && srcTower && game.towers.indexOf(srcTower) !== -1 && Math.random() < 0.35) {
      fxText(srcTower.x, srcTower.y - 98, '💎 Pantul!', '#e879f9');
      hitHero(srcTower, Math.max(6, Math.round(d * 0.15)), 'Pantulan Kristal');
    }

    e.hp -= d; e.flash = 0.15;
    if (ice) e.slow = Math.max(e.slow, 2.8);
    if (st) e.stun = Math.max(e.stun, st);
    sfxMob(e.boss); fxText(e.x, e.y - e.sz * 0.7, (ice ? '❄️-' : '-') + Math.round(d), ice ? '#67e8f9' : '#fef08a');
    fxPart(e.x, e.y - 20, ice ? '#67e8f9' : '#facc15', 5);

    if (e.boss && !e.split && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      if (e.key === 'boss_slime') {
        e.split = true; toast('🟢 Raja Slime membelah 1× jadi 3 Mini-Slime!'); fxRing(e.x, e.y, '#4ade80', 110, 0.5);
        for (var k = 0; k < 3; k++) spawnMob({ key:'mini_slime', lane:0, wp:e.wp, sx:e.x-22+k*22, sy:e.y+(k-1)*18, hp:120, spd:42, dmg:22, rng:96, cd:1.6, drop:10, sz:48, split:true });
      } else if (e.key === 'boss_firaun') {
        e.split = true; toast('🏺 Raja Firaun memanggil 2 Prajurit Anubis!'); fxRing(e.x, e.y, '#10b981', 120, 0.5);
        for (var j = 0; j < 2; j++) spawnMob({ key:'enemy_piramida_anubis', lane:0, wp:e.wp, sx:e.x-24+j*48, sy:e.y+(j?16:-16), hp:380, spd:30, dmg:58, rng:122, cd:1.5, drop:50, sz:78, split:true });
      } else if (e.key === 'boss_kristal') {
        e.split = true; toast('💎 Kaisar Naga Kristal memanggil 2 Naga Kristal Mini!'); fxRing(e.x, e.y, '#e879f9', 135, 0.5);
        for (var c2 = 0; c2 < 2; c2++) spawnMob({ key:'enemy_kristal_imp', lane:0, wp:e.wp, sx:e.x-26+c2*52, sy:e.y+(c2?18:-18), hp:440, spd:48, dmg:64, rng:120, cd:1.3, drop:30, sz:72, split:true });
      }
    }
    if (e.boss) $('boss-hp-fill').style.width = Math.max(0, Math.round((e.hp / e.maxHp) * 100)) + '%';

    if (e.hp <= 0) {
      var idx = game.enemies.indexOf(e); if (idx !== -1) game.enemies.splice(idx, 1);
      fxRing(e.x, e.y, '#fef08a', e.boss ? 150 : 58, 0.35); fxPart(e.x, e.y - 16, '#facc15', e.boss ? 16 : 7);
      sebarKoin(e.x, e.y, e.drop); fxText(e.x, e.y - 42, '🪙 ' + e.drop + ' KOIN!', '#fde047');
      game.score += e.boss ? 400 : 35; game.mana = Math.min(game.maxMana, game.mana + (e.boss ? 35 : 7));
      if (e.boss) $('boss-hp-wrap').classList.add('hidden');
      updateHUD();
    }
  }

  function hitHero(tw, rawDmg, srcName, chain) {
    if (game.towers.indexOf(tw) === -1) return;
    var dmg = Math.max(5, Math.round(rawDmg * (1 - (tw.armor || 0))));
    tw.hp -= dmg; tw.flash = 0.2; tone(140, 0.1, 'sawtooth', 0.07, 0);
    fxText(tw.x, tw.y - 82, '💢-' + dmg, '#fb7185'); fxPart(tw.x, tw.y - 28, '#f43f5e', 5);
    if (tw.pad) updateTag(tw.pad);

    if (srcName === 'Raja Kraken Gurita' && tw.hp > 0) {
      if (!tw.origRng) tw.origRng = tw.range; tw.inkT = 3.5; tw.range = Math.round(tw.origRng * 0.68);
      fxText(tw.x, tw.y - 102, '🦑 Tinta!', '#d8b4fe');
    } else if (srcName === 'Garuda Petir Raksasa' && !chain) {
      var o = game.towers.find(function(x) { return x !== tw && Math.hypot(x.x - tw.x, x.y - tw.y) <= 320; });
      if (o) { fxText(o.x, o.y - 102, '⚡ Berantai!', '#67e8f9'); hitHero(o, Math.round(rawDmg * 0.6), 'Petir', true); }
    } else if (srcName === 'Raja Kue & Cupcake' && tw.hp > 0) {
      tw.stickyT = 3.5; fxText(tw.x, tw.y - 102, '🍬 Lengket!', '#f472b6');
    } else if (srcName === 'Raja Jam Waktu Kronos' && tw.hp > 0) {
      tw.timeFrz = 2.5; fxText(tw.x, tw.y - 102, '⏳ Beku Waktu!', '#67e8f9');
    }

    if (tw.hp <= 0) {
      game.towers.splice(game.towers.indexOf(tw), 1);
      tone(190, 0.22, 'sawtooth', 0.14, 0); tone(110, 0.35, 'triangle', 0.15, 0.16);
      fxRing(tw.x, tw.y, '#ef4444', 110, 0.5); fxText(tw.x, tw.y - 66, '💀 MUSNAH!', '#f43f5e');
      if (tw.pad) { tw.pad.tower = null; tw.pad.q = ambilSoal('mat'); updateTag(tw.pad); if (floatUI.anchor && floatUI.anchor.pad === tw.pad) tutupSoalMelayang(); }
      toast('💀 ' + HERO_DEFS[tw.type].nama + ' MUSNAH! Rajin upgrade Hero agar kebal!');
    }
  }

  function pakaiSkillMOBA(j) {
    if (!game.running || game.paused) return;
    if (!game.skOpen[j]) {
      if (game.gold < HARGA_ULTI) { sfxBad(); toast('🔒 Butuh ' + HARGA_ULTI + ' 🪙 untuk membuka Ulti ini!'); return; }
      game.gold -= HARGA_ULTI; game.skOpen[j] = true; sfxUlt(); updateHUD();
      toast('🔓 Ulti TERBUKA! Klik lagi untuk melancarkan jurus!'); return;
    }
    var cost = { meteor: 35, freeze: 40, ult: 50 }[j];
    if (game.mana < cost) { sfxBad(); toast('🧪 Mana belum cukup (' + cost + ')!'); return; }
    game.mana -= cost; sfxUlt();

    if (j === 'meteor') {
      sfxHero('pyro');
      (game.enemies.length ? game.enemies.slice() : [null]).forEach(function(e, i) {
        var tx = e ? e.x : LW * 0.5, ty = e ? e.y : LH * 0.5, sx0 = tx - 240 - rand(0, 80), sy0 = -90 - rand(0, 70);
        game.meteors.push({ x: sx0, y: sy0, sx: sx0, sy: sy0, tx: tx, ty: ty, tgt: e, dl: i * 0.08, age: 0, dur: 0.52 });
      });
      toast('☄️ HUJAN METEOR menghantam setiap monster!');
    } else if (j === 'freeze') {
      sfxHero('frost'); tone(1568, 0.2, 'sine', 0.12, 0);
      game.enemies.slice().forEach(function(e) { e.frz = 5; e.stun = Math.max(e.stun, 5); fxRing(e.x, e.y, '#67e8f9', 95, 0.5); hitMob(e, 95, true, 5, false); });
      toast('❄️ BEKU 5 DETIK! Seluruh monster membeku!');
    } else {
      sfxHero('guardian'); sfxBoom(); game.shakeT = 0.5; game.shakeP = 10;
      if (game.king && game.king.hitsLeft < game.king.maxHits) { game.king.hitsLeft++; game.hp = game.king.hitsLeft; }
      game.towers.forEach(function(tw) { tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.35)); fxText(tw.x, tw.y - 80, '💚 Pulih!', '#6ee7b7'); if (tw.pad) updateTag(tw.pad); });
      (game.enemies.length ? game.enemies.slice() : [null]).forEach(function(e, i) {
        game.blasts.push({ x: e ? e.x : LW * 0.5, y: e ? e.y : LH * 0.55, tgt: e, dl: i * 0.06, age: 0, dur: 0.88, done: false });
      });
      toast('🌋 LEDAKAN TANAH meledakkan seluruh monster!');
    }
    updateHUD();
  }

  function loop(now) {
    if (!game.running) return;
    var rdt = Math.min((now - game.lastT) / 1000, 0.08); game.lastT = now;
    var dt = game.paused ? 0 : rdt * game.speed, cfg = ARENAS[game.lvl];

    updateWeather(rdt * 0.9, cfg.weatherType);
    for (var ci = game.coins.length - 1; ci >= 0; ci--) {
      var c = game.coins[ci]; c.spin += rdt * 7;
      if (c.z > 0 || c.vz > 0) {
        c.vz -= 520 * rdt; c.z += c.vz * rdt;
        c.x = Math.max(40, Math.min(LW - 40, c.x + c.vx * rdt));
        c.y = Math.max(70, Math.min(LH - 70, c.y + c.vy * rdt));
        if (c.z <= 0) { c.z = 0; if (c.b < 1 && Math.abs(c.vz) > 80) { c.vz = Math.abs(c.vz) * 0.4; c.vx *= 0.45; c.vy *= 0.45; c.b++; } else c.vz = c.vx = c.vy = 0; }
      }
      if (pointer.active) {
        var dx = pointer.x - c.x, dy = pointer.y - (c.y - c.z), d = Math.hypot(dx, dy);
        if (d < 145) c.mag = true;
        if (c.mag) {
          if (d < 38) { game.gold += c.v; game.coinsReward += Math.max(1, Math.round(c.v / 5)); game.score += c.v; sfxCoin(); fxText(c.x, c.y - 24, '+' + c.v + ' 🪙', '#fde047'); game.coins.splice(ci, 1); updateHUD(); continue; }
          c.x += (dx / d) * 760 * rdt; c.y += (dy / d) * 760 * rdt; c.z = Math.max(0, c.z - 60 * rdt);
        }
      }
    }

    if (!game.paused) {
      game.clock += dt; game.mana = Math.min(game.maxMana, game.mana + dt * 2.6);
      if (game.shakeT > 0) game.shakeT = Math.max(0, game.shakeT - dt);

      if (game.queue.length) {
        if ((game.spawnT -= dt) <= 0) { spawnMob(game.queue.shift()); game.spawnT = Math.max(1.2, 2.3 - game.lvl * 0.16); }
      } else if (!game.enemies.length && !game.bossWait && !game.meteors.length && !game.blasts.length) {
        if (game.wave < game.totalWaves) { if ((game.waveT += dt) >= 2.0) { game.waveT = 0; startWave(game.wave + 1); } }
        else if (game.bossOut) { game.coins.forEach(function(c) { game.gold += c.v; game.coinsReward += Math.max(1, Math.round(c.v / 5)); }); game.coins = []; akhiri(true); return; }
      }

      for (var i = game.enemies.length - 1; i >= 0; i--) {
        var e = game.enemies[i];
        if (e.flash > 0) e.flash -= dt; if (e.atkA > 0) e.atkA = Math.max(0, e.atkA - dt * 4);
        if (e.frz > 0) { e.frz = Math.max(0, e.frz - dt); if (!e.frz) fxPart(e.x, e.y - 24, '#bae6fd', 6); }
        if (e.stun > 0) { e.stun -= dt; continue; }

        if ((e.atkT -= dt) <= 0 && game.towers.length) {
          var near = null, md = e.rng;
          game.towers.forEach(function(tw) { var dist = Math.hypot(tw.x - e.x, tw.y - e.y); if (dist <= md) { md = dist; near = tw; } });
          if (near) {
            e.atkT = e.cd; e.atkA = 1; sfxMob(e.boss);
            if (e.boss) { game.eProjs.push({ x: e.x, y: e.y - 46, tgt: near, dmg: e.dmg, col: '#ef4444', src: cfg.bosNama }); fxRing(e.x, e.y, '#ef4444', 90, 0.3); }
            else { game.slashes.push({ x: near.x, y: near.y - 30, ang: Math.atan2(near.y - e.y, near.x - e.x), col: '#ef4444', r: 44, age: 0, dur: 0.22 }); hitHero(near, e.dmg, 'Monster'); }
          }
        }
        if (e.key === 'boss_jamur' && e.hp > 0 && e.hp < e.maxHp) {
          e.regenT = (e.regenT || 0) + dt;
          if (e.regenT >= 6) {
            e.regenT = 0;
            var healAmt = Math.round(e.maxHp * 0.06);
            e.hp = Math.min(e.maxHp, e.hp + healAmt);
            fxRing(e.x, e.y, '#2dd4bf', 100, 0.45);
            fxText(e.x, e.y - 96, '🍄 +' + healAmt + ' HP!', '#5eead4');
            $('boss-hp-fill').style.width = Math.max(0, Math.round((e.hp / e.maxHp) * 100)) + '%';
          }
        }
        var sp = e.spd * (e.slow > 0 ? ((e.key === 'boss_golem' || e.key === 'boss_kristal') ? 0.88 : 0.55) : 1); if (e.slow > 0) e.slow -= dt;
        var wp = e.pts[e.wp];
        if (!wp) continue;
        var ex = wp.x - e.x, ey = wp.y - e.y, ed = Math.hypot(ex, ey);
        if (ed < 8) e.wp++; else { e.x += (ex / ed) * sp * dt; e.y += (ey / ed) * sp * dt; e.left = ex < -2; e.ph += dt * 8.5; }
      }

      updateKarakterRaja(dt);
      if (!game.running) return;

      game.towers.forEach(function(tw) {
        if (tw.lunge > 0) tw.lunge = Math.max(0, tw.lunge - dt * 2.6);
        if (tw.flash > 0) tw.flash -= dt;
        if (tw.stickyT > 0) tw.stickyT = Math.max(0, tw.stickyT - dt);
        if (tw.timeFrz > 0) { tw.timeFrz = Math.max(0, tw.timeFrz - dt); return; }
        if (tw.t > 0) tw.t -= dt * (tw.stickyT > 0 ? 0.65 : 1);
        if (tw.inkT > 0 && (tw.inkT = Math.max(0, tw.inkT - dt)) === 0 && tw.origRng) tw.range = tw.origRng;
        var inR = game.enemies.filter(function(e) { return Math.hypot(e.x - tw.hx, e.y - tw.hy) <= tw.range; });
        if (inR.length) {
          var tgt = inR[0], ang = Math.atan2(tgt.y - tw.hy, tgt.x - tw.hx), dh = Math.hypot(tgt.x - tw.hx, tgt.y - tw.hy) || 1;
          tw.left = tgt.x < tw.x; tw.aim = Math.atan2(tgt.y - tw.y, tgt.x - tw.x);
          var gx = tw.hx + Math.cos(ang) * Math.min(tw.reach, Math.max(12, dh * (tw.type === 'guardian' ? 0.8 : 0.3)));
          var gy = tw.hy + Math.sin(ang) * Math.min(tw.reach, Math.max(12, dh * (tw.type === 'guardian' ? 0.8 : 0.3)));
          var mdx = gx - tw.x, mdy = gy - tw.y, md = Math.hypot(mdx, mdy);
          if (md > 5) { var mv = Math.min(md, tw.spd * dt); tw.x += (mdx / md) * mv; tw.y += (mdy / md) * mv; tw.walk += dt * 14; tw.mov = true; } else tw.mov = false;
          if (tw.t <= 0) {
            tw.t = tw.cd; tw.lunge = 1; tw.atkA = tw.aim; sfxHero(tw.type);
            if (tw.mode === 'aoe_fire') { sfxBoom(); fxRing(tw.x, tw.y, '#f97316', tw.range * 0.88, 0.4); inR.forEach(function(e) { hitMob(e, tw.damage, false, 0, true, tw); }); }
            else if (tw.mode === 'aoe_stun') { game.slashes.push({ x: tw.x + Math.cos(tw.atkA) * 32, y: tw.y - 34, ang: tw.atkA, col: '#fde047', r: 64, age: 0, dur: 0.24 }); fxRing(tw.x, tw.y, '#facc15', 105, 0.32); game.enemies.slice().forEach(function(e) { if (Math.hypot(e.x - tw.x, e.y - tw.y) <= 115) hitMob(e, tw.damage, false, 0.7, false, tw); }); }
            else { tone(560, 0.06, 'triangle', 0.06, 0); game.projs.push({ x: tw.x + Math.cos(tw.atkA) * 26, y: tw.y - 42, tgt: tgt, spd: tw.mode === 'star_bomb' ? 470 : 680, dmg: tw.damage, mode: tw.mode, pr: 0, ang: tw.atkA, srcTw: tw }); }
          }
        } else {
          tw.aim = null; var hx = tw.hx - tw.x, hy = tw.hy - tw.y, hd = Math.hypot(hx, hy);
          if (hd > 4) { var stp = Math.min(hd, tw.spd * 0.75 * dt); tw.x += (hx / hd) * stp; tw.y += (hy / hd) * stp; tw.left = hx < -1; tw.walk += dt * 10; tw.mov = true; } else { tw.x = tw.hx; tw.y = tw.hy; tw.mov = false; }
        }
      });

      for (var p = game.projs.length - 1; p >= 0; p--) {
        var pr = game.projs[p]; if (game.enemies.indexOf(pr.tgt) === -1) { game.projs.splice(p, 1); continue; }
        var px = pr.tgt.x - pr.x, py = (pr.tgt.y - 26) - pr.y, pd = Math.hypot(px, py); pr.ang = Math.atan2(py, px);
        if (pd < 22) {
          if (pr.mode === 'star_bomb') { sfxBoom(); fxRing(pr.tgt.x, pr.tgt.y, '#facc15', 110, 0.36); game.enemies.slice().forEach(function(e) { if (Math.hypot(e.x - pr.tgt.x, e.y - pr.tgt.y) <= 110) hitMob(e, pr.dmg, false, 0, false, pr.srcTw); }); }
          else hitMob(pr.tgt, pr.dmg, true, 0, false, pr.srcTw);
          game.projs.splice(p, 1);
        } else { pr.x += (px / pd) * pr.spd * dt; pr.y += (py / pd) * pr.spd * dt; pr.pr = Math.min(1, pr.pr + dt * 2.5); }
      }
      for (var ep = game.eProjs.length - 1; ep >= 0; ep--) {
        var bp = game.eProjs[ep]; if (game.towers.indexOf(bp.tgt) === -1) { game.eProjs.splice(ep, 1); continue; }
        var bx = bp.tgt.x - bp.x, by = (bp.tgt.y - 30) - bp.y, bd = Math.hypot(bx, by);
        if (bd < 22) { fxRing(bp.tgt.x, bp.tgt.y, bp.col, 65, 0.3); hitHero(bp.tgt, bp.dmg, bp.src); game.eProjs.splice(ep, 1); }
        else { bp.x += (bx / bd) * 365 * dt; bp.y += (by / bd) * 365 * dt; }
      }
      for (var m = game.meteors.length - 1; m >= 0; m--) {
        var mt = game.meteors[m]; if (mt.dl > 0) { mt.dl -= dt; continue; }
        if (mt.tgt && game.enemies.indexOf(mt.tgt) !== -1) { mt.tx = mt.tgt.x; mt.ty = mt.tgt.y; }
        var prm = Math.min(1, (mt.age += dt) / mt.dur); mt.x = mt.sx + (mt.tx - mt.sx) * prm * prm; mt.y = mt.sy + (mt.ty - mt.sy) * prm * prm;
        if (prm >= 1) {
          sfxBoom(); game.shakeT = 0.22; game.shakeP = 7; fxRing(mt.tx, mt.ty, '#f97316', 115, 0.45); fxPart(mt.tx, mt.ty - 14, '#fb923c', 12);
          if (mt.tgt && game.enemies.indexOf(mt.tgt) !== -1) hitMob(mt.tgt, 210, false, 0.5, true);
          game.meteors.splice(m, 1);
        }
      }
      for (var g = game.blasts.length - 1; g >= 0; g--) {
        var gb = game.blasts[g]; if (gb.dl > 0) { gb.dl -= dt; continue; }
        if (!gb.done && gb.tgt && game.enemies.indexOf(gb.tgt) !== -1) { gb.x = gb.tgt.x; gb.y = gb.tgt.y; }
        if ((gb.age += dt) >= 0.26 && !gb.done) {
          gb.done = true; sfxBoom(); fxRing(gb.x, gb.y, '#f43f5e', 128, 0.46); fxPart(gb.x, gb.y - 12, '#f97316', 14);
          if (gb.tgt && game.enemies.indexOf(gb.tgt) !== -1) hitMob(gb.tgt, 240, false, 1.4, true);
        }
        if (gb.age >= gb.dur) game.blasts.splice(g, 1);
      }

      [game.rings, game.slashes, game.parts, game.floats].forEach(function(arr, idx) {
        for (var k = arr.length - 1; k >= 0; k--) {
          arr[k].age += dt;
          if (idx === 2) { arr[k].vy += 290 * dt; arr[k].x += arr[k].vx * dt; arr[k].y += arr[k].vy * dt; }
          if (idx === 3) arr[k].y -= 42 * dt;
          if (arr[k].age >= arr[k].dur) arr.splice(k, 1);
        }
      });
      updateManaUI();
    }

    renderCanvas(); renderMini();
    game.raf = requestAnimationFrame(loop);
  }

  /* ==================== 9. RENDER 2.5D HD + CUACA + RAJA ==================== */
  function initWeather(t) { game.weather = []; for (var i = 0; i < 48; i++) game.weather.push(mkW(t, true)); }
  function mkW(t, rnd) {
    if (t === 'underwater') return { x: Math.random() * LW, y: rnd ? Math.random() * LH : LH + 12, vx: rand(-12, 12), vy: -rand(32, 72), r: rand(3, 7), c: '#bae6fd', k: 'bub' };
    if (t === 'sandstorm')  return { x: rnd ? Math.random() * LW : -14, y: Math.random() * LH, vx: rand(130, 220), vy: rand(16, 36), r: rand(2, 4), c: '#fde68a', k: 'dot' };
    if (t === 'lava')       return { x: Math.random() * LW, y: rnd ? Math.random() * LH : LH + 12, vx: rand(-18, 22), vy: -rand(45, 95), r: rand(2, 5), c: '#fb923c', k: 'dot' };
    if (t === 'spores')     return { x: Math.random() * LW, y: rnd ? Math.random() * LH : LH + 12, vx: rand(-16, 16), vy: -rand(18, 46), r: rand(3, 6), c: ['#2dd4bf','#c084fc','#fde047'][rand(0,2)], k: 'dot' };
    if (t === 'candy')      return { x: Math.random() * LW, y: rnd ? Math.random() * LH : -12, vx: rand(-18, 28), vy: rand(28, 66), r: rand(3, 5), c: ['#f472b6','#facc15','#38bdf8','#4ade80','#fb923c'][rand(0,4)], k: 'dot' };
    if (t === 'clockwork')  return { x: Math.random() * LW, y: rnd ? Math.random() * LH : LH + 12, vx: rand(-22, 22), vy: -rand(24, 58), r: rand(2, 5), c: ['#fde047','#67e8f9','#f59e0b'][rand(0,2)], k: 'dot' };
    if (t === 'crystal')    return { x: Math.random() * LW, y: rnd ? Math.random() * LH : -12, vx: rand(-24, 24), vy: rand(24, 62), r: rand(3, 6), c: ['#e879f9','#38bdf8','#34d399'][rand(0,2)], k: 'dot' };
    return { x: Math.random() * LW, y: rnd ? Math.random() * LH : -12, vx: t === 'snow' ? -rand(25, 55) : rand(15, 55), vy: rand(28, 78), r: rand(2, 5), c: t === 'snow' ? '#fff' : (t === 'forest' ? '#4ade80' : (t === 'thunder' ? '#67e8f9' : '#fde047')), k: 'dot' };
  }
  function updateWeather(dt, t) {
    for (var i = 0; i < game.weather.length; i++) {
      var w = game.weather[i]; w.x += w.vx * dt; w.y += w.vy * dt;
      if (w.x < -20 || w.x > LW + 20 || w.y < -20 || w.y > LH + 20) game.weather[i] = mkW(t, false);
    }
  }

  function gambarSpriteProporsional(im, sz, offsetY) {
    var ratio = (im.naturalWidth || 1) / (im.naturalHeight || 1);
    var dw = ratio >= 1 ? sz : sz * ratio, dh = ratio >= 1 ? sz / ratio : sz;
    ctx.drawImage(im, -dw / 2, -dh + offsetY, dw, dh);
  }

  function renderCanvas() {
    var cfg = ARENAS[game.lvl], sc = unitScale;
    ctx.save();
    if (game.shakeT > 0) ctx.translate((Math.random() - 0.5) * game.shakeP, (Math.random() - 0.5) * game.shakeP);

    var bg = state.arenaImgs[cfg.level];
    if (bg && bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0, viewW, viewH);
    else { var g = ctx.createLinearGradient(0, 0, viewW, viewH); g.addColorStop(0, cfg.fallbackColors[0]); g.addColorStop(1, cfg.fallbackColors[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, viewH); }
    if (cfg.weatherType === 'thunder' && Math.sin(game.clock * 1.3) > 0.975) { ctx.fillStyle = 'rgba(186,230,253,.28)'; ctx.fillRect(0, 0, viewW, viewH); }

    game.pads.forEach(function(p) {
      var r = (p.blocked ? 30 : 25) * sc * (1 + Math.sin(game.clock * 4 + p.id) * 0.08);
      ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.scale(1, 0.58); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28);
      ctx.fillStyle = p.blocked ? 'rgba(168,85,247,.24)' : (!p.unlocked ? 'rgba(15,23,42,.55)' : (p.golden ? 'rgba(250,204,21,.34)' : 'rgba(56,189,248,.18)'));
      ctx.strokeStyle = p.blocked ? '#e879f9' : (!p.unlocked ? '#f59e0b' : (p.golden ? '#fde047' : '#38bdf8'));
      if (!p.blocked && !p.unlocked) ctx.setLineDash([6 * sc, 5 * sc]);
      ctx.fill(); ctx.lineWidth = 3 * sc; ctx.stroke(); ctx.restore();
      if (!p.blocked && !p.unlocked) { ctx.font = Math.round(18 * sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔒', sx(p.x), sy(p.y) + 6 * sc); }
    });

    game.blasts.forEach(function(gb) {
      if (gb.dl > 0) return; var px = sx(gb.x), py = sy(gb.y);
      ctx.save();
      if (!gb.done) {
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 4 * sc;
        for (var k = 0; k < 6; k++) { var a = k * 1.05; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * 44 * sc, py + Math.sin(a) * 26 * sc); ctx.stroke(); }
      } else {
        var p2 = (gb.age - 0.26) / (gb.dur - 0.26), al = Math.max(0, 1 - p2), h = 175 * sc;
        var gr = ctx.createLinearGradient(px, py, px, py - h);
        gr.addColorStop(0, 'rgba(254,240,138,' + al + ')'); gr.addColorStop(0.5, 'rgba(249,115,22,' + al + ')'); gr.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = gr; ctx.fillRect(px - 24 * sc, py - h, 48 * sc, h);
      }
      ctx.restore();
    });
    game.rings.forEach(function(rg) {
      var pr = rg.age / rg.dur; ctx.save(); ctx.translate(sx(rg.x), sy(rg.y)); ctx.scale(1, 0.6);
      ctx.beginPath(); ctx.arc(0, 0, (14 + pr * rg.r) * sc * 0.85, 0, 6.28); ctx.strokeStyle = rg.c; ctx.globalAlpha = 1 - pr; ctx.lineWidth = 5 * sc; ctx.stroke(); ctx.restore();
    });

    game.coins.forEach(function(c) {
      var px = sx(c.x), py = sy(c.y), rad = (c.big ? 13 : 10) * sc;
      ctx.save(); ctx.translate(px, py - c.z * sc - rad * 0.5); ctx.scale(Math.max(0.3, Math.abs(Math.cos(c.spin))), 1);
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.28); ctx.fill();
      ctx.lineWidth = 2 * sc; ctx.strokeStyle = '#92400e'; ctx.stroke(); ctx.restore();
    });

    var ents = game.towers.map(function(o) { return { k: 0, y: o.y, o: o }; }).concat(game.enemies.map(function(o) { return { k: 1, y: o.y, o: o }; }));
    ents.sort(function(a, b) { return a.y - b.y; });
    ents.forEach(function(it) { if (it.k === 0) drawHero(it.o); else drawMob(it.o); });

    gambarKarakterRaja();

    game.meteors.forEach(function(mt) {
      if (mt.dl > 0) return;
      ctx.save(); ctx.fillStyle = '#f97316'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(sx(mt.x), sy(mt.y), 16 * sc, 0, 6.28); ctx.fill(); ctx.restore();
    });
    game.slashes.forEach(function(sl) {
      var pr = sl.age / sl.dur; ctx.save(); ctx.translate(sx(sl.x), sy(sl.y)); ctx.rotate(sl.ang);
      ctx.globalAlpha = 1 - pr; ctx.strokeStyle = sl.col; ctx.lineWidth = 8 * sc; ctx.beginPath(); ctx.arc(0, 0, sl.r * sc, -0.9, 0.9); ctx.stroke(); ctx.restore();
    });
    game.projs.forEach(function(pr) {
      var ay = pr.mode === 'star_bomb' ? (-Math.sin(pr.pr * Math.PI) * 55 * sc) : 0;
      ctx.save(); ctx.translate(sx(pr.x), sy(pr.y) + ay);
      ctx.fillStyle = pr.mode === 'ice_arrow' ? '#67e8f9' : '#facc15'; ctx.beginPath(); ctx.arc(0, 0, (pr.mode === 'ice_arrow' ? 6 : 10) * sc, 0, 6.28); ctx.fill(); ctx.restore();
    });
    game.eProjs.forEach(function(ep) { ctx.fillStyle = ep.col; ctx.beginPath(); ctx.arc(sx(ep.x), sy(ep.y), 9 * sc, 0, 6.28); ctx.fill(); });
    game.parts.forEach(function(pt) { ctx.save(); ctx.globalAlpha = 1 - pt.age / pt.dur; ctx.fillStyle = pt.c; ctx.beginPath(); ctx.arc(sx(pt.x), sy(pt.y), pt.r * sc, 0, 6.28); ctx.fill(); ctx.restore(); });
    game.weather.forEach(function(w) {
      ctx.save(); ctx.globalAlpha = 0.65;
      if (w.k === 'bub') { ctx.strokeStyle = w.c; ctx.lineWidth = 1.5 * sc; ctx.beginPath(); ctx.arc(sx(w.x), sy(w.y), w.r * sc, 0, 6.28); ctx.stroke(); }
      else { ctx.fillStyle = w.c; ctx.beginPath(); ctx.arc(sx(w.x), sy(w.y), w.r * sc, 0, 6.28); ctx.fill(); }
      ctx.restore();
    });

    ctx.textAlign = 'center';
    game.floats.forEach(function(fl) {
      ctx.save(); ctx.globalAlpha = 1 - fl.age / fl.dur; ctx.font = '700 ' + Math.round(17 * sc) + 'px Fredoka,sans-serif';
      ctx.lineWidth = 3.5 * sc; ctx.strokeStyle = '#0f172a'; ctx.strokeText(fl.t, sx(fl.x), sy(fl.y)); ctx.fillStyle = fl.c; ctx.fillText(fl.t, sx(fl.x), sy(fl.y)); ctx.restore();
    });
    ctx.restore();
  }

  function drawHero(tw) {
    var def = HERO_DEFS[tw.type], im = state.sprites[def.sprite], sc = unitScale, sz = (82 + (tw.level - 1) * 10) * sc;
    var px = sx(tw.x), py = sy(tw.y), hop = (tw.mov ? Math.abs(Math.sin(tw.walk)) * 6 : 0) * sc;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(px, py + 4 * sc, sz * 0.34, sz * 0.14, 0, 0, 6.28); ctx.fill();
    ctx.translate(px, py + 4 * sc - hop); ctx.scale(tw.left ? -1 : 1, 1);
    if (im && im.complete && im.naturalWidth) gambarSpriteProporsional(im, sz, 6 * sc);
    else { ctx.font = Math.round(40 * sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(def.ikon, 0, -14 * sc); }
    ctx.restore();

    if (tw.flash > 0) {
      ctx.save(); ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath(); ctx.arc(px, py - sz * 0.45, sz * 0.38, 0, 6.28); ctx.fill(); ctx.restore();
    }
    if (tw.timeFrz > 0) {
      ctx.save(); ctx.strokeStyle = '#67e8f9'; ctx.fillStyle = 'rgba(56, 189, 248, 0.25)'; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.arc(px, py - sz * 0.45, sz * 0.46, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.restore();
    }

    if (tw.lunge > 0.02 || (tw.type === 'frost' && tw.aim !== null)) {
      var pr = 1 - tw.lunge, dir = tw.left ? -1 : 1, py2 = py - hop - sz * 0.44;
      ctx.save();
      if (tw.type === 'frost') { ctx.translate(px, py2); ctx.rotate(tw.lunge > 0.02 ? tw.atkA : tw.aim); ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 4 * sc; ctx.beginPath(); ctx.arc(14 * sc, 0, 20 * sc, -1, 1); ctx.stroke(); }
      else if (tw.type === 'guardian') { ctx.translate(px + dir * sz * 0.14, py2); ctx.scale(dir, 1); ctx.rotate(-1.9 + pr * 2.9); ctx.fillStyle = '#f8fafc'; ctx.fillRect(14 * sc, -3.5 * sc, 40 * sc, 7 * sc); }
      else if (tw.type === 'pyro') { ctx.translate(px + dir * sz * 0.14, py2); ctx.scale(dir, 1); ctx.rotate(-1.7 + Math.sin(pr * 2.6) * 2.4); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5 * sc; ctx.beginPath(); ctx.moveTo(4 * sc, 0); ctx.lineTo(44 * sc, 0); ctx.stroke(); ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(47 * sc, 0, 11 * sc, 0, 6.28); ctx.fill(); }
      ctx.restore();
    }

    var bw = 46 * sc, bh = 6 * sc, r = Math.max(0, tw.hp / tw.maxHp);
    ctx.fillStyle = 'rgba(15,23,42,.9)'; ctx.fillRect(px - bw / 2 - 1, py + 9 * sc, bw + 2, bh + 2);
    ctx.fillStyle = r > 0.5 ? '#22c55e' : (r > 0.25 ? '#facc15' : '#ef4444'); ctx.fillRect(px - bw / 2, py + 10 * sc, bw * r, bh);
  }

  function drawMob(e) {
    var kNorm = normKeyMusuh(e.key), im = state.sprites[kNorm], sc = unitScale, sz = (e.sz || 70) * sc;
    if (e._prevX === undefined) { e._prevX = e.x; e._facingLeft = false; }
    else {
      var dxMove = e.x - e._prevX;
      if (dxMove > 0.35) e._facingLeft = false; else if (dxMove < -0.35) e._facingLeft = true;
      e._prevX = e.x;
    }
    if (e.atKing && game.king) e._facingLeft = game.king.x < e.x;
    else if (e.atkA > 0 && game.towers.length) {
      var nearTw = null, minD = (e.rng || 130) + 35;
      for (var ti = 0; ti < game.towers.length; ti++) {
        var dTw = Math.hypot(game.towers[ti].x - e.x, game.towers[ti].y - e.y);
        if (dTw <= minD) { minD = dTw; nearTw = game.towers[ti]; }
      }
      if (nearTw) e._facingLeft = nearTw.x < e.x;
    }

    var spriteAsliKiri = apakahMusuhAsliHadapKiri(e.key);
    var scaleX = (e._facingLeft ? !spriteAsliKiri : spriteAsliKiri) ? -1 : 1;
    var lungeX = (e.atkA > 0 ? Math.sin(e.atkA * Math.PI) * 10 * sc : 0) * (e._facingLeft ? -1 : 1);
    var px = sx(e.x) + lungeX, py = sy(e.y), hop = e.frz > 0 ? 0 : Math.abs(Math.sin(e.ph || 0)) * 5 * sc;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.44)'; ctx.beginPath(); ctx.ellipse(px, py + 4 * sc, sz * 0.36, sz * 0.15, 0, 0, 6.28); ctx.fill();
    ctx.translate(px, py + 4 * sc - hop); ctx.scale(scaleX, 1);
    if (im && im.complete && im.naturalWidth) gambarSpriteProporsional(im, sz, 8 * sc);
    else { ctx.font = Math.round(sz * 0.55) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(e.boss ? '👑' : '👹', 0, -14 * sc); }
    ctx.restore();

    if (e.flash > 0) {
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.36)'; ctx.beginPath(); ctx.arc(px, py - sz * 0.45, sz * 0.38, 0, 6.28); ctx.fill(); ctx.restore();
    } else if (e.slow > 0 && e.frz <= 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(103,232,249,0.85)'; ctx.lineWidth = 2.5 * sc; ctx.beginPath(); ctx.ellipse(px, py + 2 * sc, sz * 0.4, sz * 0.16, 0, 0, 6.28); ctx.stroke(); ctx.restore();
    }
    if (e.frz > 0) {
      ctx.save(); ctx.fillStyle = 'rgba(125,211,252,.44)'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.5 * sc;
      ctx.fillRect(px - sz * 0.44, py - sz * 0.95, sz * 0.88, sz * 0.95); ctx.strokeRect(px - sz * 0.44, py - sz * 0.95, sz * 0.88, sz * 0.95);
      ctx.font = '700 ' + Math.round(13 * sc) + 'px Fredoka,sans-serif'; ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'center'; ctx.fillText('❄️ ' + e.frz.toFixed(1) + 's', px, py - sz - 12 * sc); ctx.restore();
    }
    if (e.key === 'boss_galaksi' && (Math.floor(game.clock / 6) % 2 === 1)) {
      ctx.save(); ctx.strokeStyle = '#c084fc'; ctx.fillStyle = 'rgba(168,85,247,.18)'; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.arc(px, py - sz * 0.48, sz * 0.56, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    var bw = (e.boss ? 78 : 44) * sc, bh = (e.boss ? 8 : 5) * sc, by = py - sz - 8 * sc;
    ctx.fillStyle = 'rgba(15,23,42,.85)'; ctx.fillRect(px - bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = e.boss ? '#f43f5e' : '#22c55e'; ctx.fillRect(px - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), bh);
  }

  function gambarGelembungRaja(k, px, by, sc) {
    if (!k.msg || k.msgTimer <= 0) return;
    ctx.save();
    ctx.font = '700 ' + Math.round(12 * sc) + 'px Fredoka,sans-serif';
    var padX = 10 * sc, tw = ctx.measureText(k.msg).width, bw = tw + padX * 2, bh = 24 * sc;
    var bx = Math.max(8, Math.min(viewW - bw - 8, px - bw / 2));
    var bTop = Math.max(8, by - bh - 22 * sc);
    var bgCol = k.msgType === 'danger' ? 'rgba(185,28,28,0.94)' : (k.msgType === 'warn' ? 'rgba(180,83,9,0.94)' : (k.msgType === 'cheer' ? 'rgba(6,95,70,0.94)' : 'rgba(15,23,42,0.92)'));
    var brCol = k.msgType === 'danger' ? '#fca5a5' : (k.msgType === 'warn' ? '#fde047' : (k.msgType === 'cheer' ? '#6ee7b7' : '#7dd3fc'));

    ctx.fillStyle = bgCol; ctx.strokeStyle = brCol; ctx.lineWidth = 2 * sc;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, bTop, bw, bh, 9 * sc); else ctx.rect(bx, bTop, bw, bh);
    ctx.fill(); ctx.stroke();

    var tipX = Math.max(bx + 10 * sc, Math.min(bx + bw - 10 * sc, px));
    ctx.beginPath(); ctx.moveTo(tipX - 5 * sc, bTop + bh); ctx.lineTo(tipX + 5 * sc, bTop + bh); ctx.lineTo(tipX, bTop + bh + 7 * sc); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(k.msg, bx + padX, bTop + bh / 2);
    ctx.restore();
  }

  function gambarKarakterRaja() {
    var k = game.king; if (!k || !ctx) return;
    var def = HERO_DEFS[k.type] || HERO_DEFS.guardian, im = state.sprites[def.sprite], sc = unitScale, sz = 122 * sc;
    var px = sx(k.x), py = sy(k.y);

    ctx.save(); ctx.translate(px, py + 4 * sc); ctx.scale(1, 0.56);
    ctx.beginPath(); ctx.arc(0, 0, 54 * sc * (1 + Math.sin(game.clock * 4) * 0.08), 0, 6.28);
    ctx.fillStyle = 'rgba(250,204,21,0.22)'; ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5 * sc; ctx.fill(); ctx.stroke(); ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.beginPath(); ctx.ellipse(px, py + 5 * sc, sz * 0.36, sz * 0.14, 0, 0, 6.28); ctx.fill();
    ctx.translate(px, py + 5 * sc - Math.sin(game.clock * 3) * 3 * sc); ctx.scale(k.left ? -1 : 1, 1);
    if (im && im.complete && im.naturalWidth) gambarSpriteProporsional(im, sz, 6 * sc);
    else { ctx.font = Math.round(58 * sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(def.ikon, 0, -18 * sc); }
    ctx.restore();

    if (k.flash > 0) {
      ctx.save(); ctx.fillStyle = 'rgba(239,68,68,0.38)'; ctx.beginPath(); ctx.arc(px, py - sz * 0.45, sz * 0.42, 0, 6.28); ctx.fill(); ctx.restore();
    }

    var bw = 88 * sc, bh = 9 * sc, by = py - sz - 10 * sc;
    var labelRaja = '👑 ' + ambilNamaRajaPlayer() + ' (' + k.hitsLeft + '/10)';
    ctx.save();
    ctx.font = '700 ' + Math.round(13 * sc) + 'px Fredoka,sans-serif'; ctx.textAlign = 'center';
    var teksW = ctx.measureText(labelRaja).width;
    var tx = Math.max(teksW / 2 + 8, Math.min(viewW - teksW / 2 - 8, px));
    ctx.lineWidth = 3.5 * sc; ctx.strokeStyle = '#0f172a'; ctx.strokeText(labelRaja, tx, by - 5 * sc);
    ctx.fillStyle = '#fde047'; ctx.fillText(labelRaja, tx, by - 5 * sc);
    ctx.fillStyle = 'rgba(15,23,42,0.92)'; ctx.fillRect(px - bw / 2 - 1, by - 1, bw + 2, bh + 2);
    var rHp = Math.max(0, k.hitsLeft / k.maxHits);
    ctx.fillStyle = rHp > 0.5 ? '#22c55e' : (rHp > 0.25 ? '#facc15' : '#ef4444');
    ctx.fillRect(px - bw / 2, by, bw * rHp, bh);
    ctx.restore();

    gambarGelembungRaja(k, px, by, sc);
  }

  function renderMini() {
    if (!miniCtx) return;
    var mw = miniCanvas.width, mh = miniCanvas.height, bg = state.arenaImgs[game.lvl];
    miniCtx.clearRect(0, 0, mw, mh);
    if (bg && bg.complete && bg.naturalWidth) miniCtx.drawImage(bg, 0, 0, mw, mh);
    else { miniCtx.fillStyle = '#0f172a'; miniCtx.fillRect(0, 0, mw, mh); }
    game.towers.forEach(function(tw) { miniCtx.fillStyle = '#38bdf8'; miniCtx.beginPath(); miniCtx.arc((tw.x / LW) * mw, (tw.y / LH) * mh, 3, 0, 6.28); miniCtx.fill(); });
    game.enemies.forEach(function(e) { miniCtx.fillStyle = e.boss ? '#facc15' : '#ef4444'; miniCtx.beginPath(); miniCtx.arc((e.x / LW) * mw, (e.y / LH) * mh, e.boss ? 4.2 : 2.5, 0, 6.28); miniCtx.fill(); });
  }

  /* ==================== 10. SOAL MELAYANG (MATEMATIKA, FIGURAL, BOS LOGIKA) ==================== */
  var WCOL = { merah:'#fb7185', pink:'#f472b6', biru:'#60a5fa', hijau:'#34d399', kuning:'#facc15', ungu:'#c084fc', oranye:'#fb923c' };
  function svgBentuk(lbl, sz, rot, lub) {
    var l = String(lbl || '').toLowerCase(), fill = '#60a5fa', st = lub ? '#fde047' : '#e2e8f0', ds = lub ? ' stroke-dasharray="6,4"' : '', el = '';
    for (var k in WCOL) if (l.indexOf(k) !== -1) fill = WCOL[k];
    if (lub) fill = '#0f172a';
    if (l.indexOf('segitiga siku') !== -1) el = '<polygon points="18,16 18,84 84,84" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    else if (l.indexOf('segitiga') !== -1) el = '<polygon points="50,12 88,84 12,84" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    else if (l.indexOf('lingkaran') !== -1) el = '<circle cx="50" cy="50" r="36" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    else if (l.indexOf('bintang') !== -1) el = '<polygon points="50,10 61,36 90,38 68,57 75,86 50,70 25,86 32,57 10,38 39,36" fill="'+fill+'" stroke="'+st+'" stroke-width="4.5"'+ds+'/>';
    else if (l.indexOf('hati') !== -1) el = '<path d="M50,84 C20,64 12,44 12,32 C12,18 24,12 35,12 C43,12 48,17 50,23 C52,17 57,12 65,12 C76,12 88,18 88,32 C88,44 80,64 50,84 Z" fill="'+fill+'" stroke="'+st+'" stroke-width="4.5"'+ds+'/>';
    else if (l.indexOf('panah') !== -1) el = '<polygon points="50,12 84,48 64,48 64,86 36,86 36,48 16,48" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    else if (l.indexOf('belah ketupat') !== -1) el = '<polygon points="50,10 86,50 50,90 14,50" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    else if (l.indexOf('persegi panjang') !== -1) el = '<rect x="10" y="26" width="80" height="48" rx="10" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    else el = '<rect x="16" y="16" width="68" height="68" rx="12" fill="'+fill+'" stroke="'+st+'" stroke-width="5"'+ds+'/>';
    return '<svg width="'+(sz||64)+'" height="'+(sz||64)+'" viewBox="0 0 100 100"><g transform="rotate('+(Number(rot)||0)+' 50 50)">'+el+'</g></svg>';
  }

  function ambilSoal(jenis) {
    if (jenis === 'mat' && !state.mat.length) state.mat = buatSoalLokal().mat;
    if (jenis === 'fig' && !state.fig.length) state.fig = buatSoalLokal().fig;
    if (jenis === 'log' && !state.log.length) return { id:'L0', aturan:'Bos selalu memilih gerbang Segitiga!', gerbangA:'Segitiga Hijau', gerbangB:'Lingkaran Biru', gerbangC:'Persegi Merah', jawaban:'A', penjelasan:'Gerbang A Segitiga!' };
    var src = state[jenis], used = game['u' + jenis[0].toUpperCase() + jenis.slice(1)];
    var pool = src.filter(function(x) { return used.indexOf(x.id) === -1; });
    if (!pool.length) { used.length = 0; state[jenis] = acak(src); pool = state[jenis]; }
    var q = pool[rand(0, pool.length - 1)]; used.push(q.id); return q;
  }

  function buatTags() {
    var ly = $('floating-world-layer'); ly.innerHTML = '';
    game.pads.forEach(function(p) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pad-float-tag';
      b.onclick = function(ev) { ev.stopPropagation(); if (game.running) klikPad(p); };
      ly.appendChild(b); p.el = b; updateTag(p);
    });
    posTags();
  }
  function posTags() {
    game.pads.forEach(function(p) { if (p.el) { p.el.style.left = (p.nx * viewW) + 'px'; p.el.style.top = (p.ny * viewH - (p.tower ? 86 : 24) * unitScale) + 'px'; } });
  }
  function updateTag(p) {
    var el = p.el; if (!el) return;
    el.className = 'pad-float-tag';
    if (p.blocked) { el.classList.add('tag-obstacle'); el.innerText = '🧩 ' + p.obsName; }
    else if (!p.unlocked) { el.classList.add('tag-locked'); el.innerText = '🔒 Tower (' + HARGA_TOWER + ' 🪙)'; }
    else if (p.tower) {
      var tw = p.tower, ic = HERO_DEFS[tw.type].ikon;
      if (tw.hp / tw.maxHp <= 0.45) { el.classList.add('tag-danger'); el.innerText = (tw.level < 3 ? '⚠️ UPGRADE ' : '💚 PULIH ') + ic; }
      else { el.classList.add('tag-tower'); el.innerText = ic + ' Lv.' + tw.level + (tw.level < 3 ? ' ⬆️' : ' ★'); }
    } else {
      if (p.golden) el.classList.add('tag-golden');
      var st = ['Soal Cerita','Deret Angka','Timbangan','Aljabar Dini'].indexOf(p.q.kategori) !== -1;
      el.innerText = (p.golden ? '✨ ' : '') + (st ? ('🎯 ' + p.q.kategori) : ('🎯 = ' + p.q.targetAngka));
    }
    posTags();
  }

  function posPop(nx, ny) {
    var pop = $('floating-popover'), px = nx * viewW, py = ny * viewH, pw = pop.offsetWidth || 330, ph = pop.offsetHeight || 240;
    var left = Math.max(8, Math.min(viewW - pw - 8, px - pw / 2)), top = py - ph - 20;
    if (top < 8) top = Math.max(8, Math.min(viewH - ph - 8, py + 22));
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  function tutupSoalMelayang() { $('floating-popover').classList.add('hidden'); floatUI.anchor = null; game.paused = game.manPause; }

  function bukaUnlockTower(pad) {
    game.paused = true; floatUI.anchor = { pad: pad, mode: 'unlock' };
    var ok = game.gold >= HARGA_TOWER, pop = $('floating-popover');
    pop.innerHTML = '<div class="fp-header"><span class="fp-badge">🔒 Buka Tower Hero</span><button class="fp-close" onclick="tutupSoalMelayang()">✖</button></div><div class="fp-unlock-box"><p class="fp-unlock-desc">Bayar <strong>' + HARGA_TOWER + ' 🪙</strong> untuk membuka slot Tower Hero ini!</p><button class="btn-fp-unlock" ' + (ok ? '' : 'disabled') + ' onclick="eksekusiBukaTowerSlot()">🔓 BUKA (' + HARGA_TOWER + ' 🪙)</button></div>';
    pop.classList.remove('hidden'); posPop(pad.nx, pad.ny - 0.03);
  }
  function eksekusiBukaTowerSlot() {
    var pad = floatUI.anchor && floatUI.anchor.pad; if (!pad || game.gold < HARGA_TOWER) return;
    game.gold -= HARGA_TOWER; pad.unlocked = true; sfxOk(); fxRing(pad.x, pad.y, '#fde047', 95, 0.4); updateTag(pad); updateHUD(); bukaSoalBenteng(pad);
  }

  function bukaSoalBenteng(pad) {
    game.paused = true;
    var up = !!pad.tower, heal = up && pad.tower.level >= 3;
    if (heal && pad.tower.hp >= pad.tower.maxHp) { toast('🌟 Hero sudah Lv.3 & HP penuh!'); tutupSoalMelayang(); return; }
    floatUI.anchor = { pad: pad, mode: heal ? 'heal' : (up ? 'upgrade' : 'build') };
    renderMatCard(pad, pad.q || ambilSoal('mat'), up, heal);
  }

  function renderMatCard(pad, q, up, heal) {
    var pop = $('floating-popover'), st = ['Soal Cerita','Deret Angka','Timbangan','Aljabar Dini'].indexOf(q.kategori) !== -1;
    var def = up ? HERO_DEFS[pad.tower.type] : HERO_DEFS[floatUI.hero];
    var hrg = heal ? 50 : (up ? (100 + (pad.tower.level - 1) * 50) : def.harga);
    var strip = up ? '' : ('<div class="fp-hero-strip">' + ['pyro','guardian','frost','tinkerer'].map(function(k) {
      var h = HERO_DEFS[k], u = state.spriteUrls[h.sprite];
      return '<button class="fp-hero-btn' + (floatUI.hero === k ? ' selected' : '') + '" onclick="pilihHeroMelayang(\'' + k + '\')">' + (u ? '<img src="' + u + '">' : '<span>' + h.ikon + '</span>') + '<small>' + h.short + '</small></button>';
    }).join('') + '</div>');

    pop.innerHTML = '<div class="fp-header"><span class="fp-badge">' + (heal ? '💚 Pulihkan Lv.3' : (up ? '⬆️ Upgrade Lv.' + (pad.tower.level + 1) : '⚔️ Kerahkan Hero')) + ' • ' + q.kategori + '</span><button class="fp-close" onclick="tutupSoalMelayang()">✖</button></div>' + strip +
      '<div class="fp-question-box"><div class="fp-q-text">' + (st ? q.pertanyaan : ('Pilih operasi hasil = ' + q.targetAngka + '!')) + '</div><div class="fp-q-orb">' + (st ? '?' : q.targetAngka) + '</div></div><div class="fp-math-grid" id="fp-g"></div><div class="fp-feedback" id="fp-fb"></div>' +
      '<div class="fp-footer"><span class="fp-hint">' + (up ? '✅ Benar = Diskon 50% + 40 🧪' : '✅ Benar = GRATIS + 40 🧪') + '</span><button class="fp-direct-btn" id="fp-db" ' + (game.gold < hrg ? 'disabled' : '') + ' onclick="bangunLangsungTanpaSoal()">🪙 ' + hrg + '</button></div>';

    var g = pop.querySelector('#fp-g');
    acak([{k:'A',t:q.opsiA},{k:'B',t:q.opsiB},{k:'C',t:q.opsiC},{k:'D',t:q.opsiD}]).forEach(function(o) {
      var b = document.createElement('button'); b.className = 'fp-opt-btn'; b.innerText = o.t;
      b.onclick = function() {
        g.querySelectorAll('button').forEach(function(x) { x.disabled = true; });
        var fb = pop.querySelector('#fp-fb');
        if (o.k === q.jawaban) {
          b.classList.add('correct'); sfxOk(); game.bMat++; game.combo++; game.maxCombo = Math.max(game.maxCombo, game.combo);
          game.score += 30; game.coinsReward += 5; game.mana = Math.min(game.maxMana, game.mana + 40);
          fb.style.color = '#6ee7b7'; fb.innerText = '✅ ' + q.penjelasan; pad.q = ambilSoal('mat');
          setTimeout(function() { eksekusiHero(pad, true); tutupSoalMelayang(); }, 600);
        } else {
          b.classList.add('wrong'); sfxBad(); game.combo = 0; fb.style.color = '#fca5a5'; fb.innerText = '💡 Coba soal baru...'; pad.q = ambilSoal('mat');
          setTimeout(function() { if (floatUI.anchor && floatUI.anchor.pad === pad) renderMatCard(pad, pad.q, up, heal); }, 820);
        }
      };
      g.appendChild(b);
    });
    pop.classList.remove('hidden'); posPop(pad.nx, pad.ny - (up ? 0.1 : 0.03));
  }

  function pilihHeroMelayang(k) {
    floatUI.hero = k; var pop = $('floating-popover'), ks = ['pyro','guardian','frost','tinkerer'];
    pop.querySelectorAll('.fp-hero-btn').forEach(function(b, i) { b.classList.toggle('selected', ks[i] === k); });
    var db = pop.querySelector('#fp-db'); if (db) { db.innerText = '🪙 ' + HERO_DEFS[k].harga; db.disabled = game.gold < HERO_DEFS[k].harga; }
  }
  function bangunLangsungTanpaSoal() { if (floatUI.anchor && floatUI.anchor.pad) { eksekusiHero(floatUI.anchor.pad, false); tutupSoalMelayang(); } }

  function eksekusiHero(pad, viaSoal) {
    var mode = floatUI.anchor.mode;
    if (mode === 'heal') {
      game.gold = Math.max(0, game.gold - (viaSoal ? 25 : 50)); pad.tower.hp = pad.tower.maxHp; sfxOk(); fxText(pad.tower.x, pad.tower.y - 80, '💚 FULL HP!', '#6ee7b7');
    } else if (mode === 'upgrade') {
      var tw = pad.tower, cost = 100 + (tw.level - 1) * 50;
      game.gold = Math.max(0, game.gold - (viaSoal ? Math.floor(cost / 2) : cost));
      tw.level++; tw.maxHp = Math.round(tw.maxHp * 1.9); tw.hp = tw.maxHp; tw.armor = tw.level === 2 ? 0.25 : 0.48; tw.damage *= 1.55; tw.range += 28; tw.origRng = tw.range;
      sfxOk(); sfxHero(tw.type); fxRing(tw.x, tw.y, '#facc15', 100, 0.4); fxText(tw.x, tw.y - 82, '⬆️ LV.' + tw.level + '!', '#fde047');
    } else {
      var d = HERO_DEFS[floatUI.hero], biaya = viaSoal ? 0 : d.harga; if (game.gold < biaya) return;
      game.gold -= biaya;
      var nw = { type: d.id, level: 1, pad: pad, hx: pad.x, hy: pad.y, x: pad.x, y: pad.y, hp: d.hp, maxHp: d.hp, armor: 0, flash: 0, range: d.range, origRng: d.range, damage: d.damage * (pad.golden ? 1.25 : 1), cd: d.cd, mode: d.mode, spd: d.spd, reach: d.reach, t: 0.15, lunge: 0, atkA: 0, aim: null, walk: 0, mov: false, left: true, inkT: 0 };
      pad.tower = nw; game.towers.push(nw); sfxOk(); sfxHero(d.id); fxRing(pad.x, pad.y, d.color, 85, 0.36);
    }
    updateTag(pad); updateHUD();
  }

  function bukaSoalMelayangBoost() {
    game.paused = true; var q = ambilSoal('mat'), pop = $('floating-popover'), st = ['Soal Cerita','Deret Angka','Timbangan','Aljabar Dini'].indexOf(q.kategori) !== -1;
    pop.innerHTML = '<div class="fp-header"><span class="fp-badge">⚡ Energi • ' + q.kategori + '</span><button class="fp-close" onclick="tutupSoalMelayang()">✖</button></div><div class="fp-question-box"><div class="fp-q-text">' + (st ? q.pertanyaan : ('Pilih hasil = ' + q.targetAngka + '!')) + '</div><div class="fp-q-orb">' + (st ? '?' : q.targetAngka) + '</div></div><div class="fp-math-grid" id="fp-g"></div><div class="fp-feedback" id="fp-fb"></div>';
    var g = pop.querySelector('#fp-g');
    acak([{k:'A',t:q.opsiA},{k:'B',t:q.opsiB},{k:'C',t:q.opsiC},{k:'D',t:q.opsiD}]).forEach(function(o) {
      var b = document.createElement('button'); b.className = 'fp-opt-btn'; b.innerText = o.t;
      b.onclick = function() {
        g.querySelectorAll('button').forEach(function(x) { x.disabled = true; });
        var fb = pop.querySelector('#fp-fb');
        if (o.k === q.jawaban) { b.classList.add('correct'); sfxOk(); game.bMat++; game.gold += 50; game.mana = Math.min(game.maxMana, game.mana + 40); game.score += 30; fb.style.color = '#6ee7b7'; fb.innerText = '⚡ +50 🪙 & +40 🧪!'; updateHUD(); }
        else { b.classList.add('wrong'); sfxBad(); fb.style.color = '#fca5a5'; fb.innerText = '💡 ' + q.penjelasan; }
        setTimeout(tutupSoalMelayang, 800);
      };
      g.appendChild(b);
    });
    pop.classList.remove('hidden'); posPop(0.5, 0.58);
  }

  function bukaSoalMelayangFigural(padTgt) {
    game.paused = true;
    var tgt = padTgt || game.pads.find(function(p) { return p.blocked; }) || null, q = ambilSoal('fig'), pop = $('floating-popover');
    var hideS = ['Cari Berbeda','Hitung Sudut','Pola Deret','Pola Rotasi'].indexOf(q.tipeSoal) !== -1;
    pop.innerHTML = '<div class="fp-header"><span class="fp-badge" style="color:#5eead4;border-color:#2dd4bf;">🧩 ' + q.tipeSoal + '</span><button class="fp-close" onclick="tutupSoalMelayang()">✖</button></div><div class="fp-q-text" style="margin-bottom:8px;text-align:center;">' + q.pertanyaan + '</div>' + (hideS ? '' : '<div class="fp-fig-stage">' + svgBentuk(q.targetBentuk, 64, q.targetRotasi, true) + '</div>') + '<div class="fp-fig-grid" id="fp-fg"></div><div class="fp-feedback" id="fp-fb"></div>';
    var g = pop.querySelector('#fp-fg');
    acak([{k:'A',s:q.opsiA},{k:'B',s:q.opsiB},{k:'C',s:q.opsiC}]).forEach(function(it) {
      var pts = String(it.s || 'Persegi Biru:0').split(':'), b = document.createElement('button'); b.className = 'fp-fig-btn';
      b.innerHTML = svgBentuk(pts[0], 54, pts[1], false) + '<small>' + it.k + '</small>';
      b.onclick = function() {
        g.querySelectorAll('button').forEach(function(x) { x.disabled = true; });
        var fb = pop.querySelector('#fp-fb');
        if (it.k === q.jawaban) {
          b.classList.add('correct'); sfxOk(); game.bFig++; game.score += 45; game.coinsReward += 10; game.gold += 50;
          if (game.king && game.king.hitsLeft < game.king.maxHits) { game.king.hitsLeft++; game.hp = game.king.hitsLeft; }
          if (tgt && tgt.blocked) { tgt.blocked = false; tgt.unlocked = true; tgt.golden = true; fxRing(tgt.x, tgt.y, '#facc15', 110, 0.5); updateTag(tgt); fb.innerText = '💥 Rintangan hancur! Slot Emas terbuka!'; }
          else fb.innerText = '🛠️ +50 🪙 & +1 ❤️!';
          fb.style.color = '#6ee7b7'; updateHUD();
        } else { b.classList.add('wrong'); sfxBad(); fb.style.color = '#fca5a5'; fb.innerText = '💡 ' + q.penjelasan; }
        setTimeout(tutupSoalMelayang, 950);
      };
      g.appendChild(b);
    });
    pop.classList.remove('hidden'); posPop(tgt ? tgt.nx : 0.5, tgt ? tgt.ny : 0.5);
  }

  function bukaModalBos() {
    tutupSoalMelayang(); mulaiBGM('boss'); game.paused = true; game.trapOk = false;
    var q = ambilSoal('log'), cfg = ARENAS[game.lvl], u = state.spriteUrls[cfg.bosKey];
    var flipCls = apakahMusuhAsliHadapKiri(cfg.bosKey) ? ' class="mob-flipped-right"' : '';
    $('logic-boss-preview').innerHTML = u ? '<img src="' + u + '"' + flipCls + '>' : '👑';
    $('logic-enemy-name').innerText = '🚨 BOS ' + cfg.bosNama.toUpperCase() + ' (100 🪙)!';
    $('logic-rule-text').innerText = '"' + q.aturan + '"';
    $('logic-feedback').innerText = ''; $('btn-logic-next').classList.add('hidden');

    var ge = $('logic-gates'); ge.innerHTML = '';
    [{k:'A',l:q.gerbangA},{k:'B',l:q.gerbangB},{k:'C',l:q.gerbangC}].forEach(function(g) {
      var b = document.createElement('button'); b.className = 'gate-btn';
      b.innerHTML = '<div class="gate-title">Gerbang ' + g.k + '</div>' + svgBentuk(g.l, 62, 0, false) + '<div class="gate-sub">' + g.l + '</div>';
      b.onclick = function() {
        ge.querySelectorAll('button').forEach(function(x) { x.disabled = true; });
        var fb = $('logic-feedback');
        if (g.k === q.jawaban) { b.classList.add('correct'); sfxUlt(); game.trapOk = true; game.bLog++; game.score += 100; game.coinsReward += 20; game.gold += 80; fb.style.color = '#6ee7b7'; fb.innerText = '💥 JEBAKAN KENA! Bos STUN 6s & -45% HP! (+80 🪙)'; }
        else { b.classList.add('wrong'); sfxBad(); fb.style.color = '#fca5a5'; fb.innerText = '💡 Tepatnya Gerbang ' + q.jawaban + '. Hadapi dengan Hero & 3 Ulti!'; }
        updateHUD(); $('btn-logic-next').classList.remove('hidden');
      };
      ge.appendChild(b);
    });
    $('modal-logika').classList.remove('hidden');
  }

  function selesaiModalLogika() {
    $('modal-logika').classList.add('hidden'); game.paused = game.manPause;
    var cfg = ARENAS[game.lvl], lv = game.lvl, mHp = (450 + lv * 185) * 4, sHp = game.trapOk ? Math.floor(mHp * 0.55) : mHp;
    sfxMob(true);
    spawnMob({ key: cfg.bosKey, lane: 0, hp: sHp, maxHp: mHp, spd: cfg.bosKey === 'boss_garuda' ? 34 : (cfg.bosKey === 'boss_naga' ? 28 : 21), dmg: 72 + lv * 26, rng: 200, cd: 1.45, drop: 100, sz: 126, boss: true, stun: game.trapOk ? 6 : 0 });
    game.bossOut = true; $('boss-hp-wrap').classList.remove('hidden'); $('boss-hp-name').innerText = '👑 ' + cfg.bosNama.toUpperCase(); $('boss-hp-fill').style.width = Math.round((sHp / mHp) * 100) + '%';
    for (var i = 0; i < Math.min(12, 2 + lv * 2); i++) {
      var tk = i % 2 === 0;
      game.queue.push({ key: tk ? cfg.tankKey : cfg.fastKey, lane: (i + 1) % cfg.lanes.length, hp: (62 + lv * 18) * 4, spd: tk ? 26 : 38, dmg: tk ? (45 + lv * 14) : (28 + lv * 9), rng: 122, cd: 1.5, drop: tk ? 50 : 20, sz: tk ? 78 : 68, boss: false });
    }
    game.spawnT = 1.5;
  }

  /* ==================== 11. HUD, KONTROL, GAME OVER & SIMPAN HASIL ==================== */
  function updateHUD() { $('hud-hp').innerText = Math.max(0, game.hp); $('hud-gold').innerText = game.gold; $('hud-wave').innerText = game.wave + ' / ' + game.totalWaves; $('hud-score').innerText = game.score; updateManaUI(); }
  function updateManaUI() {
    var m = Math.floor(game.mana); $('mana-fill').style.width = Math.min(100, m) + '%'; $('mana-text').innerText = m + ' / 100';
    [['meteor',35],['freeze',40],['ult',50]].forEach(function(s) {
      var b = $('skill-btn-' + s[0]), c = $('skill-cost-' + s[0]), op = game.skOpen[s[0]];
      b.classList.toggle('is-locked', !op); b.classList.toggle('can-buy', !op && game.gold >= HARGA_ULTI); b.classList.toggle('disabled', op && m < s[1]);
      c.classList.toggle('cost-coin', !op); c.innerText = op ? s[1] : ('🔒' + HARGA_ULTI);
    });
  }
  function toggleSpeed() { game.speed = game.speed === 1 ? 2 : 1; $('btn-speed').innerText = 'x' + game.speed; $('btn-speed').classList.toggle('active-toggle', game.speed === 2); }
  function togglePauseManual() { game.manPause = !game.manPause; game.paused = game.manPause || !!floatUI.anchor; $('btn-pause').innerText = game.manPause ? '▶️' : '⏸️'; }
  var tmrT = null;
  function toast(t) { var e = $('arena-toast'); e.innerText = t; e.classList.remove('hidden'); clearTimeout(tmrT); tmrT = setTimeout(function() { e.classList.add('hidden'); }, 2600); }
  function banner(t) { var e = $('arena-banner'); e.innerText = t; e.classList.remove('hidden'); setTimeout(function() { e.classList.add('hidden'); }, 1700); }

  function tutupLayarGameOver() { hentikanMusikGameOver(); $('gameover-overlay').classList.add('hidden'); }
  function kembaliKeMarkas(paksa) {
    if (game.running && !paksa) {
      var prevPause = game.paused;
      game.paused = true;
      var yakin = confirm('🏠 Keluar dari pertarungan dan kembali ke Markas?');
      if (!yakin) {
        game.paused = prevPause;
        game.lastT = performance.now();
        return;
      }
    }
    game.running = false; if (game.raf) cancelAnimationFrame(game.raf);
    tutupLayarGameOver();
    $('floating-popover').classList.add('hidden'); $('modal-logika').classList.add('hidden');
    mulaiBGM('menu'); renderLobby(); tampilkanLayar('lobby-screen');
  }
  function lanjutArenaBerikutnya() { mulaiArena(game.lvl < TOTAL_ARENAS ? (game.lvl + 1) : 1); }

  function tampilkanLayarGameOver() {
    var cfg = ARENAS[game.lvl] || ARENAS[1], def = HERO_DEFS[state.selectedKing] || HERO_DEFS.guardian;
    var namaRaja = ambilNamaRajaPlayer();
    $('moba-stage-frame').classList.remove('force-landscape');
    document.body.classList.remove('in-battle');
    $('floating-popover').classList.add('hidden'); $('modal-logika').classList.add('hidden');

    $('go-arena-label').innerText = '💀 KALAH DI ' + cfg.nama;
    $('go-subtitle').innerText = '👑 ' + namaRaja + ' tumbang setelah 10 serangan musuh!';
    $('go-king-avatar').innerHTML = state.spriteUrls[def.sprite] ? '<img src="' + state.spriteUrls[def.sprite] + '" alt="' + namaRaja + '">' : '<span class="go-king-emoji">' + def.ikon + '</span>';
    $('go-score').innerText = game.score || 0;
    $('go-wave').innerText = game.wave + ' / ' + game.totalWaves;
    $('go-coins').innerText = '+' + (game.coinsReward || 0);
    $('go-quiz').innerText = (game.bMat + game.bFig + game.bLog) + ' Soal';
    $('go-tip').innerText = '💡 ' + (cfg.deskripsi || 'Upgrade prajurit & buka 3 Ulti Power untuk menahan gempuran!');
    $('go-save-note').innerText = 'Menyimpan riwayat kekalahan...';

    $('btn-go-retry').innerText = '🔄 COBA LAGI ARENA ' + game.lvl;
    $('btn-go-retry').onclick = function() { tutupLayarGameOver(); mulaiArena(game.lvl); };
    $('btn-go-lobby').onclick = function() { kembaliKeMarkas(true); };

    $('gameover-overlay').classList.remove('hidden');
    putarMusikGameOver();
  }

  function akhiri(menang) {
    game.running = false;
    if (game.raf) cancelAnimationFrame(game.raf);
    var cfg = ARENAS[game.lvl];

    if (menang) {
      tutupLayarGameOver();
      mulaiBGM('menu');
      sfxUlt();
      game.coinsReward += 30;
      if (state.profil) state.profil.level = Math.max(Number(state.profil.level) || 1, game.lvl + 1);

      var rk = HERO_DEFS[state.selectedKing] || HERO_DEFS.guardian;
      $('result-sprite-box').innerHTML = state.spriteUrls[rk.sprite] ? '<img src="' + state.spriteUrls[rk.sprite] + '">' : '🏆';
      $('result-kicker').innerText = '🏆 ARENA ' + game.lvl + ' TAMAT' + (game.lvl < TOTAL_ARENAS ? ' • ARENA ' + (game.lvl + 1) + ' TERBUKA!' : ' • LEGENDA NAGA KRISTAL!');
      $('result-title').innerText = cfg.bosNama.toUpperCase() + ' TAKLUK!';
      $('result-subtitle').innerText = 'Luar biasa, ' + ambilNamaRajaPlayer() + '!';
      var nextL = game.lvl < TOTAL_ARENAS ? (game.lvl + 1) : 1;
      $('btn-next-arena').innerText = game.lvl < TOTAL_ARENAS
        ? (apakahArenaPerluBayar(nextL) ? ('💳 Buka Arena ' + nextL + ' (' + formatRupiah(ambilPaywallAktif().harga) + ')') : ('🔓 Tantang Arena ' + nextL))
        : '🔄 Ulangi Arena 1';
      $('btn-next-arena').onclick = lanjutArenaBerikutnya;
      $('res-score').innerText = game.score; $('res-coins').innerText = '+' + game.coinsReward; $('res-combo').innerText = 'x' + game.maxCombo;
      $('res-mat').innerText = game.bMat; $('res-fig').innerText = game.bFig; $('res-log').innerText = game.bLog;
      $('new-badges-box').classList.add('hidden');
      $('save-indicator').innerText = 'Menyimpan ke Cloudflare D1...';
      tampilkanLayar('result-screen');
    } else {
      tampilkanLayarGameOver();
    }

    var lvlTerbuka = menang ? Math.max(Number(state.profil.level) || 1, game.lvl + 1) : (Number(state.profil.level) || 1);
    var koinTotal = (Number(state.profil.koin) || 0) + (Number(game.coinsReward) || 0);
    catatHistoryPlayerLokal(state.profil.nama, lvlTerbuka, koinTotal, game.score, state.selectedKing, game.lvl, menang ? 'Menang' : 'Kalah', game.wave);

    var pl = {
      nama: state.profil.nama, kelas: '-', arenaLevel: game.lvl, skor: game.score,
      koinDidapat: game.coinsReward, waveTercapai: game.wave,
      benarMat: game.bMat, benarFig: game.bFig, benarLog: game.bLog,
      maxCombo: game.maxCombo, raja: state.selectedKing, status: menang ? 'Menang' : 'Kalah'
    };

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(r) {
          if (r && r.sukses) {
            if (r.profil) state.profil = r.profil;
            if (r.leaderboard) state.lb = r.leaderboard;
            if (Array.isArray(r.daftarPemain)) gabungRosterLegenda(r.daftarPemain, false);
            var msg = '✅ Progres & papan legenda tersimpan!';
            if ($('save-indicator')) $('save-indicator').innerText = msg;
            if ($('go-save-note')) $('go-save-note').innerText = msg;
            if (menang && r.lencanaBaru && r.lencanaBaru.length) {
              $('new-badges-box').innerText = '🏅 Gelar Baru: ' + r.lencanaBaru.join(', ');
              $('new-badges-box').classList.remove('hidden');
            }
          }
        })
        .withFailureHandler(function() {
          var errMsg = '⚠️ Tersimpan lokal (gagal sinkron server).';
          if ($('save-indicator')) $('save-indicator').innerText = errMsg;
          if ($('go-save-note')) $('go-save-note').innerText = errMsg;
        })
        .simpanHasilGame(pl);
    } else {
      state.profil.koin = koinTotal;
      if ($('save-indicator')) $('save-indicator').innerText = 'Mode Lokal.';
      if ($('go-save-note')) $('go-save-note').innerText = 'Mode Lokal.';
    }
  }


  /* ==================== 13. PAYWALL ARENA BERBAYAR (QRIS/GOPAY) & ROLE ADMIN ==================== */
  var _qrisDataUrlCache = '';
  var _payTargetArena = 2;
  var _adminPinAktif = '';
  var _adminData = { config: null, antrean: [], pemain: [] };

  function ambilPaywallAktif() {
    var def = {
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
    return state.paywall || window.PAYWALL_CONFIG || def;
  }

  function formatRupiah(n) {
    var angka = Math.max(0, Number(n) || 0);
    return 'Rp ' + angka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function apakahArenaPerluBayar(lvl) {
    var pw = ambilPaywallAktif();
    if (!pw || !pw.aktif || Number(pw.harga) <= 0) return false;
    if (lvl < (Number(pw.mulaiArenaBerbayar) || 2)) return false;
    var akses = String((state.profil && state.profil.aksesPremium) || '').trim().toUpperCase();
    if (akses === 'ALL') return false;
    var maxPaid = Number(akses) || 0;
    if (maxPaid >= lvl) return false;
    return true;
  }

  function muatQrisUntukModal() {
    var img = $('pay-qris-img'), ld = $('pay-qris-loading');
    if (_qrisDataUrlCache) {
      if (img) img.src = _qrisDataUrlCache;
      if (ld) ld.classList.add('hidden');
      return;
    }
    if (ld) { ld.innerText = 'Memuat QRIS...'; ld.classList.remove('hidden'); }
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(r) {
          if (r && r.dataUrl) {
            _qrisDataUrlCache = r.dataUrl;
            if (img) img.src = _qrisDataUrlCache;
            if (ld) ld.classList.add('hidden');
          } else if (ld) {
            ld.innerText = 'QRIS gagal dimuat, gunakan GoPay.';
          }
        })
        .withFailureHandler(function() { if (ld) ld.innerText = 'QRIS gagal dimuat, gunakan GoPay.'; })
        .ambilGambarQris();
    } else if (ld) {
      ld.innerText = 'Mode lokal (QRIS tampil saat di Web App).';
    }
  }

  function bukaModalBayarArena(lvl) {
    _payTargetArena = lvl;
    var pw = ambilPaywallAktif();
    var a = ARENAS[lvl] || { nama: 'Arena ' + lvl };
    var namaPemain = (state.profil && state.profil.nama) || state.activePlayerName || 'Player';

    $('pay-modal-title').innerText = 'Buka ' + a.nama;
    $('pay-mode-label').innerText = pw.modeBayar === 'per_arena'
      ? ('Buka Akses ' + a.nama + ' (Bayar Per Arena)')
      : ('Paket Buka Semua Arena (Arena ' + pw.mulaiArenaBerbayar + '–12)');
    $('pay-player-label').innerText = 'Pemain: ' + namaPemain;
    $('pay-price-tag').innerText = formatRupiah(pw.harga);
    $('pay-catatan-text').innerText = pw.catatan || 'Scan QRIS atau transfer GoPay, lalu klik Konfirmasi.';
    $('pay-merchant-name').innerText = pw.merchantNama || 'APLIKASI WIRDAN';
    $('pay-nmid-text').innerText = pw.nmid || 'ID1026645650015';
    $('pay-gopay-num').innerText = pw.gopayNomor || '082281661514';
    $('pay-gopay-name').innerText = pw.gopayNama || 'Wiradiansyah';
    $('pay-catatan-input').value = '';
    $('pay-status-msg').innerText = '';
    $('pay-submit-area').classList.remove('hidden');
    $('pay-success-box').classList.add('hidden');
    var btnSub = $('btn-submit-bayar');
    if (btnSub) { btnSub.disabled = false; btnSub.innerText = '✅ SAYA SUDAH BAYAR (AJUKAN)'; }

    $('modal-bayar-arena').classList.remove('hidden');
    muatQrisUntukModal();
  }

  function tutupModalBayar() {
    $('modal-bayar-arena').classList.add('hidden');
  }

  function perbesarQris() {
    if (!_qrisDataUrlCache) return;
    $('qris-zoom-img').src = _qrisDataUrlCache;
    $('modal-qris-zoom').classList.remove('hidden');
  }
  function tutupZoomQris() { $('modal-qris-zoom').classList.add('hidden'); }

  function unduhGambarQris() {
    if (!_qrisDataUrlCache) { $('pay-status-msg').innerText = 'QRIS masih dimuat...'; return; }
    var a = document.createElement('a');
    a.href = _qrisDataUrlCache;
    a.download = 'QRIS_APLIKASI_WIRDAN_Benteng_Pintar.jpg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function salinNomorGopay() {
    var num = ambilPaywallAktif().gopayNomor || '082281661514';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(num).then(function() {
        $('pay-status-msg').innerText = '✅ Nomor GoPay ' + num + ' berhasil disalin!';
      }).catch(function() { prompt('Salin nomor GoPay:', num); });
    } else {
      prompt('Salin nomor GoPay:', num);
    }
  }

  function kirimKonfirmasiBayar() {
    var nama = (state.profil && state.profil.nama) || state.activePlayerName || '';
    if (!nama) { $('pay-status-msg').innerText = '⚠️ Login sebagai pemain terlebih dahulu.'; return; }
    var rad = document.querySelector('input[name="pay-metode"]:checked');
    var metode = rad ? rad.value : 'QRIS';
    var catatan = ($('pay-catatan-input').value || '').trim();
    var btn = $('btn-submit-bayar');
    var pw = ambilPaywallAktif();

    if (btn) { btn.disabled = true; btn.innerText = '⏳ Mengirim konfirmasi...'; }
    $('pay-status-msg').innerText = '';

    var tampilkanSukses = function(idBayar) {
      $('pay-submit-area').classList.add('hidden');
      $('pay-success-box').classList.remove('hidden');
      $('pay-ok-detail').innerText = 'ID: ' + idBayar + ' • ' + formatRupiah(pw.harga) + ' (' + metode + ') — Menunggu persetujuan Admin.';
      var waNum = String(pw.waAdmin || pw.gopayNomor || '6282281661514').replace(/[^0-9]/g, '').replace(/^0/, '62');
      var pesanWa = 'Halo Admin Wiradiansyah, saya sudah bayar Benteng Pintar 2.5D.%0A'
        + 'Nama Player: ' + encodeURIComponent(nama) + '%0A'
        + 'ID Bayar: ' + encodeURIComponent(idBayar) + '%0A'
        + 'Target: Arena ' + _payTargetArena + '%0A'
        + 'Nominal: ' + encodeURIComponent(formatRupiah(pw.harga)) + '%0A'
        + 'Metode: ' + encodeURIComponent(metode)
        + (catatan ? ('%0ACatatan: ' + encodeURIComponent(catatan)) : '')
        + '%0AMohon bantu verifikasi untuk membuka arena selanjutnya. Terima kasih!';
      $('btn-wa-bukti').href = 'https://wa.me/' + waNum + '?text=' + pesanWa;
      sfxOk();
    };

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(r) {
          if (btn) { btn.disabled = false; btn.innerText = '✅ SAYA SUDAH BAYAR (AJUKAN)'; }
          if (!r || !r.sukses) { $('pay-status-msg').innerText = (r && r.pesan) || 'Gagal mengirim konfirmasi.'; return; }
          tampilkanSukses(r.idBayar);
        })
        .withFailureHandler(function() {
          if (btn) { btn.disabled = false; btn.innerText = '✅ SAYA SUDAH BAYAR (AJUKAN)'; }
          $('pay-status-msg').innerText = '⚠️ Gagal terhubung ke server. Coba lagi.';
        })
        .ajukanPembayaranArena(nama, _payTargetArena, metode, catatan);
    } else {
      tampilkanSukses('BP-LOKAL');
    }
  }

  function cekStatusBayarPemain() {
    var nama = (state.profil && state.profil.nama) || state.activePlayerName || '';
    if (!nama || typeof google === 'undefined' || !google.script || !google.script.run) return;
    $('pay-status-msg').innerText = '🔄 Mengecek persetujuan Admin...';
    google.script.run
      .withSuccessHandler(function(r) {
        if (!r) return;
        if (r.paywallConfig) state.paywall = r.paywallConfig;
        if (state.profil) state.profil.aksesPremium = r.aksesPremium || '';
        renderLobby();
        if (!apakahArenaPerluBayar(_payTargetArena)) {
          sfxUlt();
          tutupModalBayar();
          alert('🎉 Pembayaran sudah disetujui Admin! Arena ' + _payTargetArena + ' kini terbuka.');
          mulaiArena(_payTargetArena);
        } else {
          $('pay-status-msg').innerText = '⏳ Masih menunggu verifikasi Admin. Kirim bukti ke WhatsApp Admin agar lebih cepat.';
        }
      })
      .withFailureHandler(function() { $('pay-status-msg').innerText = '⚠️ Gagal mengecek status.'; })
      .cekStatusAksesPlayer(nama);
  }

  /* ---- PANEL ROLE ADMIN ---- */
  function bukaPanelAdmin() {
    $('modal-admin-panel').classList.remove('hidden');
    if (_adminPinAktif) {
      $('admin-login-view').classList.add('hidden');
      $('admin-dash-view').classList.remove('hidden');
      $('btn-admin-refresh').classList.remove('hidden');
      segarkanPanelAdmin();
    } else {
      $('admin-login-view').classList.remove('hidden');
      $('admin-dash-view').classList.add('hidden');
      $('btn-admin-refresh').classList.add('hidden');
      $('admin-login-msg').innerText = '';
      $('admin-pin-input').value = '';
      setTimeout(function() { if ($('admin-pin-input')) $('admin-pin-input').focus(); }, 80);
    }
  }

  function tutupPanelAdmin() { $('modal-admin-panel').classList.add('hidden'); }

  function keluarRoleAdmin() {
    _adminPinAktif = '';
    $('admin-dash-view').classList.add('hidden');
    $('admin-login-view').classList.remove('hidden');
    $('btn-admin-refresh').classList.add('hidden');
    $('admin-pin-input').value = '';
    $('admin-login-msg').innerText = '🔒 Anda telah keluar dari Role Admin.';
  }

  function gantiTabAdmin(tab) {
    ['cfg', 'antrean', 'pemain', 'aset'].forEach(function(t) {
      $('atab-' + t).classList.toggle('active', t === tab);
      $('atab-btn-' + t).classList.toggle('active', t === tab);
    });
    if (tab === 'aset') muatStatusR2Admin();
  }

  function muatStatusR2Admin() {
    var el = $('adm-r2-status');
    if (!el || !_adminPinAktif) return;
    el.innerText = '🔄 Mengecek bucket R2 Cloudflare...';
    fetch('/api/admin/r2-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: _adminPinAktif })
    })
    .then(function(r) { return r.json(); })
    .then(function(d) {
      if (!d || !d.sukses) { el.innerText = '⚠️ ' + ((d && d.pesan) || 'Gagal mengecek R2.'); return; }
      if (!d.connected) { el.innerText = '⚠️ Binding R2_ASSETS belum terhubung di wrangler.toml / Cloudflare Dashboard.'; return; }
      window.R2_MANIFEST = { connected: true, totalFiles: d.totalFiles, images: d.images || {}, audio: d.audio || {} };
      var nImg = Object.keys(d.images || {}).length;
      var nAud = Object.keys(d.audio || {}).length;
      el.innerHTML = '✅ <strong>R2 Terhubung!</strong> Total: <strong>' + d.totalFiles + ' file</strong> (' + nImg + ' mapping gambar • ' + nAud + ' mapping musik MP3).';
      if (d.totalFiles > 0) { _bestiaryLoaded = false; muatSemuaAset(); }
    })
    .catch(function() { el.innerText = '⚠️ Gagal terhubung ke endpoint R2.'; });
  }

  function uploadFileKeR2Admin() {
    if (!_adminPinAktif) return;
    var inp = $('adm-r2-files');
    var files = inp && inp.files ? Array.prototype.slice.call(inp.files) : [];
    var msg = $('adm-r2-progress');
    var btn = $('btn-adm-r2-upload');
    if (!files.length) { if (msg) msg.innerText = '⚠️ Pilih satu atau banyak file gambar (.png/.jpg) / musik (.mp3) terlebih dahulu.'; return; }
    if (btn) btn.disabled = true;

    var idxF = 0, okCnt = 0, errCnt = 0;
    function unggahBerikutnya() {
      if (idxF >= files.length) {
        if (btn) btn.disabled = false;
        if (inp) inp.value = '';
        if (msg) msg.innerText = '✅ Selesai! ' + okCnt + ' file berhasil di-upload ke R2' + (errCnt ? (', ' + errCnt + ' gagal.') : '.');
        sfxOk();
        muatStatusR2Admin();
        return;
      }
      var f = files[idxF++];
      if (msg) msg.innerText = '⏳ Mengupload (' + idxF + '/' + files.length + '): ' + f.name + '...';
      fetch('/api/admin/r2-upload', {
        method: 'POST',
        headers: {
          'X-Admin-Pin': _adminPinAktif,
          'X-File-Name': encodeURIComponent(f.name),
          'Content-Type': f.type || 'application/octet-stream'
        },
        body: f
      })
      .then(function(r) { return r.json(); })
      .then(function(d) {
        if (d && d.sukses) okCnt++; else errCnt++;
        unggahBerikutnya();
      })
      .catch(function() { errCnt++; unggahBerikutnya(); });
    }
    unggahBerikutnya();
  }

  function renderDashboardAdmin(res) {
    if (!res) return;
    _adminData = res;
    if (res.config) {
      state.paywall = res.config;
      $('adm-cfg-aktif').checked = !!res.config.aktif;
      $('adm-cfg-mulai').value = String(res.config.mulaiArenaBerbayar || 2);
      $('adm-cfg-mode').value = res.config.modeBayar === 'per_arena' ? 'per_arena' : 'paket';
      $('adm-cfg-harga').value = Number(res.config.harga) || 0;
      $('adm-cfg-gopay').value = res.config.gopayNomor || '082281661514';
      $('adm-cfg-nama').value = res.config.gopayNama || 'Wiradiansyah';
      $('adm-cfg-catatan').value = res.config.catatan || '';
    }

    var antrean = res.antrean || [];
    var pendingCount = antrean.filter(function(x) { return x.status === 'Menunggu'; }).length;
    var badge = $('admin-pending-badge');
    if (badge) {
      badge.innerText = pendingCount;
      badge.classList.toggle('hidden', pendingCount <= 0);
    }

    var al = $('admin-antrean-list');
    al.innerHTML = antrean.length ? antrean.map(function(x) {
      var stCls = x.status === 'Disetujui' ? 'st-ok' : (x.status === 'Ditolak' ? 'st-no' : 'st-wait');
      var aksiBtns = x.status === 'Menunggu'
        ? '<button type="button" class="btn-adm-ok" onclick="prosesBayarAdmin(\'' + x.idBayar + '\',\'setuju\')">✅ Setujui & Buka</button>' +
          '<button type="button" class="btn-adm-no" onclick="prosesBayarAdmin(\'' + x.idBayar + '\',\'tolak\')">❌ Tolak</button>'
        : '<span class="status-pill ' + stCls + '">' + x.status + '</span>';
      return '<div class="admin-row-card">' +
        '<div class="admin-row-info">' +
          '<div class="admin-row-title">' + x.nama + ' • Arena ' + x.targetArena + ' <span class="status-pill ' + stCls + '">' + x.status + '</span></div>' +
          '<div class="admin-row-sub">ID: ' + x.idBayar + ' • ' + x.waktu + ' • <strong>' + formatRupiah(x.nominal) + '</strong> (' + x.metode + ' • ' + x.modeBayar + ')<br>Catatan: ' + x.catatan + '</div>' +
        '</div>' +
        '<div class="admin-row-actions">' + aksiBtns + '</div>' +
      '</div>';
    }).join('') : '<p class="roster-empty">Belum ada pengajuan pembayaran dari gamer.</p>';

    var pemain = res.pemain || [];
    var pl = $('admin-pemain-list');
    pl.innerHTML = pemain.length ? pemain.map(function(p, idx) {
      var cur = String(p.aksesPremium || '').trim().toUpperCase();
      var selId = 'adm-sel-akses-' + idx;
      var opts = '<option value="0"' + (!cur ? ' selected' : '') + '>Gratis Saja</option>' +
        '<option value="ALL"' + (cur === 'ALL' ? ' selected' : '') + '>VIP Semua Arena (1–12)</option>';
      for (var lv = 2; lv <= TOTAL_ARENAS; lv++) {
        opts += '<option value="' + lv + '"' + (cur === String(lv) ? ' selected' : '') + '>Buka s/d Arena ' + lv + '</option>';
      }
      var safeName = p.nama.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      return '<div class="admin-row-card">' +
        '<div class="admin-row-info">' +
          '<div class="admin-row-title">👑 ' + p.nama + '</div>' +
          '<div class="admin-row-sub">Progres: Arena ' + p.level + '/12 • Skor Terbaik: ' + p.skorTerbaik + ' • Akses: <strong>' + (cur === 'ALL' ? 'VIP Semua Arena' : (cur ? 's/d Arena ' + cur : 'Gratis Saja')) + '</strong></div>' +
        '</div>' +
        '<div class="admin-row-actions">' +
          '<select id="' + selId + '" class="adm-select-sm">' + opts + '</select>' +
          '<button type="button" class="btn-adm-ok" onclick="simpanAksesPemainAdmin(\'' + safeName + '\',\'' + selId + '\')">💾 Simpan</button>' +
        '</div>' +
      '</div>';
    }).join('') : '<p class="roster-empty">Belum ada pemain terdaftar.</p>';

    if (res.driveAssetIds && $('adm-aset-json')) {
      $('adm-aset-json').value = Object.keys(res.driveAssetIds).length ? JSON.stringify(res.driveAssetIds, null, 2) : '{}';
    }
    if (state.profil) renderLobby();
  }

  function simpanAsetGambarAdmin() {
    if (!_adminPinAktif) return;
    var btn = $('btn-adm-save-aset');
    var raw = ($('adm-aset-json') ? $('adm-aset-json').value : '{}').trim();
    if (btn) btn.disabled = true;
    $('adm-aset-msg').innerText = '⏳ Menyimpan ID aset gambar ke Cloudflare D1...';
    google.script.run
      .withSuccessHandler(function(r) {
        if (btn) btn.disabled = false;
        if (!r || !r.sukses) { $('adm-aset-msg').innerText = (r && r.pesan) || 'Gagal menyimpan aset.'; return; }
        window.DRIVE_ASSET_IDS = r.driveAssetIds || {};
        $('adm-aset-msg').innerText = r.pesan || '✅ Tersimpan!';
        _bestiaryLoaded = false;
        muatSemuaAset();
        sfxOk();
      })
      .withFailureHandler(function() { if (btn) btn.disabled = false; $('adm-aset-msg').innerText = '⚠️ Gagal terhubung ke server.'; })
      .simpanDriveAssetsAdmin(_adminPinAktif, raw);
  }

  function masukRoleAdmin() {
    var pin = ($('admin-pin-input').value || '').trim();
    if (!pin) { $('admin-login-msg').innerText = '⚠️ Masukkan PIN Admin terlebih dahulu!'; return; }
    var btn = $('btn-admin-login');
    if (btn) btn.disabled = true;
    $('admin-login-msg').innerText = '⏳ Memverifikasi PIN Admin...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(r) {
          if (btn) btn.disabled = false;
          if (!r || !r.sukses) { $('admin-login-msg').innerText = (r && r.pesan) || 'PIN Admin salah!'; sfxBad(); return; }
          _adminPinAktif = pin;
          $('admin-login-view').classList.add('hidden');
          $('admin-dash-view').classList.remove('hidden');
          $('btn-admin-refresh').classList.remove('hidden');
          renderDashboardAdmin(r);
          sfxOk();
        })
        .withFailureHandler(function() { if (btn) btn.disabled = false; $('admin-login-msg').innerText = '⚠️ Gagal terhubung ke server.'; })
        .verifikasiAdmin(pin);
    } else {
      if (btn) btn.disabled = false;
      $('admin-login-msg').innerText = '⚠️ Panel Admin hanya aktif saat dijalankan di Cloudflare Pages + D1.';
    }
  }

  function segarkanPanelAdmin() {
    if (!_adminPinAktif || typeof google === 'undefined' || !google.script || !google.script.run) return;
    $('adm-cfg-msg').innerText = '🔄 Menyegarkan data Admin...';
    google.script.run
      .withSuccessHandler(function(r) {
        if (r && r.sukses) { renderDashboardAdmin(r); $('adm-cfg-msg').innerText = '✅ Data diperbarui.'; }
      })
      .withFailureHandler(function() { $('adm-cfg-msg').innerText = '⚠️ Gagal menyegarkan data.'; })
      .verifikasiAdmin(_adminPinAktif);
  }

  function simpanPengaturanAdmin() {
    if (!_adminPinAktif) return;
    var btn = $('btn-adm-save-cfg');
    if (btn) btn.disabled = true;
    $('adm-cfg-msg').innerText = '⏳ Menyimpan pengaturan...';
    var cfg = {
      aktif: $('adm-cfg-aktif').checked,
      mulaiArenaBerbayar: Number($('adm-cfg-mulai').value) || 2,
      modeBayar: $('adm-cfg-mode').value,
      harga: Number($('adm-cfg-harga').value) || 0,
      gopayNomor: ($('adm-cfg-gopay').value || '').trim(),
      gopayNama: ($('adm-cfg-nama').value || '').trim(),
      catatan: ($('adm-cfg-catatan').value || '').trim()
    };
    google.script.run
      .withSuccessHandler(function(r) {
        if (btn) btn.disabled = false;
        if (!r || !r.sukses) { $('adm-cfg-msg').innerText = (r && r.pesan) || 'Gagal menyimpan.'; return; }
        state.paywall = r.config;
        $('adm-cfg-msg').innerText = r.pesan || '✅ Tersimpan!';
        if (state.profil) renderLobby();
        sfxOk();
      })
      .withFailureHandler(function() { if (btn) btn.disabled = false; $('adm-cfg-msg').innerText = '⚠️ Gagal menyimpan pengaturan.'; })
      .simpanConfigPaywallAdmin(_adminPinAktif, cfg);
  }

  function prosesBayarAdmin(idBayar, aksi) {
    if (!_adminPinAktif) return;
    if (!confirm(aksi === 'setuju' ? '✅ Setujui pembayaran ini & buka akses arena pemain?' : '❌ Tolak pengajuan pembayaran ini?')) return;
    google.script.run
      .withSuccessHandler(function(r) {
        if (!r || !r.sukses) { alert((r && r.pesan) || 'Gagal memproses.'); return; }
        renderDashboardAdmin(r);
        sfxOk();
        alert(r.pesan);
      })
      .withFailureHandler(function() { alert('⚠️ Gagal terhubung ke server.'); })
      .prosesPembayaranAdmin(_adminPinAktif, idBayar, aksi);
  }

  function simpanAksesPemainAdmin(namaPlayer, selId) {
    if (!_adminPinAktif) return;
    var val = $(selId) ? $(selId).value : '0';
    google.script.run
      .withSuccessHandler(function(r) {
        if (!r || !r.sukses) { alert((r && r.pesan) || 'Gagal mengubah akses.'); return; }
        renderDashboardAdmin(r);
        if (state.profil && state.profil.nama.toLowerCase() === namaPlayer.toLowerCase()) {
          state.profil.aksesPremium = val === '0' ? '' : val;
          renderLobby();
        }
        sfxOk();
        alert(r.pesan);
      })
      .withFailureHandler(function() { alert('⚠️ Gagal terhubung ke server.'); })
      .aturAksesPemainAdmin(_adminPinAktif, namaPlayer, val);
  }

  /* ==================== 12. INISIALISASI HALAMAN ==================== */
  window.addEventListener('DOMContentLoaded', function() {
    var inp = $('input-nama');
    if (inp && state.activePlayerName) inp.value = state.activePlayerName;
    pilihRajaUtama(state.selectedKing);
    muatSemuaAset();
    preloadMP3('bgm_menu_ceria');
    gantiTabRoster('legenda');
    muatDaftarPemain();
  });