/* hal-umum.js — Dashboard, Data Master, Pengaturan */
(function () {
  'use strict';
  var ER = window.ER, $ = ER.$, $$ = ER.$$, esc = ER.esc, ik = ER.ik, Q = ER.Q, T = ER.T, Sesi = ER.Sesi;

  /* ================= DASHBOARD ================= */
  var NAMA_BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function kalender(st, tgl) {
    var y = st.y, m = st.m, awal = new Date(y, m, 1), hari = new Date(y, m + 1, 0).getDate(), off = (awal.getDay() + 6) % 7, t = new Date();
    var tandai = {}; tgl.forEach(function (x) { var p = String(x.tanggal).split('-'); if (+p[0] === y && +p[1] - 1 === m) tandai[+p[2]] = x.nama; });
    var h = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<span class="h">' + x + '</span>'; }).join('');
    var prev = new Date(y, m, 0).getDate(), c = '';
    for (var i = off - 1; i >= 0; i--) c += '<span class="o">' + (prev - i) + '</span>';
    for (var d = 1; d <= hari; d++) {
      var cls = tandai[d] ? 'e' : (t.getFullYear() === y && t.getMonth() === m && t.getDate() === d ? 't' : '');
      c += '<span class="' + cls + '"' + (tandai[d] ? ' title="' + esc(tandai[d]) + '"' : '') + '>' + d + '</span>';
    }
    return '<div class="row" style="justify-content:space-between;margin-bottom:10px"><h3>' + NAMA_BLN[m] + ' ' + y + '</h3><div><button class="btn sm ic" data-bln="-1" aria-label="Bulan sebelumnya">' + ik('chevl', 's') + '</button> <button class="btn sm ic" data-bln="1" aria-label="Bulan berikutnya">' + ik('chevr', 's') + '</button></div></div><div class="cal">' + h + c + '</div>';
  }
  var LEG = '<div class="leg"><span><i style="background:var(--primary)"></i>Hari ini</span><span><i style="background:var(--violet)"></i>Jadwal penilaian</span></div>';
  ER.halaman('dashboard', {
    judul: 'Dashboard', kerangka: 'dash',
    muat: function () { return [['dash.data', {}]]; },
    render: function (ctx) {
      return Q('dash.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var me = Sesi.me, b = Sesi.boot, jam = new Date().getHours(), sapa = jam < 11 ? 'pagi' : jam < 15 ? 'siang' : jam < 19 ? 'sore' : 'malam';
        var peran = me.peran === 'admin' ? 'Super Admin' : me.roles.indexOf('wali') > -1 ? 'Wali Kelas' : 'Guru';
        var menu = b.menu.filter(function (m) { return m.id !== 'dashboard' && m.id !== 'pengaturan'; }).slice(0, 6);
        var kt = Sesi.boot.pengaturan, kunci = kt['kunci_sem' + d.semester] === 'ya';
        var prog = d.progres.slice().sort(function (a, c) { return a.persen - c.persen; });
        var rata = d.rata ? d.rata.mapel : [], kk = Number(kt.kktp);
        var st = ctx.st; if (!st.y) { var n = new Date(); st.y = n.getFullYear(); st.m = n.getMonth(); }
        ctx.el.innerHTML =
          '<div class="grid" style="grid-template-columns:minmax(0,1fr) 320px;align-items:start" id="dg">' +
          '<div class="grid" style="min-width:0">' +
          '<div class="card banner"><span class="chip">' + ik('check', 's') + ' Kurikulum Merdeka 2025 · ' + esc(b.branding.tahun) + '</span><h1>Selamat ' + sapa + ', ' + esc(me.nama.split(',')[0]) + '!</h1>' +
          '<p>' + (d.tugasTotal ? 'Ada <b>' + d.mapelBelum + '</b> dari ' + d.tugasTotal + ' tugas input nilai yang belum lengkap pada semester ' + d.semester + '.' : 'Peran Anda: ' + peran + '. Belum ada penugasan mapel atau kelas.') + '</p>' +
          '<div class="row">' + (me.peran === 'admin' || me.pengampu.length ? '<a class="btn p" href="#/input-nilai">Input Nilai Sekarang ' + ik('chevr', 's') + '</a>' : '') + '<a class="btn" href="#/nilai">Lihat STS &amp; SAS</a></div></div>' +
          '<div class="grid g4">' +
          '<div class="card stat"><div class="t">Jumlah Kelas ' + ik('school') + '</div><div class="v">' + d.kelas + ' Kelas</div><span class="muted sm">' + esc(b.branding.nama) + '</span></div>' +
          '<div class="card stat"><div class="t">Jumlah Siswa ' + ik('users') + '</div><div class="v">' + d.siswa + ' Siswa</div><span class="muted sm">Terdaftar aktif</span></div>' +
          '<div class="card stat"><div class="t">Nilai Belum Lengkap ' + ik('clipboard') + '</div><div class="v">' + d.mapelBelum + ' Mapel</div><span>' + (d.mapelBelum ? '<span class="badge bg-warn">Perlu aksi</span>' : '<span class="badge bg-ok">Lengkap</span>') + '</span></div>' +
          '<div class="card stat"><div class="t">Semester Aktif ' + ik('calendar') + '</div><div class="v">Semester ' + d.semester + '</div><span>' + (kunci ? '<span class="badge bg-info">' + ik('lock', 's') + ' Periode terkunci</span>' : '<span class="badge bg-ok">Input terbuka</span>') + '</span></div></div>' +
          '<div class="card"><div class="ph"><h2>Akses Cepat</h2></div><div class="quick">' + menu.map(function (m) { return '<a href="#/' + m.id + '">' + ik(m.ikon) + m.judul + '</a>'; }).join('') + '</div></div>' +
          '<div class="card"><div class="ph"><div><h2>Progres Pengisian Nilai</h2><p>Semester ' + d.semester + ' · terendah ditampilkan lebih dulu</p></div></div>' +
          (prog.length ? '<div class="lst">' + prog.slice(0, 8).map(function (r) { return '<div><span class="b">' + esc(r.mapel) + ' · ' + esc(r.kelas) + '</span><span class="muted sm">' + r.isi + '/' + r.harap + ' (' + r.persen + '%)</span><div class="bar ' + (r.persen >= 100 ? 'ok' : r.persen < 50 ? 'wr' : '') + '" style="grid-column:1/-1"><i style="width:' + r.persen + '%"></i></div></div>'; }).join('') + '</div>' : '<div class="empty">' + ik('clipboard') + '<p>Belum ada penugasan pengampu. ' + (me.peran === 'admin' ? 'Atur di Data Master → Pengampu.' : 'Hubungi admin.') + '</p></div>') + '</div>' +
          (rata.length ? '<div class="card"><div class="ph"><div><h2>Rata-rata Nilai Akhir Kelas</h2><p>Berdasarkan nilai akhir SAS · KKTP ' + kk + '</p></div></div>' + rata.map(function (m) { var v = m.rata; return '<div style="margin:10px 0"><div class="row" style="justify-content:space-between"><span class="b">' + esc(m.nama) + '</span><span class="sm muted">' + (v === null ? 'belum ada nilai' : ER.fmtNum(v) + (v >= kk ? ' (Tuntas)' : ' (Di bawah KKTP)')) + '</span></div><div class="bar ' + (v !== null && v < kk ? 'wr' : '') + '"><i style="width:' + (v || 0) + '%"></i></div></div>'; }).join('') + '</div>' : '') +
          '</div>' +
          '<div class="grid"><div class="card" id="kal">' + kalender(st, d.tanggal) + LEG + '</div>' +
          '<div class="card"><h3 style="margin-bottom:8px">Jadwal Penting</h3>' + (d.tanggal.length ? '<div class="lst">' + d.tanggal.map(function (x) { return '<div><span class="b">' + esc(x.nama) + '</span><span class="muted sm">' + esc(ER.tglId(x.tanggal)) + '</span></div>'; }).join('') + '</div>' : '<p class="muted">Tanggal belum diatur di Pengaturan.</p>') + '</div></div></div>';
        if (window.innerWidth < 1100) $('#dg', ctx.el).style.gridTemplateColumns = '1fr';
        ctx.on('click', '[data-bln]', function (e, t) { st.m += +t.dataset.bln; if (st.m < 0) { st.m = 11; st.y--; } if (st.m > 11) { st.m = 0; st.y++; } $('#kal', ctx.el).innerHTML = kalender(st, d.tanggal) + LEG; });
      });
    }
  });

  /* ================= DATA MASTER ================= */
  var AGAMA = ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'];
  function sel(arr) { return arr.map(function (x) { return [x, x]; }); }
  var OPT = {
    kelas: function () { return ER.ref().kelas.map(function (k) { return [k.id, k.nama]; }); },
    guru: function () { return [['', '— belum ada —']].concat(ER.ref().guru.map(function (g) { return [g.id, g.nama]; })); },
    guruWajib: function () { return ER.ref().guru.map(function (g) { return [g.id, g.nama]; }); },
    mapel: function () { return ER.ref().mapel.map(function (m) { return [m.id, m.nama]; }); },
    jk: function () { return [['L', 'Laki-laki'], ['P', 'Perempuan']]; }, agama: function () { return sel(AGAMA); },
    status: function () { return [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']]; },
    kelompok: function () { return [['wajib', 'Wajib'], ['seni', 'Seni dan Prakarya'], ['pilihan', 'Pilihan']]; },
    smt: function () { return [['1', 'Semester 1'], ['2', 'Semester 2']]; },
    peran: function () { return [['guru', 'Guru'], ['admin', 'Super Admin']]; }, ya: function () { return [['ya', 'Aktif'], ['tidak', 'Nonaktif']]; }
  };
  var MST = {
    siswa: { judul: 'Siswa', kol: [['id', 'NIS'], ['nama', 'Nama'], ['jk', 'L/P'], ['kelas_id', 'Kelas'], ['nisn', 'NISN'], ['status', 'Status']],
      f: [['id', 'NIS (No. Induk)', 't'], ['nisn', 'NISN', 't'], ['nama', 'Nama lengkap', 't', 0, 1], ['jk', 'Jenis kelamin', 's', 'jk'], ['agama', 'Agama', 's', 'agama'], ['tempat_lahir', 'Tempat lahir', 't'], ['tgl_lahir', 'Tanggal lahir', 'd'], ['kelas_id', 'Kelas', 's', 'kelas'], ['status', 'Status', 's', 'status'],
        ['pendidikan_sebelumnya', 'Pendidikan sebelumnya', 't', 0, 1], ['nama_ayah', 'Nama ayah', 't'], ['nama_ibu', 'Nama ibu', 't'], ['pekerjaan_ayah', 'Pekerjaan ayah', 't'], ['pekerjaan_ibu', 'Pekerjaan ibu', 't'], ['alamat', 'Alamat orang tua', 'a', 0, 1],
        ['kelurahan', 'Kelurahan/Desa', 't'], ['kecamatan', 'Kecamatan', 't'], ['kabupaten', 'Kabupaten/Kota', 't'], ['provinsi', 'Provinsi', 't'], ['nama_wali', 'Nama wali', 't'], ['pekerjaan_wali', 'Pekerjaan wali', 't'], ['alamat_wali', 'Alamat wali', 'a', 0, 1]], kunci: 'id' },
    guru: { judul: 'Guru', kol: [['id', 'ID'], ['nip', 'NIP'], ['nama', 'Nama'], ['email', 'Email']], f: [['id', 'ID Guru (mis. G1)', 't'], ['nip', 'NIP', 't'], ['nama', 'Nama lengkap + gelar', 't', 0, 1], ['email', 'Email', 't'], ['hp', 'No. HP', 't']] },
    kelas: { judul: 'Kelas', kol: [['id', 'Kode'], ['nama', 'Nama'], ['tingkat', 'Tingkat'], ['wali_guru_id', 'Wali kelas', 'guru'], ['tahun', 'Tahun']], f: [['id', 'Kode kelas (mis. 8A)', 't'], ['nama', 'Nama kelas', 't'], ['tingkat', 'Tingkat (7/8/9)', 'n'], ['wali_guru_id', 'Wali kelas', 's', 'guru'], ['tahun', 'Tahun pelajaran', 't']] },
    mapel: { judul: 'Mata Pelajaran', kol: [['urutan', 'No'], ['id', 'Kode'], ['nama', 'Nama'], ['singkat', 'Singkatan'], ['kelompok', 'Kelompok']], f: [['id', 'Kode (mis. MAT)', 't'], ['nama', 'Nama mata pelajaran', 't', 0, 1], ['singkat', 'Singkatan', 't'], ['urutan', 'Urutan di raport', 'n'], ['kelompok', 'Kelompok', 's', 'kelompok']] },
    ekskul: { judul: 'Ekstrakurikuler', kol: [['id', 'Kode'], ['nama', 'Nama'], ['pembina_guru_id', 'Pembina', 'guru']], f: [['id', 'Kode (mis. EK1)', 't'], ['nama', 'Nama kegiatan', 't'], ['pembina_guru_id', 'Pembina', 's', 'guru']] },
    tp: { judul: 'Tujuan Pembelajaran', kol: [['mapel_id', 'Mapel', 'mapel'], ['tingkat', 'Kls'], ['semester', 'Sem'], ['kode', 'Kode'], ['deskripsi', 'Deskripsi TP', 'w']], f: [['mapel_id', 'Mata pelajaran', 's', 'mapel'], ['tingkat', 'Tingkat', 'n'], ['semester', 'Semester', 's', 'smt'], ['kode', 'Kode TP (mis. 1.1)', 't'], ['deskripsi', 'Deskripsi TP — lanjutan kalimat "…dalam"', 'a', 0, 1]], bukaId: 1 },
    pengampu: { judul: 'Pengampu', kol: [['guru_id', 'Guru', 'guru'], ['mapel_id', 'Mapel', 'mapel'], ['kelas_id', 'Kelas', 'kelas']], f: [['guru_id', 'Guru', 's', 'guruWajib'], ['mapel_id', 'Mata pelajaran', 's', 'mapel'], ['kelas_id', 'Kelas', 's', 'kelas']], bukaId: 1 },
    pengguna: { judul: 'Pengguna', admin: 1, kol: [['username', 'Username'], ['nama', 'Nama'], ['peran', 'Peran'], ['guru_id', 'Guru', 'guru'], ['aktif', 'Status']], f: [['username', 'Nama pengguna (huruf kecil)', 't'], ['nama', 'Nama tampilan', 't'], ['peran', 'Peran', 's', 'peran'], ['guru_id', 'Terhubung ke guru', 's', 'guru'], ['aktif', 'Status', 's', 'ya'], ['password', 'Kata sandi awal (kosong = dibuat otomatis)', 'p', 0, 1]] }
  };
  function nama(jenis, v) {
    if (jenis === 'guru') { var g = ER.ref().guru.filter(function (x) { return String(x.id) === String(v); })[0]; return g ? g.nama : v || '—'; }
    if (jenis === 'mapel') { var m = ER.ref().mapel.filter(function (x) { return String(x.id) === String(v); })[0]; return m ? m.nama : v; }
    if (jenis === 'kelas') { var k = ER.ref().kelas.filter(function (x) { return String(x.id) === String(v); })[0]; return k ? k.nama : v; }
    return v;
  }
  function fieldHtml(f, val) {
    var key = f[0], lab = f[1], tp = f[2], v = val == null ? '' : val, id = 'f_' + key, h;
    if (tp === 's') { var o = OPT[f[3]](); h = '<select id="' + id + '">' + o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; }
    else if (tp === 'a') h = '<textarea id="' + id + '" rows="3">' + esc(v) + '</textarea>';
    else h = '<input id="' + id + '" type="' + (tp === 'd' ? 'date' : tp === 'n' ? 'number' : tp === 'p' ? 'password' : 'text') + '" value="' + esc(v) + '"' + (tp === 'p' ? ' autocomplete="new-password"' : '') + '>';
    return '<label class="fl' + (f[4] ? ' full' : '') + '">' + esc(lab) + h + '</label>';
  }
  function bisaUbah(tab, row) {
    var me = Sesi.me; if (me.peran === 'admin') return true;
    if (tab === 'tp') return me.pengampu.some(function (p) { return String(p.mapel_id) === String(row ? row.mapel_id : ''); }) || !row && me.pengampu.length > 0;
    return false;
  }
  function parseTabel(teks) {
    var baris = teks.replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); });
    if (baris.length < 2) throw new Error('Tempel minimal 1 baris judul dan 1 baris data.');
    var sep = baris[0].indexOf('\t') > -1 ? '\t' : baris[0].indexOf(';') > -1 ? ';' : ',';
    var alias = { nis: 'id', 'no induk': 'id', 'l/p': 'jk', 'kode': 'kode' };
    var h = baris[0].split(sep).map(function (x) { x = x.trim().toLowerCase(); return alias[x] || x.replace(/\s+/g, '_'); });
    return baris.slice(1).map(function (l) { var c = l.split(sep), o = {}; h.forEach(function (k, i) { if (k) o[k] = (c[i] || '').trim(); }); return o; });
  }
  ER.halaman('master', {
    judul: 'Data Master', kerangka: 'tabel',
    muat: function (q) { var t = q.tab || 'siswa'; return MST[t] && !MST[t].admin ? [['master.list', t === 'siswa' ? { tabel: 'siswa' } : { tabel: t }]] : []; },
    render: function (ctx) {
      var me = Sesi.me, tab = ctx.q.tab || 'siswa', cfg = MST[tab], st = ctx.st;
      if (!cfg || (cfg.admin && me.peran !== 'admin')) { location.hash = '#/master'; return; }
      var tabs = Object.keys(MST).filter(function (k) { return !MST[k].admin || me.peran === 'admin'; });
      var muat = tab === 'pengguna' ? Q('pengguna.list', {}) : Q('master.list', { tabel: tab });
      return muat.then(function (d) {
        if (ctx.basi()) return;
        var rows = d.rows, q = (ctx.q.q || st.q || '').toLowerCase();
        if (ctx.q.q) st.q = ctx.q.q;
        var kf = st.kelas || '';
        function saring() {
          return rows.filter(function (r) {
            if (tab === 'siswa' && kf && String(r.kelas_id) !== kf) return false;
            if (tab === 'tp' && st.mapel && String(r.mapel_id) !== st.mapel) return false;
            return !q || JSON.stringify(r).toLowerCase().indexOf(q) > -1;
          });
        }
        function badan() {
          var h = saring(), admin = me.peran === 'admin';
          return h.length ? h.map(function (r) {
            var tdl = cfg.kol.map(function (c) {
              var v = c[2] && c[2] !== 'w' ? nama(c[2], r[c[0]]) : r[c[0]];
              if (c[0] === 'status' || (tab === 'pengguna' && c[0] === 'aktif')) return '<td><span class="badge ' + (v === 'aktif' || v === 'ya' ? 'bg-ok' : 'bg-bad') + '">' + (v === 'ya' ? 'aktif' : v === 'tidak' ? 'nonaktif' : esc(v)) + '</span></td>';
              return '<td class="' + (c[2] === 'w' ? 'w' : '') + '">' + esc(v) + '</td>';
            }).join('');
            var ubah = bisaUbah(tab, r);
            return '<tr data-id="' + esc(r.id) + '">' + tdl + '<td class="c">' + (ubah ? '<button class="btn sm ic" data-u="' + esc(r.id) + '" title="Ubah" aria-label="Ubah">' + ik('edit', 's') + '</button> ' + (tab === 'pengguna' ? '<button class="btn sm ic" data-reset="' + esc(r.id) + '" title="Reset sandi" aria-label="Reset sandi">' + ik('key', 's') + '</button>' : '<button class="btn sm ic d" data-h="' + esc(r.id) + '" title="Hapus" aria-label="Hapus">' + ik('trash', 's') + '</button>') : '') + '</td></tr>';
          }).join('') : '<tr><td colspan="' + (cfg.kol.length + 1) + '"><div class="empty">' + ik('database') + '<p>Belum ada data' + (q ? ' yang cocok dengan pencarian' : '') + '.</p></div></td></tr>';
        }
        var sisKelas = tab === 'siswa' ? '<label class="fl">Kelas<select id="fk"><option value="">Semua kelas</option>' + ER.opsi(ER.ref().kelas) + '</select></label>' : '';
        var tpMapel = tab === 'tp' ? '<label class="fl">Mapel<select id="fm"><option value="">Semua mapel</option>' + ER.opsi(ER.ref().mapel) + '</select></label>' : '';
        ctx.el.innerHTML = '<div class="ph"><div><h1>Data Master</h1><p>' + (me.peran === 'admin' ? 'Kelola data induk sekolah.' : 'Data dapat dilihat; hubungi admin untuk perubahan.') + '</p></div></div>' +
          '<div class="tabs" role="tablist">' + tabs.map(function (k) { return '<a href="#/master?tab=' + k + '" class="' + (k === tab ? 'on' : '') + '" role="tab">' + MST[k].judul + '</a>'; }).join('') + '</div>' +
          '<div class="bar-f" style="margin-bottom:12px">' + sisKelas + tpMapel + '<label class="fl" style="flex:1;min-width:200px">Cari<input type="search" id="fq" placeholder="Ketik untuk mencari…" value="' + esc(q) + '"></label><div class="row">' +
          (bisaUbah(tab) ? '<button class="btn p" id="tambah">' + ik('plus', 's') + ' Tambah</button>' : '') + (me.peran === 'admin' && tab !== 'pengguna' && tab !== 'ekskul' ? '<button class="btn" id="impor">' + ik('upload', 's') + ' Impor</button>' : '') + '</div></div>' +
          '<div class="tw"><table><thead><tr>' + cfg.kol.map(function (c) { return '<th>' + esc(c[1]) + '</th>'; }).join('') + '<th class="c">Aksi</th></tr></thead><tbody id="tb">' + badan() + '</tbody></table></div><p class="muted sm" id="cnt" style="margin-top:8px"></p>';
        var cnt = function () { $('#cnt', ctx.el).textContent = saring().length + ' dari ' + rows.length + ' data'; }; cnt();
        if ($('#fk', ctx.el)) ER.pilih($('#fk', ctx.el), kf); if ($('#fm', ctx.el)) ER.pilih($('#fm', ctx.el), st.mapel || '');
        var tampilUlang = function () { $('#tb', ctx.el).innerHTML = badan(); cnt(); };
        $('#fq', ctx.el).addEventListener('input', ER.debounce(function () { q = this.value.toLowerCase(); st.q = this.value; tampilUlang(); }, 150));
        if ($('#fk', ctx.el)) $('#fk', ctx.el).addEventListener('change', function () { st.kelas = kf = this.value; tampilUlang(); });
        if ($('#fm', ctx.el)) $('#fm', ctx.el).addEventListener('change', function () { st.mapel = this.value; tampilUlang(); });
        var segarkanDaftar = function (tulisBoot) {
          var minta = [tab === 'pengguna' ? ['pengguna.list', {}] : ['master.list', { tabel: tab }]];
          return { sesudah: minta };
        };
        function form(row) {
          var baru = !row, m = ER.modal('<h2>' + (baru ? 'Tambah ' : 'Ubah ') + esc(cfg.judul) + '</h2><form id="fm" class="fgrid" style="margin-top:12px">' + cfg.f.map(function (f) { var v = row ? row[f[0]] : (baru && f[0] === 'status' ? 'aktif' : (baru && tab === 'tp' && f[0] === 'semester' ? ER.semAktif() : '')); if (tab === 'pengguna' && f[0] === 'password' && row) return ''; return fieldHtml(f, v); }).join('') +
            '<p class="err full" id="fe"></p><div class="ft full"><button type="button" class="btn" data-tutup>Batal</button><button class="btn p" type="submit">' + ik('save', 's') + ' Simpan</button></div></form>');
          if (row && cfg.kunci === 'id') $('#f_id', m.el).readOnly = true;
          if (row && cfg.bukaId) cfg.f.forEach(function (f) { var e = $('#f_' + f[0], m.el); if (e && (tab === 'pengampu' || ['mapel_id', 'tingkat', 'semester', 'kode'].indexOf(f[0]) > -1)) e.disabled = true; });
          $('#fm', m.el).addEventListener('submit', function (e) {
            e.preventDefault();
            var data = row ? { id: row.id } : {}; cfg.f.forEach(function (f) { var el = $('#f_' + f[0], m.el); if (el) data[f[0]] = el.value; });
            var aksi = tab === 'pengguna' ? 'pengguna.simpan' : 'master.simpan', pay = tab === 'pengguna' ? { data: data } : { tabel: tab, data: data, baru: baru };
            var b = $('button[type=submit]', m.el); b.disabled = true;
            T(aksi, pay, { sesudah: segarkanDaftar().sesudah }).then(function (r) {
              m.tutup(); if (r && r.passwordAwal) ER.modal('<h2>Akun dibuat</h2><p>Catat kata sandi awal berikut. <b>Hanya tampil sekali.</b></p><p style="font-size:20px;font-family:monospace;background:var(--surface-2);padding:10px;border-radius:8px">' + esc(r.passwordAwal) + '</p><div class="ft"><button class="btn p" data-tutup>Sudah saya catat</button></div>');
              else ER.toast('Data tersimpan.', 'ok');
              var p = ['kelas', 'mapel', 'ekskul', 'guru'].indexOf(tab) > -1 ? ER.perbaruiBoot() : Promise.resolve(); p.then(function () { ER.Router.tampil(true); });
            }, function (er) { b.disabled = false; $('#fe', m.el).textContent = er.message; });
          });
        }
        ctx.on('click', '#tambah', function () { form(null); });
        ctx.on('click', '[data-u]', function (e, t) { form(rows.filter(function (r) { return String(r.id) === t.dataset.u; })[0]); });
        ctx.on('click', '[data-h]', function (e, t) {
          ER.konfirmasi('Hapus data ini? Tindakan tidak dapat dibatalkan.', 'Hapus').then(function (y) {
            if (!y) return;
            T('master.hapus', { tabel: tab, id: t.dataset.h }, segarkanDaftar()).then(function () { ER.toast('Data dihapus.', 'ok'); var p = ['kelas', 'mapel', 'ekskul', 'guru'].indexOf(tab) > -1 ? ER.perbaruiBoot() : Promise.resolve(); p.then(function () { ER.Router.tampil(true); }); }, ER.galat);
          });
        });
        ctx.on('click', '[data-reset]', function (e, t) {
          ER.konfirmasi('Buat kata sandi baru untuk pengguna ini? Sesi aktifnya akan berakhir.', 'Reset').then(function (y) {
            if (!y) return;
            T('pengguna.resetSandi', { id: t.dataset.reset }).then(function (r) { ER.modal('<h2>Sandi baru</h2><p>Berikan kepada pengguna. <b>Hanya tampil sekali.</b></p><p style="font-size:20px;font-family:monospace;background:var(--surface-2);padding:10px;border-radius:8px">' + esc(r.password) + '</p><div class="ft"><button class="btn p" data-tutup>Selesai</button></div>'); }, ER.galat);
          });
        });
        ctx.on('click', '#impor', function () {
          var cols = cfg.f.map(function (f) { return f[0]; }).join(', ');
          var m = ER.modal('<h2>Impor ' + esc(cfg.judul) + '</h2><p class="muted">Salin dari Excel/Google Sheets (termasuk baris judul kolom), lalu tempel di bawah. Data yang kodenya sudah ada akan diperbarui.</p><p class="sm"><b>Kolom yang dikenali:</b> ' + esc(cols) + '</p><textarea id="ti" rows="8" placeholder="id&#9;nama&#9;kelas_id…" style="font-family:monospace;font-size:12px"></textarea><p class="err" id="ie"></p><div class="ft"><button class="btn" data-tutup>Batal</button><button class="btn p" id="go">' + ik('upload', 's') + ' Impor</button></div>');
          $('#go', m.el).addEventListener('click', function () {
            var baris; try { baris = parseTabel($('#ti', m.el).value); } catch (x) { $('#ie', m.el).textContent = x.message; return; }
            this.disabled = true;
            T('master.impor', { tabel: tab, baris: baris }, segarkanDaftar()).then(function (r) {
              m.tutup(); ER.toast('Impor selesai: ' + r.baru + ' baru, ' + r.ubah + ' diperbarui' + (r.gagal.length ? ', ' + r.gagal.length + ' gagal' : '') + '.', r.gagal.length ? 'wr' : 'ok');
              if (r.gagal.length) ER.modal('<h2>Baris yang gagal</h2><div class="lst">' + r.gagal.slice(0, 30).map(function (g) { return '<div><span>Baris ' + g.baris + '</span><span class="err">' + esc(g.pesan) + '</span></div>'; }).join('') + '</div><div class="ft"><button class="btn p" data-tutup>Tutup</button></div>');
              var p = ['kelas', 'mapel', 'ekskul', 'guru'].indexOf(tab) > -1 ? ER.perbaruiBoot() : Promise.resolve(); p.then(function () { ER.Router.tampil(true); });
            }, function (er) { $('#ie', m.el).textContent = er.message; $('#go', m.el).disabled = false; });
          });
        });
      });
    }
  });

  /* ================= PENGATURAN ================= */
  var SEKSI = [
    ['Identitas Sekolah', 'school', [['sekolah_nama', 'Nama sekolah'], ['npsn', 'NPSN'], ['nss', 'NSS'], ['alamat', 'Alamat'], ['kelurahan', 'Kelurahan/Desa'], ['kecamatan', 'Kecamatan'], ['kabupaten', 'Kabupaten/Kota'], ['provinsi', 'Provinsi'], ['kode_pos', 'Kode pos'], ['telp', 'Telepon'], ['email', 'Email'], ['website', 'Website'], ['kepsek_nama', 'Nama kepala sekolah'], ['kepsek_nip', 'NIP kepala sekolah']]],
    ['Tahun & Semester', 'calendar', [['tahun_pelajaran', 'Tahun pelajaran'], ['semester_aktif', 'Semester aktif', 's', [['1', 'Semester 1'], ['2', 'Semester 2']]], ['fase', 'Fase']]],
    ['Tanggal Penting', 'calendar', [['tgl_sts1', 'STS 1', 'd'], ['tgl_sas1', 'SAS 1', 'd'], ['tgl_sts2', 'STS 2', 'd'], ['tgl_sas2', 'SAS 2', 'd'], ['tempat_raport', 'Tempat pembagian raport'], ['tgl_raport_1', 'Tanggal raport semester 1', 'd'], ['tgl_raport_2', 'Tanggal raport semester 2', 'd']]],
    ['Rumus Nilai & Predikat', 'chart', [['kktp', 'KKTP (batas tuntas)', 'n'], ['pred_a', 'Batas bawah A', 'n'], ['pred_b', 'Batas bawah B', 'n'], ['pred_c', 'Batas bawah C', 'n'], ['bobot_nf', 'Bobot Formatif (NF)', 'n'], ['bobot_ns', 'Bobot Sumatif (NS)', 'n'], ['bobot_sts', 'Bobot STS', 'n'], ['bobot_sas', 'Bobot SAS', 'n']]],
    ['Kunci Periode Input Nilai', 'lock', [['kunci_sem1', 'Semester 1', 's', [['tidak', 'Terbuka'], ['ya', 'Terkunci']]], ['kunci_sem2', 'Semester 2', 's', [['tidak', 'Terbuka'], ['ya', 'Terkunci']]]]]
  ];
  ER.halaman('pengaturan', {
    judul: 'Pengaturan', kerangka: 'tabel', segarkan: false,
    muat: function () { return []; },
    render: function (ctx) {
      var P = Sesi.boot.pengaturan;
      ctx.el.innerHTML = '<div class="ph"><div><h1>Pengaturan</h1><p>Identitas sekolah, rumus nilai, tanggal penting, dan kunci periode.</p></div><button class="btn p" id="simpan">' + ik('save', 's') + ' Simpan perubahan</button></div><div class="grid g2" style="align-items:start">' +
        SEKSI.map(function (s) {
          return '<div class="card"><h2 style="display:flex;gap:8px;align-items:center;margin-bottom:12px">' + ik(s[1]) + esc(s[0]) + '</h2><div class="fgrid">' + s[2].map(function (f) {
            var v = P[f[0]] == null ? '' : P[f[0]], tp = f[2];
            var inp = tp === 's' ? '<select data-k="' + f[0] + '">' + f[3].map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' : '<input data-k="' + f[0] + '" type="' + (tp === 'd' ? 'date' : tp === 'n' ? 'number' : 'text') + '" value="' + esc(v) + '"' + (tp === 'n' ? ' min="0" max="100" step="any"' : '') + '>';
            return '<label class="fl' + (f[0] === 'alamat' || f[0] === 'sekolah_nama' ? ' full' : '') + '">' + esc(f[1]) + inp + '</label>';
          }).join('') + '</div></div>';
        }).join('') +
        '<div class="card"><h2 style="display:flex;gap:8px;align-items:center;margin-bottom:6px">' + ik('upload') + 'Impor Siswa dari Raport Lama</h2><p class="muted">Unggah file raport lama ke Google Drive → klik kanan → <b>Buka dengan Google Spreadsheet</b>. Tempel ID/URL-nya di sini. Berkas lama tidak diubah.</p>' +
        '<label class="fl">ID atau URL Spreadsheet lama<input type="text" id="msrc" placeholder="https://docs.google.com/spreadsheets/d/…"></label><div class="row" style="margin-top:10px"><button class="btn" id="pindai">Pindai (simulasi)</button><button class="btn p" id="impor" disabled>Impor sekarang</button></div><div id="hmig" style="margin-top:12px"></div></div></div>';
      var ambil = function () { var o = {}; $$('[data-k]', ctx.el).forEach(function (e) { o[e.dataset.k] = e.value; }); return o; };
      ctx.on('click', '#simpan', function (e, b) {
        b.disabled = true;
        T('pengaturan.simpan', { nilai: ambil() }).then(function () { return ER.perbaruiBoot(); }).then(function () { ER.toast('Pengaturan disimpan.', 'ok'); ER.Shell.gambar(); b.disabled = false; }, function (er) { b.disabled = false; ER.galat(er); });
      });
      var tampil = function (r, dry) {
        $('#hmig', ctx.el).innerHTML = '<div class="card flat"><b>Kelas ' + esc(r.kelas) + '</b> · ' + r.total + ' siswa terbaca<br><span class="badge bg-ok">' + r.baru + ' baru</span> <span class="badge bg-info">' + r.ubah + ' diperbarui</span> <span class="badge">' + r.lewati + ' dilewati</span>' + (r.kelasBaru ? ' <span class="badge bg-warn">kelas baru dibuat</span>' : '') + '<p class="muted sm" style="margin:8px 0 0">' + (dry ? 'Ini hanya simulasi — belum ada data yang ditulis.' : 'Impor selesai.') + '</p></div>';
      };
      ctx.on('click', '#pindai', function (e, b) {
        var s = $('#msrc', ctx.el).value.trim(); if (!s) { ER.toast('Isi ID/URL spreadsheet terlebih dahulu.', 'wr'); return; }
        b.disabled = true; T('migrasi.pindai', { sumber: s }, { batasMs: 120000 }).then(function (r) { b.disabled = false; tampil(r, true); $('#impor', ctx.el).disabled = false; }, function (er) { b.disabled = false; ER.galat(er); });
      });
      ctx.on('click', '#impor', function (e, b) {
        var s = $('#msrc', ctx.el).value.trim(); b.disabled = true;
        T('migrasi.impor', { sumber: s }, { batasMs: 120000 }).then(function (r) { tampil(r, false); ER.perbaruiBoot(); ER.toast('Impor siswa selesai.', 'ok'); }, function (er) { b.disabled = false; ER.galat(er); });
      });
    }
  });
})();
