/* hal-nilai.js — Input Nilai TP, STS & SAS, Kokurikuler, Ekstrakurikuler */
(function () {
  'use strict';
  var ER = window.ER, $ = ER.$, $$ = ER.$$, esc = ER.esc, ik = ER.ik, Q = ER.Q, T = ER.T, Sesi = ER.Sesi;

  function kosong(ikon, teks) { return '<div class="card empty">' + ik(ikon) + '<p>' + teks + '</p></div>'; }
  function pilihSemester(v) { return '<label class="fl">Semester<select id="sSem"><option value="1"' + (v === '1' ? ' selected' : '') + '>Semester 1</option><option value="2"' + (v === '2' ? ' selected' : '') + '>Semester 2</option></select></label>'; }
  function pilihKelas(daftar, v) { return '<label class="fl">Kelas<select id="sKel">' + daftar.map(function (k) { return '<option value="' + esc(k.id) + '"' + (String(k.id) === String(v) ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select></label>'; }
  function ke(id, st) { var q = []; Object.keys(st).forEach(function (k) { if (st[k]) q.push(k + '=' + encodeURIComponent(st[k])); }); location.hash = '#/' + id + (q.length ? '?' + q.join('&') : ''); }
  function awal(ctx, daftarKelas) {
    var st = ctx.st; st.semester = ctx.q.semester || st.semester || ER.semAktif();
    st.kelas = ctx.q.kelas || (daftarKelas.some(function (k) { return String(k.id) === String(st.kelas); }) ? st.kelas : (daftarKelas[0] ? String(daftarKelas[0].id) : ''));
    return st;
  }
  function bind(ctx, id, extra) {
    ctx.on('change', '#sSem,#sKel' + (extra || ''), function (e, t) { var st = ctx.st; if (t.id === 'sSem') st.semester = t.value; if (t.id === 'sKel') st.kelas = t.value; if (t.dataset.k) st[t.dataset.k] = t.value; ER.Router.tampil(); });
  }

  /* ================= INPUT NILAI TP ================= */
  function hitungLive(g, s, P) {
    var rata = function (a) { a = a.filter(function (x) { return x !== '' && x != null && !isNaN(x); }).map(Number); return a.length ? a.reduce(function (p, c) { return p + c; }, 0) / a.length : null; };
    var nf = rata(g.tp.map(function (t) { return s.f[t.id]; })), ns = rata(g.tp.map(function (t) { return s.s[t.id]; }));
    var v = { nf: nf, ns: ns, sts: s.sts === '' || s.sts == null ? null : Number(s.sts), sas: s.sas === '' || s.sas == null ? null : Number(s.sas) };
    var hit = function (komp) { var j = 0, b = 0, ok = true; komp.forEach(function (k) { var w = Number(P['bobot_' + k]); if (!(w > 0)) return; if (v[k] === null) { ok = false; return; } j += w * v[k]; b += w; }); return ok && b ? Math.round(j / b + 1e-9) : null; };
    return { sts: hit(['nf', 'ns', 'sts']), sas: hit(['nf', 'ns', 'sts', 'sas']) };
  }
  function pred(n, P) { return n === null ? '' : n >= +P.pred_a ? 'A' : n >= +P.pred_b ? 'B' : n >= +P.pred_c ? 'C' : 'D'; }

  ER.halaman('input-nilai', {
    judul: 'Input Nilai TP', kerangka: 'tabel', segarkan: false,
    muat: function () { return []; },
    render: function (ctx) {
      var me = Sesi.me, P = Sesi.boot.pengaturan, st = ctx.st;
      var peta = me.peran === 'admin' ? ER.ref().mapel.map(function (m) { return { mapel_id: m.id }; }) : me.pengampu;
      var kombinasi = []; // pasangan (mapel,kelas) yang boleh diisi
      if (me.peran === 'admin') ER.ref().kelas.forEach(function (k) { ER.ref().mapel.forEach(function (m) { kombinasi.push({ mapel_id: m.id, kelas_id: k.id }); }); }); else kombinasi = me.pengampu.slice();
      if (!kombinasi.length) { ctx.el.innerHTML = '<div class="ph"><h1>Input Nilai TP</h1></div>' + kosong('clipboard', 'Anda belum ditugaskan sebagai pengampu mata pelajaran. Hubungi admin untuk pengaturan di Data Master → Pengampu.'); return; }
      st.semester = ctx.q.semester || st.semester || ER.semAktif();
      var kelasIds = []; kombinasi.forEach(function (k) { if (kelasIds.indexOf(String(k.kelas_id)) < 0) kelasIds.push(String(k.kelas_id)); });
      st.kelas = kelasIds.indexOf(String(st.kelas)) > -1 ? st.kelas : kelasIds[0];
      var mapelIds = kombinasi.filter(function (k) { return String(k.kelas_id) === String(st.kelas); }).map(function (k) { return String(k.mapel_id); });
      st.mapel = mapelIds.indexOf(String(st.mapel)) > -1 ? st.mapel : mapelIds[0];
      var qp = { kelas_id: st.kelas, mapel_id: st.mapel, semester: st.semester };
      return Q('nilai.grid', qp, { paksa: !!st.segar }).then(function (g) {
        if (ctx.basi()) return; st.segar = false;
        var kelasOpt = ER.ref().kelas.filter(function (k) { return kelasIds.indexOf(String(k.id)) > -1; });
        var mapelOpt = ER.ref().mapel.filter(function (m) { return mapelIds.indexOf(String(m.id)) > -1; });
        var kk = g.kktp, dirty = {}, timer = null, simpanBerjalan = false;
        var rows = g.siswa.map(function (s) { return { id: s.id, nama: s.nama, f: Object.assign({}, s.f), s: Object.assign({}, s.s), sts: s.sts, sas: s.sas }; });
        var dpl = function () { return g.bolehTulis ? '' : ' disabled'; };
        function persen() {
          var perlu = 0, isi = 0, nf = +P.bobot_nf > 0, ns = +P.bobot_ns > 0, ts = +P.bobot_sts > 0, sa = +P.bobot_sas > 0;
          rows.forEach(function (r) { g.tp.forEach(function (t) { perlu++; if ((!nf || r.f[t.id] !== '' && r.f[t.id] != null) && (!ns || r.s[t.id] !== '' && r.s[t.id] != null)) isi++; }); if (ts) { perlu++; if (r.sts !== '' && r.sts != null) isi++; } if (sa) { perlu++; if (r.sas !== '' && r.sas != null) isi++; } });
          return perlu ? Math.round(isi * 100 / perlu) : 0;
        }
        function sel(v, cls, attr) { return '<td class="c"><input class="n' + (cls || '') + '" type="number" inputmode="decimal" min="0" max="100" step="any" value="' + esc(v) + '" ' + attr + dpl() + '></td>'; }
        function barisHtml(r, i) {
          var h = hitungLive(g, r, P);
          return '<tr data-sid="' + esc(r.id) + '"><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><b>' + esc(r.nama) + '</b></td>' +
            g.tp.map(function (t) { return sel(r.f[t.id], '', 'data-t="' + esc(t.id) + '" data-j="formatif"') + sel(r.s[t.id], '', 'data-t="' + esc(t.id) + '" data-j="sumatif"'); }).join('') +
            sel(r.sts, '', 'data-j="sts"') + sel(r.sas, '', 'data-j="sas"') +
            '<td class="c" data-o="sts">' + (h.sts === null ? '—' : h.sts) + '</td><td class="c" data-o="sas">' + (h.sas === null ? '—' : '<b>' + h.sas + '</b> ' + ER.pill(pred(h.sas, P))) + '</td></tr>';
        }
        var thTp = g.tp.map(function (t) { return '<th class="c" colspan="2" title="' + esc(t.deskripsi) + '">TP ' + esc(t.kode) + '</th>'; }).join('');
        var thSub = g.tp.map(function () { return '<th class="c">F</th><th class="c">S</th>'; }).join('');
        ctx.el.innerHTML = '<div class="ph"><div><h1>Input Nilai TP</h1><p>' + esc(g.mapel.nama) + ' · Kelas ' + esc(g.kelas.nama) + ' · Semester ' + g.semester + '</p></div><div class="row"><span class="sv" id="sv" role="status" aria-live="polite"></span><button class="btn p" id="simpan"' + dpl() + '>' + ik('save', 's') + ' Simpan</button></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelasOpt, st.kelas) + '<label class="fl">Mata pelajaran<select id="sMap" data-k="mapel">' + mapelOpt.map(function (m) { return '<option value="' + esc(m.id) + '"' + (String(m.id) === String(st.mapel) ? ' selected' : '') + '>' + esc(m.nama) + '</option>'; }).join('') + '</select></label>' + pilihSemester(st.semester) +
          '<div style="flex:1;min-width:180px"><div class="row" style="justify-content:space-between"><span class="sm b">Kelengkapan</span><span class="sm muted" id="pt">' + persen() + '%</span></div><div class="bar" id="pb"><i style="width:' + persen() + '%"></i></div></div></div>' +
          (g.terkunci ? '<p style="margin:10px 0 0"><span class="badge bg-info">' + ik('lock', 's') + ' Periode input semester ' + g.semester + ' dikunci' + (g.bolehTulis ? ' (admin tetap dapat mengubah)' : '') + '</span></p>' : '') +
          '<p class="muted sm" style="margin:10px 0 0">F = Formatif, S = Sumatif per Tujuan Pembelajaran. Nilai akhir dihitung otomatis. Perubahan tersimpan otomatis.</p></div>' +
          (!g.tp.length ? kosong('note', 'Belum ada Tujuan Pembelajaran untuk mapel ini pada semester ' + g.semester + '. Tambahkan di <a href="#/master?tab=tp">Data Master → Tujuan Pembelajaran</a>.') :
            '<div class="tw"><table id="tbn"><thead><tr><th rowspan="2" class="c stk1">No</th><th rowspan="2" class="stk2">Nama Siswa</th>' + thTp + '<th rowspan="2" class="c">STS</th><th rowspan="2" class="c">SAS</th><th rowspan="2" class="c">Nilai STS</th><th rowspan="2" class="c">Nilai SAS</th></tr><tr>' + thSub + '</tr></thead><tbody>' + rows.map(barisHtml).join('') + '</tbody></table></div>');
        bind(ctx, 'input-nilai', ',#sMap');
        $('#sMap', ctx.el).addEventListener('change', function () { st.mapel = this.value; ER.Router.tampil(); });
        var sv = function (t, c) { var e = $('#sv', ctx.el); if (e) { e.textContent = t; e.className = 'sv ' + (c || ''); } };
        function hitungBaris(tr) {
          var r = rows.filter(function (x) { return String(x.id) === tr.dataset.sid; })[0], h = hitungLive(g, r, P);
          $('[data-o=sts]', tr).textContent = h.sts === null ? '—' : h.sts;
          $('[data-o=sas]', tr).innerHTML = h.sas === null ? '—' : '<b>' + h.sas + '</b> ' + ER.pill(pred(h.sas, P));
          var p = persen(); $('#pt', ctx.el).textContent = p + '%'; $('#pb i', ctx.el).style.width = p + '%';
        }
        function simpan() {
          clearTimeout(timer); var ks = Object.keys(dirty); if (!ks.length || simpanBerjalan) return Promise.resolve();
          var baris = ks.map(function (k) { return dirty[k]; }); dirty = {}; simpanBerjalan = true; sv('Menyimpan…', '');
          return T('nilai.simpan', { kelas_id: st.kelas, mapel_id: st.mapel, semester: st.semester, baris: baris }, { sesudah: [['nilai.grid', qp], ['nilai.progres', { semester: st.semester }], ['dash.data', {}]] }).then(function () {
            simpanBerjalan = false; sv('✓ Tersimpan ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), 'ok'); if (Object.keys(dirty).length) simpan();
          }, function (er) { simpanBerjalan = false; baris.forEach(function (b) { dirty[(b.siswa_id) + '|' + (b.tp_id || '') + '|' + (b.formatif !== undefined ? 'f' : b.sumatif !== undefined ? 's' : b.sts !== undefined ? 'sts' : 'sas')] = b; }); sv('Gagal menyimpan', 'er'); ER.galat(er); });
        }
        ctx.on('input', 'input.n', function (e, t) {
          var v = t.value, tr = t.closest('tr'), sid = tr.dataset.sid, j = t.dataset.j, tp = t.dataset.t;
          var bad = v !== '' && (isNaN(v) || +v < 0 || +v > 100); t.classList.toggle('x', bad);
          if (bad) { sv('Nilai harus 0–100', 'er'); return; }
          t.classList.add('d'); var r = rows.filter(function (x) { return String(x.id) === sid; })[0];
          var b = { siswa_id: sid }; if (tp) { b.tp_id = tp; b[j] = v; (j === 'formatif' ? r.f : r.s)[tp] = v; } else { b[j] = v; r[j] = v; }
          dirty[sid + '|' + (tp || '') + '|' + (j === 'formatif' ? 'f' : j === 'sumatif' ? 's' : j)] = b;
          hitungBaris(tr); sv('Perubahan belum disimpan…', ''); clearTimeout(timer); timer = setTimeout(simpan, 1500);
        });
        ctx.on('change', 'input.n', function (e, t) { t.classList.remove('d'); });
        ctx.on('keydown', 'input.n', function (e, t) {
          var td = t.closest('td'), tr = td.parentNode, idx = Array.prototype.indexOf.call(tr.children, td), tgt = null;
          if (e.key === 'Enter' || e.key === 'ArrowDown') { var n = tr.nextElementSibling; if (n) tgt = n.children[idx]; }
          else if (e.key === 'ArrowUp') { var p = tr.previousElementSibling; if (p) tgt = p.children[idx]; }
          else if (e.key === 'ArrowRight' && t.selectionStart === t.value.length) tgt = td.nextElementSibling;
          else if (e.key === 'ArrowLeft' && t.selectionStart === 0) tgt = td.previousElementSibling;
          var f = tgt && $('input', tgt); if (f) { e.preventDefault(); f.focus(); f.select(); }
        });
        ctx.on('click', '#simpan', function () { simpan().then(function () { ER.toast('Nilai tersimpan.', 'ok'); }); });
        window.onbeforeunload = function () { return Object.keys(dirty).length ? 'Ada perubahan yang belum tersimpan.' : undefined; };
        ctx.nanti(function () { var cur = ER.Router; });
      });
    }
  });

  /* ================= STS & SAS (hasil) ================= */
  ER.halaman('nilai', {
    judul: 'STS & SAS', kerangka: 'tabel',
    muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasAjar(), st = awal(ctx, kelas); st.jenis = ctx.q.jenis || st.jenis || 'sas';
      if (!kelas.length) { ctx.el.innerHTML = '<div class="ph"><h1>Nilai STS &amp; SAS</h1></div>' + kosong('school', 'Belum ada kelas yang dapat Anda lihat.'); return; }
      return Q('nilai.hasil', { kelas_id: st.kelas, semester: st.semester, jenis: st.jenis }).then(function (d) {
        if (ctx.basi()) return;
        var tabel = d.siswa.length ? '<div class="tw"><table><thead><tr><th class="c stk1">No</th><th class="stk2">Nama</th>' + d.mapel.map(function (m) { return '<th class="c" title="' + esc(m.nama) + '">' + esc(m.singkat) + '</th>'; }).join('') + (d.siswa[0].rata !== null || d.siswa.some(function (s) { return s.rata !== null; }) ? '<th class="c">Rata-rata</th><th class="c">Rank</th>' : '') + '</tr></thead><tbody>' +
          d.siswa.map(function (s, i) {
            return '<tr><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><a href="#" data-s="' + esc(s.id) + '"><b>' + esc(s.nama) + '</b></a></td>' + d.mapel.map(function (m) { var x = s.nilai[m.id]; return x && x.akhir !== null ? '<td class="p' + x.pred + '">' + x.akhir + '</td>' : '<td class="c muted">—</td>'; }).join('') +
              (s.rata !== null || d.siswa.some(function (z) { return z.rata !== null; }) ? '<td class="c b">' + ER.fmtNum(s.rata, 2) + '</td><td class="c">' + (s.peringkat || '—') + '</td>' : '') + '</tr>';
          }).join('') + '</tbody></table></div>' : kosong('users', 'Belum ada siswa di kelas ini.');
        ctx.el.innerHTML = '<div class="ph"><div><h1>Nilai ' + d.jenis.toUpperCase() + ' · Kelas ' + esc(d.kelas.nama) + '</h1><p>Nilai akhir dihitung otomatis dari nilai TP, STS, dan SAS. Klik nama siswa untuk melihat narasi capaian.</p></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '<label class="fl">Jenis<select id="sJns"><option value="sts"' + (st.jenis === 'sts' ? ' selected' : '') + '>STS (tengah semester)</option><option value="sas"' + (st.jenis === 'sas' ? ' selected' : '') + '>SAS (akhir semester)</option></select></label>' +
          '<div class="leg" style="margin:0"><span class="badge pA">A ≥ ' + Sesi.boot.pengaturan.pred_a + '</span><span class="badge pB">B ≥ ' + Sesi.boot.pengaturan.pred_b + '</span><span class="badge pC">C ≥ ' + Sesi.boot.pengaturan.pred_c + '</span><span class="badge pD">D</span></div></div></div>' + tabel;
        bind(ctx, 'nilai'); $('#sJns', ctx.el).addEventListener('change', function () { st.jenis = this.value; ER.Router.tampil(); });
        ctx.on('click', '[data-s]', function (e, t) {
          e.preventDefault(); var s = d.siswa.filter(function (x) { return String(x.id) === t.dataset.s; })[0];
          ER.modal('<h2>' + esc(s.nama) + '</h2><p class="muted">Nilai ' + d.jenis.toUpperCase() + ' · Semester ' + d.semester + '</p><div class="tw" style="margin-top:12px"><table><thead><tr><th>Mapel</th><th class="c">NF</th><th class="c">NS</th><th class="c">STS</th><th class="c">SAS</th><th class="c">Akhir</th></tr></thead><tbody>' +
            d.mapel.map(function (m) { var x = s.nilai[m.id] || {}; return '<tr><td>' + esc(m.nama) + '</td><td class="c">' + ER.fmtNum(x.nf) + '</td><td class="c">' + ER.fmtNum(x.ns) + '</td><td class="c">' + ER.fmtNum(x.sts, 0) + '</td><td class="c">' + ER.fmtNum(x.sas, 0) + '</td><td class="c b">' + (x.akhir == null ? '—' : x.akhir) + ' ' + ER.pill(x.pred) + '</td></tr>' + (x.narasi ? '<tr><td colspan="6" class="w muted sm" style="white-space:normal">' + esc(x.narasi) + '</td></tr>' : ''); }).join('') + '</tbody></table></div><div class="ft"><button class="btn p" data-tutup>Tutup</button></div>');
        });
      });
    }
  });

  /* ================= KOKURIKULER ================= */
  ER.halaman('kokurikuler', {
    judul: 'Kokurikuler', kerangka: 'tabel', segarkan: false,
    muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasWali(), st = awal(ctx, kelas);
      if (!kelas.length) { ctx.el.innerHTML = '<div class="ph"><h1>Kokurikuler</h1></div>' + kosong('school', 'Anda bukan wali kelas.'); return; }
      var qp = { kelas_id: st.kelas, semester: st.semester };
      return Q('kokurikuler.get', qp).then(function (d) {
        if (ctx.basi()) return; var dirty = {}, dpl = Sesi.boot.dpl;
        var sel = function (v, i) { return '<td class="c"><select data-d="d' + i + '" aria-label="' + esc(dpl[i - 1]) + '"><option value="">–</option>' + ['A', 'B', 'C', 'D'].map(function (p) { return '<option' + (v === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></td>'; };
        ctx.el.innerHTML = '<div class="ph"><div><h1>Kokurikuler · Kelas ' + esc(d.kelas) + '</h1><p>Predikat (A–D) pada 8 Dimensi Profil Lulusan. Narasi raport disusun otomatis.</p></div><div class="row"><span class="sv" id="sv"></span><button class="btn p" id="simpan">' + ik('save', 's') + ' Simpan</button></div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '</div><details style="margin-top:10px"><summary class="b" style="cursor:pointer">Daftar dimensi (D1–D8)</summary><ol class="muted" style="margin:8px 0 0">' + dpl.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></details></div>' +
          '<div class="tw"><table><thead><tr><th class="c stk1">No</th><th class="stk2">Nama</th>' + dpl.map(function (x, i) { return '<th class="c" title="' + esc(x) + '">D' + (i + 1) + '</th>'; }).join('') + '<th>Narasi (pratinjau)</th></tr></thead><tbody>' +
          d.siswa.map(function (s, i) { return '<tr data-sid="' + esc(s.id) + '"><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><b>' + esc(s.nama) + '</b></td>' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return sel(s.d['d' + k], k); }).join('') + '<td class="w muted sm" data-n>' + esc(s.narasi) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        bind(ctx, 'kokurikuler');
        ctx.on('change', 'select[data-d]', function (e, t) { var tr = t.closest('tr'), sid = tr.dataset.sid; dirty[sid] = { siswa_id: sid, d: {} }; $$('select[data-d]', tr).forEach(function (x) { dirty[sid].d[x.dataset.d] = x.value; }); $('#sv', ctx.el).textContent = 'Belum disimpan…'; });
        ctx.on('click', '#simpan', function (e, b) {
          var baris = Object.keys(dirty).map(function (k) { return dirty[k]; }); if (!baris.length) { ER.toast('Tidak ada perubahan.'); return; }
          b.disabled = true; T('kokurikuler.simpan', { kelas_id: st.kelas, semester: st.semester, baris: baris }, { sesudah: [['kokurikuler.get', qp]] }).then(function () { b.disabled = false; dirty = {}; $('#sv', ctx.el).textContent = '✓ Tersimpan'; ER.toast('Kokurikuler tersimpan.', 'ok'); ER.Router.tampil(true); }, function (er) { b.disabled = false; ER.galat(er); });
        });
      });
    }
  });

  /* ================= EKSTRAKURIKULER ================= */
  ER.halaman('ekskul', {
    judul: 'Ekstrakurikuler', kerangka: 'tabel', segarkan: false,
    muat: function () { return []; },
    render: function (ctx) {
      var kelas = ER.kelasAjar(), st = awal(ctx, kelas);
      if (!kelas.length) { ctx.el.innerHTML = '<div class="ph"><h1>Ekstrakurikuler</h1></div>' + kosong('school', 'Belum ada kelas yang dapat Anda lihat.'); return; }
      var qp = { kelas_id: st.kelas, semester: st.semester };
      return Q('ekskul.get', qp).then(function (d) {
        if (ctx.basi()) return;
        if (!d.ekskul.length) { ctx.el.innerHTML = '<div class="ph"><h1>Ekstrakurikuler</h1></div>' + kosong('users', 'Belum ada kegiatan ekstrakurikuler. Admin dapat menambahkannya di Data Master.'); return; }
        var ek = d.ekskul.filter(function (e) { return String(e.id) === String(st.ekskul); })[0] || d.ekskul.filter(function (e) { return e.boleh; })[0] || d.ekskul[0]; st.ekskul = ek.id;
        var P = Sesi.boot.predEkskul, dirty = {};
        ctx.el.innerHTML = '<div class="ph"><div><h1>Ekstrakurikuler · ' + esc(ek.nama) + '</h1><p>' + (ek.boleh ? 'Isi predikat dan keterangan perkembangan siswa.' : 'Anda hanya dapat melihat. Pengisian oleh pembina ekskul atau admin.') + '</p></div><div class="row"><span class="sv" id="sv"></span>' + (ek.boleh ? '<button class="btn p" id="simpan">' + ik('save', 's') + ' Simpan</button>' : '') + '</div></div>' +
          '<div class="card flat" style="margin-bottom:14px"><div class="bar-f">' + pilihKelas(kelas, st.kelas) + pilihSemester(st.semester) + '<label class="fl">Kegiatan<select id="sEk" data-k="ekskul">' + d.ekskul.map(function (e) { return '<option value="' + esc(e.id) + '"' + (String(e.id) === String(ek.id) ? ' selected' : '') + '>' + esc(e.nama) + '</option>'; }).join('') + '</select></label></div></div>' +
          '<div class="tw"><table><thead><tr><th class="c stk1">No</th><th class="stk2">Nama</th><th>Predikat</th><th>Keterangan</th></tr></thead><tbody>' +
          d.siswa.map(function (s, i) {
            var n = s.nilai[ek.id] || { predikat: '', deskripsi: '' };
            return '<tr data-sid="' + esc(s.id) + '"><td class="c stk1">' + (i + 1) + '</td><td class="stk2"><b>' + esc(s.nama) + '</b></td><td><select data-p' + (ek.boleh ? '' : ' disabled') + '><option value="">—</option>' + Object.keys(P).map(function (k) { return '<option value="' + k + '"' + (n.predikat === k ? ' selected' : '') + '>' + k + ' — ' + esc(P[k]) + '</option>'; }).join('') + '</select></td><td><input class="t" style="width:100%;min-width:260px" data-d type="text" maxlength="300" value="' + esc(n.deskripsi) + '"' + (ek.boleh ? '' : ' disabled') + '></td></tr>';
          }).join('') + '</tbody></table></div>';
        bind(ctx, 'ekskul', ',#sEk');
        ctx.on('input', '[data-p],[data-d]', function (e, t) { var tr = t.closest('tr'), sid = tr.dataset.sid; dirty[sid] = { siswa_id: sid, predikat: $('[data-p]', tr).value, deskripsi: $('[data-d]', tr).value }; $('#sv', ctx.el).textContent = 'Belum disimpan…'; });
        ctx.on('click', '#simpan', function (e, b) {
          var baris = Object.keys(dirty).map(function (k) { return dirty[k]; }); if (!baris.length) { ER.toast('Tidak ada perubahan.'); return; }
          b.disabled = true; T('ekskul.simpan', { kelas_id: st.kelas, semester: st.semester, ekskul_id: ek.id, baris: baris }, { sesudah: [['ekskul.get', qp]] }).then(function () { b.disabled = false; dirty = {}; $('#sv', ctx.el).textContent = '✓ Tersimpan'; ER.toast('Ekstrakurikuler tersimpan.', 'ok'); }, function (er) { b.disabled = false; ER.galat(er); });
        });
      });
    }
  });
})();
