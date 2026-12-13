/* hal-wali.js — Absensi, Catatan Wali, Kenaikan Kelas, Rekap Nilai, Cetak Raport */
(function () {
  'use strict';
  var ER = window.ER, $ = ER.$, $$ = ER.$$, esc = ER.esc, ik = ER.ik, Q = ER.Q, T = ER.T, Sesi = ER.Sesi;
  function kosong(ikon, teks) { return '<div class="card empty">' + ik(ikon) + '<p>' + teks + '</p></div>'; }
  function pilihSemester(v) { return '<label class="fl">Semester<select id="sSem"><option value="1"' + (v === '1' ? ' selected' : '') + '>Semester 1</option><option value="2"' + (v === '2' ? ' selected' : '') + '>Semester 2</option></select></label>'; }
  function pilihKelas(daftar, v) { return '<label class="fl">Kelas<select id="sKel">' + daftar.map(function (k) { return '<option value="' + esc(k.id) + '"' + (String(k.id) === String(v) ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select></label>'; }
  function awal(ctx, kelas) { var st = ctx.st; st.semester = ctx.q.semester || st.semester || ER.semAktif(); st.kelas = kelas.some(function (k) { return String(k.id) === String(st.kelas); }) ? st.kelas : (kelas[0] ? String(kelas[0].id) : ''); return st; }
  function bind(ctx, extra) { ctx.on('change', '#sSem,#sKel' + (extra || ''), function (e, t) { if (t.id === 'sSem') ctx.st.semester = t.value; if (t.id === 'sKel') ctx.st.kelas = t.value; if (t.dataset.k) ctx.st[t.dataset.k] = t.value; ER.Router.tampil(); }); }
  var judulKosong = function (j) { return '<div class="ph"><h1>' + j + '</h1></div>' + kosong('school', 'Halaman ini untuk wali kelas. Anda belum ditetapkan sebagai wali kelas — hubungi admin.'); };

  /* ================= ABSENSI ================= */
  ER.halaman('absensi', {
    judul: 'Absensi', kerangka: 'tabel', segarkan: false, muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasWali(), st = awal(ctx, kelas); if (!kelas.length) { ctx.el.innerHTML = judulKosong('Absensi'); return; }
      var qp = { kelas_id: st.kelas, semester: st.semester };
      return Q('absensi.get', qp).then(function (d) {
        if (ctx.basi()) return; var dirty = {}, bln = String(ctx.q.bulan || st.bulan || d.bulan[0].n);
        if (!d.bulan.some(function (b) { return String(b.n) === bln; })) bln = String(d.bulan[0].n); st.bulan = bln;
        function jml(s, k) { var t = 0; d.bulan.forEach(function (b) { var v = s.d[b.n][k]; t += Number(v) || 0; }); return t; }
        function baris() { return d.siswa.map(function (s, i) { var x = s.d[bln]; return '<tr data-sid="' + esc(s.id) + '"><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><b>' + esc(s.nama) + '</b></td>' + ['s', 'i', 'a'].map(function (k) { return '<td class="c"><input class="n" type="number" inputmode="numeric" min="0" max="31" step="1" data-k="' + k + '" value="' + esc(x[k]) + '"></td>'; }).join('') + '<td class="c" data-t="s">' + jml(s, 's') + '</td><td class="c" data-t="i">' + jml(s, 'i') + '</td><td class="c" data-t="a">' + jml(s, 'a') + '</td></tr>'; }).join(''); }
        ctx.el.innerHTML = '<div class="ph"><div><h1>Absensi · Kelas ' + esc(d.kelas) + '</h1><p>Jumlah hari tidak hadir per bulan: Sakit (S), Izin (I), Tanpa Keterangan (A).</p></div><div class="row"><span class="sv" id="sv"></span><button class="btn p" id="simpan">' + ik('save', 's') + ' Simpan</button></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '</div></div>' +
          '<div class="tabs" role="tablist">' + d.bulan.map(function (b) { return '<a href="#" data-b="' + b.n + '" class="' + (String(b.n) === bln ? 'on' : '') + '" role="tab">' + b.nama + '</a>'; }).join('') + '</div>' +
          '<div class="tw"><table><thead><tr><th class="c stk1">No</th><th class="stk2">Nama</th><th class="c">Sakit</th><th class="c">Izin</th><th class="c">Alpa</th><th class="c">Σ Sakit</th><th class="c">Σ Izin</th><th class="c">Σ Alpa</th></tr></thead><tbody id="tb">' + baris() + '</tbody></table></div><p class="muted sm" style="margin-top:8px">Kolom Σ = total satu semester. Pindah bulan tidak menghapus isian — tekan Simpan.</p>';
        bind(ctx);
        ctx.on('click', '[data-b]', function (e, t) { e.preventDefault(); bln = st.bulan = t.dataset.b; $$('.tabs a', ctx.el).forEach(function (a) { a.classList.toggle('on', a === t); }); $('#tb', ctx.el).innerHTML = baris(); });
        ctx.on('input', 'input.n', function (e, t) {
          var tr = t.closest('tr'), sid = tr.dataset.sid, s = d.siswa.filter(function (x) { return String(x.id) === sid; })[0], v = t.value, bad = v !== '' && (!/^\d+$/.test(v) || +v > 31); t.classList.toggle('x', bad); if (bad) return;
          s.d[bln][t.dataset.k] = v === '' ? '' : +v; dirty[sid + '|' + bln] = { siswa_id: sid, bulan: +bln, sakit: s.d[bln].s, izin: s.d[bln].i, alpa: s.d[bln].a };
          ['s', 'i', 'a'].forEach(function (k) { $('[data-t=' + k + ']', tr).textContent = jml(s, k); }); $('#sv', ctx.el).textContent = 'Belum disimpan…';
        });
        ctx.on('click', '#simpan', function (e, b) {
          var baris = Object.keys(dirty).map(function (k) { return dirty[k]; }); if (!baris.length) { ER.toast('Tidak ada perubahan.'); return; }
          b.disabled = true; T('absensi.simpan', { kelas_id: st.kelas, semester: st.semester, baris: baris }, { sesudah: [['absensi.get', qp]] }).then(function () { b.disabled = false; dirty = {}; $('#sv', ctx.el).textContent = '✓ Tersimpan'; ER.toast('Absensi tersimpan.', 'ok'); }, function (er) { b.disabled = false; ER.galat(er); });
        });
      });
    }
  });

  /* ================= CATATAN WALI ================= */
  ER.halaman('catatan', {
    judul: 'Catatan Wali', kerangka: 'tabel', segarkan: false, muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasWali(), st = awal(ctx, kelas); if (!kelas.length) { ctx.el.innerHTML = judulKosong('Catatan Wali'); return; }
      var qp = { kelas_id: st.kelas, semester: st.semester };
      return Q('catatan.get', qp).then(function (d) {
        if (ctx.basi()) return; var dirty = {};
        ctx.el.innerHTML = '<div class="ph"><div><h1>Catatan Wali · Kelas ' + esc(d.kelas) + '</h1><p>Catatan wali kelas dan tanggapan orang tua yang tercetak pada raport.</p></div><div class="row"><span class="sv" id="sv"></span><button class="btn v" id="semua">' + ik('sparkles', 's') + ' Isi otomatis yang kosong</button><button class="btn p" id="simpan">' + ik('save', 's') + ' Simpan</button></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '</div></div><div class="grid g2">' +
          d.siswa.map(function (s) { return '<div class="card" data-sid="' + esc(s.id) + '"><div class="row" style="justify-content:space-between"><b>' + esc(s.nama) + '</b><span class="badge">' + (s.rata == null ? 'nilai belum ada' : 'rata-rata ' + ER.fmtNum(s.rata, 1)) + '</span></div>' +
            '<label class="fl" style="margin-top:10px">Catatan wali kelas<textarea data-f="catatan" maxlength="700" rows="3">' + esc(s.catatan) + '</textarea></label><button class="btn sm v" data-saran="' + esc(s.id) + '" style="margin:6px 0">' + ik('sparkles', 's') + ' Isi otomatis</button>' +
            '<label class="fl">Tanggapan orang tua/wali<textarea data-f="tanggapan" maxlength="500" rows="2">' + esc(s.tanggapan) + '</textarea></label></div>'; }).join('') + '</div>';
        bind(ctx);
        var tandai = function (card) { var sid = card.dataset.sid; dirty[sid] = { siswa_id: sid, catatan: $('[data-f=catatan]', card).value, tanggapan: $('[data-f=tanggapan]', card).value }; $('#sv', ctx.el).textContent = 'Belum disimpan…'; };
        ctx.on('input', 'textarea', function (e, t) { tandai(t.closest('.card')); });
        var isi = function (sid, timpa) { var s = d.siswa.filter(function (x) { return String(x.id) === String(sid); })[0], card = $('[data-sid="' + sid + '"]', ctx.el), ta = $('[data-f=catatan]', card); if (s.saran && (timpa || !ta.value.trim())) { ta.value = s.saran; tandai(card); } };
        ctx.on('click', '[data-saran]', function (e, t) { isi(t.dataset.saran, true); });
        ctx.on('click', '#semua', function () { d.siswa.forEach(function (s) { isi(s.id, false); }); ER.toast('Catatan otomatis diisi — periksa dan sesuaikan sebelum menyimpan.', 'ok'); });
        ctx.on('click', '#simpan', function (e, b) {
          var baris = Object.keys(dirty).map(function (k) { return dirty[k]; }); if (!baris.length) { ER.toast('Tidak ada perubahan.'); return; }
          b.disabled = true; T('catatan.simpan', { kelas_id: st.kelas, semester: st.semester, baris: baris }, { sesudah: [['catatan.get', qp]] }).then(function () { b.disabled = false; dirty = {}; $('#sv', ctx.el).textContent = '✓ Tersimpan'; ER.toast('Catatan tersimpan.', 'ok'); }, function (er) { b.disabled = false; ER.galat(er); });
        });
      });
    }
  });

  /* ================= KENAIKAN KELAS ================= */
  ER.halaman('kenaikan', {
    judul: 'Kenaikan Kelas', kerangka: 'tabel', segarkan: false, muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasWali(), st = awal(ctx, kelas); if (!kelas.length) { ctx.el.innerHTML = judulKosong('Kenaikan Kelas'); return; }
      var qp = { kelas_id: st.kelas };
      return Q('keputusan.get', qp).then(function (d) {
        if (ctx.basi()) return; var dirty = {}, naik = Number(d.tingkat) >= 9 ? 'Lulus' : 'Naik ke kelas ' + (Number(d.tingkat) + 1);
        ctx.el.innerHTML = '<div class="ph"><div><h1>Kenaikan Kelas · Kelas ' + esc(d.kelas) + '</h1><p>Keputusan tercetak pada raport Semester 2 (SAS). KKTP ' + d.kktp + '.</p></div><div class="row"><span class="sv" id="sv"></span><button class="btn p" id="simpan">' + ik('save', 's') + ' Simpan</button></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + '</div></div>' +
          '<div class="tw"><table><thead><tr><th class="c stk1">No</th><th class="stk2">Nama</th><th class="c">Rata Sem 1</th><th class="c">Rata Sem 2</th><th class="c">Mapel &lt; KKTP (S1/S2)</th><th>Keputusan</th></tr></thead><tbody>' +
          d.siswa.map(function (s, i) { return '<tr data-sid="' + esc(s.id) + '"><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><b>' + esc(s.nama) + '</b></td><td class="c">' + ER.fmtNum(s.rata1, 2) + '</td><td class="c">' + ER.fmtNum(s.rata2, 2) + '</td><td class="c">' + (s.bawah1 ? '<span class="badge bg-warn">' + s.bawah1 + '</span>' : '0') + ' / ' + (s.bawah2 ? '<span class="badge bg-warn">' + s.bawah2 + '</span>' : '0') + '</td><td><select data-k><option value="">— belum diputuskan —</option><option value="naik"' + (s.keputusan === 'naik' ? ' selected' : '') + '>' + naik + '</option><option value="tinggal"' + (s.keputusan === 'tinggal' ? ' selected' : '') + '>Tinggal di kelas ' + d.tingkat + '</option></select></td></tr>'; }).join('') + '</tbody></table></div>';
        bind(ctx);
        ctx.on('change', '[data-k]', function (e, t) { var sid = t.closest('tr').dataset.sid; dirty[sid] = { siswa_id: sid, keputusan: t.value }; $('#sv', ctx.el).textContent = 'Belum disimpan…'; });
        ctx.on('click', '#simpan', function (e, b) {
          var baris = Object.keys(dirty).map(function (k) { return dirty[k]; }); if (!baris.length) { ER.toast('Tidak ada perubahan.'); return; }
          b.disabled = true; T('keputusan.simpan', { kelas_id: st.kelas, baris: baris }, { sesudah: [['keputusan.get', qp]] }).then(function () { b.disabled = false; dirty = {}; $('#sv', ctx.el).textContent = '✓ Tersimpan'; ER.toast('Keputusan tersimpan.', 'ok'); }, function (er) { b.disabled = false; ER.galat(er); });
        });
      });
    }
  });

  /* ================= REKAP NILAI ================= */
  function grafik(d) {
    var kk = d.kktp, w = Math.max(520, d.mapel.length * 64 + 40), h = 220, pad = 28, bw = Math.min(40, (w - 2 * pad) / d.mapel.length - 14);
    var g = d.mapel.map(function (m, i) {
      var v = d.rataMapel[m.id], mx = d.maxMapel[m.id], x = pad + i * ((w - 2 * pad) / d.mapel.length) + 7, tinggi = v === null ? 0 : (h - 50) * v / 100;
      return '<g><rect x="' + x + '" y="' + (h - 24 - tinggi) + '" width="' + bw + '" height="' + tinggi + '" rx="4" fill="' + (mx !== null && mx >= 90 ? '#10b981' : '#1e6fe8') + '"/><text x="' + (x + bw / 2) + '" y="' + (h - 28 - tinggi) + '" font-size="10" text-anchor="middle" fill="#1f2937">' + (v === null ? '' : ER.fmtNum(v)) + '</text><text x="' + (x + bw / 2) + '" y="' + (h - 8) + '" font-size="10" text-anchor="middle" fill="#6b7280">' + esc(m.singkat.length > 9 ? m.singkat.slice(0, 8) + '…' : m.singkat) + '</text></g>';
    }).join('');
    var ky = h - 24 - (h - 50) * kk / 100;
    return '<div style="overflow:auto"><svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="Rata-rata nilai kelas per mata pelajaran"><line x1="' + pad + '" x2="' + (w - pad) + '" y1="' + ky + '" y2="' + ky + '" stroke="#dc2626" stroke-dasharray="4 4"/><text x="' + (w - pad) + '" y="' + (ky - 4) + '" font-size="10" text-anchor="end" fill="#dc2626">KKTP ' + kk + '</text>' + g + '</svg></div>';
  }
  ER.halaman('rekap', {
    judul: 'Rekap Nilai', kerangka: 'tabel', muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasWali(), st = awal(ctx, kelas); st.jenis = ctx.q.jenis || st.jenis || 'sas'; if (!kelas.length) { ctx.el.innerHTML = judulKosong('Rekap Nilai'); return; }
      return Q('rekap.kelas', { kelas_id: st.kelas, semester: st.semester, jenis: st.jenis }).then(function (d) {
        if (ctx.basi()) return;
        var kk = d.kktp, judul = 'Rekap Nilai Akhir Raport — Kelas ' + d.kelas.nama + ' (Semester ' + d.semester + ' · ' + d.tahun + ')';
        var tbl = d.siswa.length ? '<div class="tw"><table><thead><tr><th class="c stk1">No</th><th class="stk2">Nama Siswa &amp; NIS</th>' + d.mapel.map(function (m) { return '<th class="c" title="' + esc(m.nama) + '">' + esc(m.singkat) + '</th>'; }).join('') + '<th class="c">S</th><th class="c">I</th><th class="c">A</th><th class="c">Jumlah</th><th class="c">Rata-rata</th><th class="c">Rank</th></tr></thead><tbody>' +
          d.siswa.map(function (s, i) { return '<tr><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><b>' + esc(s.nama) + '</b><br><span class="muted sm">' + esc(s.id) + '</span></td>' + d.mapel.map(function (m) { var x = s.nilai[m.id]; return x.n === null ? '<td class="c muted">—</td>' : '<td class="p' + x.p + '">' + x.n + '</td>'; }).join('') + '<td class="c">' + s.sakit + '</td><td class="c">' + s.izin + '</td><td class="c">' + s.alpa + '</td><td class="c">' + ER.fmtNum(s.jumlah, 0) + '</td><td class="c b">' + ER.fmtNum(s.rata, 2) + '</td><td class="c">' + (s.peringkat || '—') + '</td></tr>'; }).join('') +
          '</tbody><tfoot><tr><td class="stk1"></td><td class="stk2 b">Rata-rata kelas</td>' + d.mapel.map(function (m) { var v = d.rataMapel[m.id]; return '<td class="c b">' + ER.fmtNum(v) + '</td>'; }).join('') + '<td colspan="4"></td><td class="c b">' + ER.fmtNum(d.rataKelas, 2) + '</td><td></td></tr></tfoot></table></div>' : kosong('users', 'Belum ada siswa di kelas ini.');
        ctx.el.innerHTML = '<div class="noprint"><div class="ph"><div><h1>Rekap Nilai Akhir Raport</h1><p>Seluruh nilai mata pelajaran, kehadiran, dan rata-rata per siswa.</p></div><div class="row"><button class="btn" id="xls">' + ik('download', 's') + ' Unduh Excel (CSV)</button><button class="btn p" id="pdf">' + ik('print', 's') + ' Cetak / Simpan PDF</button></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '<label class="fl">Jenis nilai<select id="sJns"><option value="sas"' + (st.jenis === 'sas' ? ' selected' : '') + '>SAS (akhir semester)</option><option value="sts"' + (st.jenis === 'sts' ? ' selected' : '') + '>STS (tengah semester)</option></select></label>' +
          '<div class="leg" style="margin:0"><span class="badge pA">A ≥ ' + Sesi.boot.pengaturan.pred_a + '</span><span class="badge pB">B ≥ ' + Sesi.boot.pengaturan.pred_b + '</span><span class="badge pC">C ≥ ' + Sesi.boot.pengaturan.pred_c + '</span><span class="badge pD">D</span></div></div></div></div>' +
          '<div class="rekap-print"><div class="card" style="margin-bottom:16px"><h2>' + esc(judul) + '</h2><p class="muted">Nilai akhir ' + d.jenis.toUpperCase() + '. S/I/A = total Sakit/Izin/Alpa satu semester. Mapel yang belum lengkap tampil “—”.</p></div>' + tbl +
          '<div class="card" style="margin-top:16px"><h2>Rata-rata Nilai Kelas per Mata Pelajaran</h2><p class="muted">Hijau: ada siswa bernilai ≥ 90 · Garis merah: KKTP ' + kk + '</p>' + grafik(d) + '</div></div>';
        bind(ctx); $('#sJns', ctx.el).addEventListener('change', function () { st.jenis = this.value; ER.Router.tampil(); });
        $('#xls', ctx.el).addEventListener('click', function () {
          var h = ['No', 'NIS', 'Nama'].concat(d.mapel.map(function (m) { return m.nama; }), ['Sakit', 'Izin', 'Alpa', 'Jumlah', 'Rata-rata', 'Peringkat']);
          ER.unduhCsv('rekap-nilai-' + d.kelas.nama + '-sem' + d.semester + '-' + d.jenis + '.csv', [[judul], h].concat(d.siswa.map(function (s, i) { return [i + 1, s.id, s.nama].concat(d.mapel.map(function (m) { return s.nilai[m.id].n === null ? '' : s.nilai[m.id].n; }), [s.sakit, s.izin, s.alpa, s.jumlah === null ? '' : s.jumlah, s.rata === null ? '' : s.rata, s.peringkat || '']); })));
        });
        $('#pdf', ctx.el).addEventListener('click', function () { document.body.classList.add('cetak-rekap'); setTimeout(function () { window.print(); }, 50); });
      });
    }
  });
  window.addEventListener('afterprint', function () { document.body.classList.remove('cetak-rekap'); });

  /* ================= CETAK RAPORT ================= */
  var BAGIAN = { seni: 'Seni, Budaya, dan Prakarya', pilihan: 'Mata Pelajaran Pilihan' };
  function tglRaport(P, sem) { return ER.tglId(P['tgl_raport_' + sem] || ''); }
  function kertasCover(d, s) {
    var P = d.sekolah;
    return '<section class="kertas"><div class="cover"><h2 style="margin:0">PEMERINTAH ' + esc((P.kabupaten || '').toUpperCase()) + '</h2><h1>LAPORAN HASIL BELAJAR<br>(RAPOR)</h1><p style="margin:30px 0 6px">Nama Peserta Didik</p><div class="nm">' + esc(s.nama) + '</div><p>NISN / NIS: ' + esc(s.nisn || '-') + ' / ' + esc(s.id) + '</p><div style="margin-top:50px"><b style="font-size:20px">' + esc((P.sekolah_nama || '').toUpperCase()) + '</b><br>' + esc(P.alamat) + (P.kelurahan ? ', ' + esc(P.kelurahan) : '') + '<br>' + esc(P.kecamatan) + ', ' + esc(P.kabupaten) + ', ' + esc(P.provinsi) + ' ' + esc(P.kode_pos) + '</div></div></section>';
  }
  function kertasIdentitas(d, s) {
    var i = s.identitas || {}, P = d.sekolah, bar = function (l, v) { return '<tr><td style="width:36%">' + l + '</td><td style="width:4%">:</td><td>' + esc(v == null || v === '' ? '-' : v) + '</td></tr>'; };
    var ttl = (i.tempat_lahir || '-') + ', ' + (ER.tglId(i.tgl_lahir) || '-');
    return '<section class="kertas"><h1>Identitas Peserta Didik</h1><table class="idn">' + bar('Nama Peserta Didik', s.nama) + bar('NISN / NIS', (s.nisn || '-') + ' / ' + s.id) + bar('Tempat, Tanggal Lahir', ttl) + bar('Jenis Kelamin', i.jk === 'L' ? 'Laki-laki' : i.jk === 'P' ? 'Perempuan' : '-') + bar('Agama', i.agama) + bar('Pendidikan Sebelumnya', i.pendidikan_sebelumnya) + bar('Alamat Peserta Didik', [i.alamat, i.kelurahan, i.kecamatan, i.kabupaten, i.provinsi].filter(Boolean).join(', ')) +
      bar('Nama Ayah', i.nama_ayah) + bar('Nama Ibu', i.nama_ibu) + bar('Pekerjaan Ayah', i.pekerjaan_ayah) + bar('Pekerjaan Ibu', i.pekerjaan_ibu) + bar('Nama Wali', i.nama_wali) + bar('Pekerjaan Wali', i.pekerjaan_wali) + bar('Alamat Wali', i.alamat_wali) + bar('Diterima di sekolah ini pada kelas', d.kelas.nama) + '</table>' +
      '<div class="ttd" style="grid-template-columns:1fr 1fr;margin-top:40px"><div></div><div>' + esc(P.tempat_raport || '') + ', ' + esc(tglRaport(P, 1) || '………………') + '<br>Kepala Sekolah<br><br><br><br><u>' + esc(P.kepsek_nama || '………………………') + '</u><br>NIP. ' + esc(P.kepsek_nip || '-') + '</div></div></section>';
  }
  function kertasRaport(d, s) {
    var P = d.sekolah, no = 0, baris = '', lastK = '';
    d.mapel.forEach(function (m) {
      var x = s.nilai[m.id] || {}, kel = m.kelompok || 'wajib';
      if (kel !== 'wajib' && kel !== lastK) { baris += '<tr><td style="text-align:center">' + (++no) + '</td><td colspan="3"><b>' + esc(BAGIAN[kel] || kel) + '</b></td></tr>'; }
      lastK = kel;
      baris += '<tr><td style="text-align:center">' + (kel === 'wajib' ? ++no : '') + '</td><td>' + (kel === 'wajib' ? '' : '&nbsp;&nbsp;&nbsp;') + esc(m.nama) + '</td><td style="text-align:center"><b>' + (x.akhir == null ? '—' : x.akhir) + '</b></td><td>' + esc(x.narasi || '') + '</td></tr>';
    });
    var eks = s.ekskul.length ? s.ekskul.map(function (e, i) { return '<tr><td style="text-align:center">' + (i + 1) + '</td><td>' + esc(e.nama) + '</td><td style="text-align:center">' + esc(e.predikat) + '</td><td>' + esc(e.deskripsi || e.teks) + '</td></tr>'; }).join('') : '<tr><td style="text-align:center">1</td><td colspan="3">-</td></tr>';
    var jenis = d.jenis === 'sts' ? 'Sumatif Tengah Semester (STS)' : 'Sumatif Akhir Semester (SAS)';
    var tg = tglRaport(P, d.semester);
    return '<section class="kertas"><h1>Laporan Hasil Belajar (Rapor)<br><span style="font-size:12px;text-transform:none">' + jenis + '</span></h1>' +
      '<table class="idn" style="margin-bottom:8px"><tr><td style="width:18%">Nama Murid</td><td style="width:32%">: <b>' + esc(s.nama) + '</b></td><td style="width:16%">Kelas</td><td>: ' + esc(d.kelas.nama) + '</td></tr><tr><td>NISN / NIS</td><td>: ' + esc(s.nisn || '-') + ' / ' + esc(s.id) + '</td><td>Fase</td><td>: ' + esc(P.fase) + '</td></tr><tr><td>Sekolah</td><td>: ' + esc(P.sekolah_nama) + '</td><td>Semester</td><td>: ' + d.semester + '</td></tr><tr><td>Alamat</td><td>: ' + esc(P.alamat) + '</td><td>Tahun Pelajaran</td><td>: ' + esc(P.tahun_pelajaran) + '</td></tr></table>' +
      '<table><thead><tr><th style="width:5%">No</th><th style="width:26%">Mata Pelajaran</th><th style="width:10%">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>' + baris + '</tbody></table>' +
      '<p style="margin:10px 0 2px"><b>Kokurikuler</b></p><div class="box">' + esc(s.kokurikuler || '-') + '</div>' +
      '<p style="margin:10px 0 2px"><b>Ekstrakurikuler</b></p><table><thead><tr><th style="width:5%">No</th><th style="width:26%">Kegiatan</th><th style="width:10%">Predikat</th><th>Keterangan</th></tr></thead><tbody>' + eks + '</tbody></table>' +
      '<div style="display:grid;grid-template-columns:1fr 1.6fr;gap:12px;margin-top:10px"><div><p style="margin:0 0 2px"><b>Ketidakhadiran</b></p><table><tr><td>Sakit</td><td style="text-align:center">' + s.absensi.sakit + ' hari</td></tr><tr><td>Izin</td><td style="text-align:center">' + s.absensi.izin + ' hari</td></tr><tr><td>Tanpa Keterangan</td><td style="text-align:center">' + s.absensi.alpa + ' hari</td></tr></table></div><div><p style="margin:0 0 2px"><b>Catatan Wali Kelas</b></p><div class="box" style="margin:0;min-height:62px">' + esc(s.catatan || '-') + '</div></div></div>' +
      '<p style="margin:10px 0 2px"><b>Tanggapan Orang Tua/Wali Murid</b></p><div class="box">' + esc(s.tanggapan || '') + '</div>' +
      (s.keputusan ? '<div class="box" style="margin-top:10px"><b>Keputusan:</b> Berdasarkan seluruh pencapaian hasil belajar pada semester 1 dan 2, murid dinyatakan: <b>' + esc(s.keputusan) + '</b></div>' : '') +
      '<div class="ttd"><div>Mengetahui,<br>Orang Tua/Wali<br><br><br><br>………………………</div><div><br>Wali Kelas<br><br><br><br><u>' + esc(d.wali.nama || '………………') + '</u><br>NIP. ' + esc(d.wali.nip || '-') + '</div><div>' + esc(P.tempat_raport || '') + ', ' + esc(tg || '………………') + '<br>Kepala Sekolah<br><br><br><br><u>' + esc(P.kepsek_nama || '………………') + '</u><br>NIP. ' + esc(P.kepsek_nip || '-') + '</div></div></section>';
  }
  ER.halaman('cetak', {
    judul: 'Cetak Raport', kerangka: 'tabel', segarkan: false, muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasWali(), st = awal(ctx, kelas); st.dok = ctx.q.dok || st.dok || 'sas'; if (!kelas.length) { ctx.el.innerHTML = judulKosong('Cetak Raport'); return; }
      var jenisData = st.dok === 'sts' ? 'sts' : 'sas';
      return Q('raport.data', { kelas_id: st.kelas, semester: st.semester, jenis: jenisData }).then(function (d) {
        if (ctx.basi()) return; var pilih = {}; d.siswa.forEach(function (s) { pilih[s.id] = true; });
        var bangun = function (s) { return st.dok === 'cover' ? kertasCover(d, s) + kertasIdentitas(d, s) : kertasRaport(d, s); };
        var tampilPratinjau = function (id) { var s = d.siswa.filter(function (x) { return String(x.id) === String(id); })[0]; $('#prev', ctx.el).innerHTML = s ? bangun(s) : '<div class="empty">Pilih siswa untuk pratinjau.</div>'; };
        var jumlah = function () { return Object.keys(pilih).filter(function (k) { return pilih[k]; }).length; };
        ctx.el.innerHTML = '<div class="noprint"><div class="ph"><div><h1>Cetak Raport · Kelas ' + esc(d.kelas.nama) + '</h1><p>Pilih dokumen dan siswa, periksa pratinjau, lalu cetak atau simpan sebagai PDF.</p></div><button class="btn p" id="cetak">' + ik('print', 's') + ' Cetak terpilih (<span id="jml">' + d.siswa.length + '</span>)</button></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '<label class="fl">Dokumen<select id="sDok"><option value="sas"' + (st.dok === 'sas' ? ' selected' : '') + '>Raport SAS (akhir semester)</option><option value="sts"' + (st.dok === 'sts' ? ' selected' : '') + '>Raport STS (tengah semester)</option><option value="cover"' + (st.dok === 'cover' ? ' selected' : '') + '>Cover + Identitas</option></select></label></div></div>' +
          '<div class="grid" style="grid-template-columns:260px minmax(0,1fr);align-items:start" id="cg"><div class="card" style="padding:12px"><label class="row b" style="padding:6px"><input type="checkbox" id="semua" checked> Pilih semua</label><div style="max-height:520px;overflow:auto" id="dft">' + d.siswa.map(function (s, i) { return '<label class="row" style="padding:6px;border-radius:8px;cursor:pointer" data-lihat="' + esc(s.id) + '"><input type="checkbox" data-c="' + esc(s.id) + '" checked> <span>' + (i + 1) + '. ' + esc(s.nama) + '</span></label>'; }).join('') + '</div></div><div style="overflow:auto;background:#e8edf5;border-radius:12px;padding:16px" id="prev"></div></div></div>' +
          '<div id="area" class="printarea" style="display:none"></div>';
        if (window.innerWidth < 900) $('#cg', ctx.el).style.gridTemplateColumns = '1fr';
        bind(ctx, ',#sDok'); $('#sDok', ctx.el).addEventListener('change', function () { st.dok = this.value; ER.Router.tampil(); });
        if (d.siswa.length) tampilPratinjau(d.siswa[0].id);
        ctx.on('change', '[data-c]', function (e, t) { pilih[t.dataset.c] = t.checked; $('#jml', ctx.el).textContent = jumlah(); });
        ctx.on('change', '#semua', function (e, t) { $$('[data-c]', ctx.el).forEach(function (c) { c.checked = t.checked; pilih[c.dataset.c] = t.checked; }); $('#jml', ctx.el).textContent = jumlah(); });
        ctx.on('click', '[data-lihat]', function (e, t) { if (e.target.tagName !== 'INPUT') tampilPratinjau(t.dataset.lihat); else tampilPratinjau(t.dataset.lihat); });
        ctx.on('click', '#cetak', function () {
          var terpilih = d.siswa.filter(function (s) { return pilih[s.id]; });
          if (!terpilih.length) { ER.toast('Pilih minimal satu siswa.', 'wr'); return; }
          var area = $('#area', ctx.el); area.innerHTML = terpilih.map(bangun).join(''); area.style.display = 'block';
          document.body.classList.add('cetak-area'); setTimeout(function () { window.print(); }, 80);
        });
      });
    }
  });
  window.addEventListener('afterprint', function () { document.body.classList.remove('cetak-area'); var a = document.getElementById('area'); if (a) { a.style.display = 'none'; a.innerHTML = ''; } });
})();
