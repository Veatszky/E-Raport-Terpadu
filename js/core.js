/* core.js — lapisan inti frontend (pola gas-scale-turbo2):
   klien API (POST text/plain, batch, ulang otomatis), cache SWR + dedupe + epoch + prefetch,
   sesi, router instan (skeleton > 90 ms, penjaga seq), cangkang aplikasi. JS murni, tanpa CDN. */
(function () {
  'use strict';
  var CFG = window.CONFIG || {}, ER = window.ER = {};
  var $ = ER.$ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = ER.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = ER.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ik = ER.ik = function (n, k) { return window.ikon(n, k); };
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  ER.debounce = debounce;
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  /* ---------- Bilah progres ---------- */
  var Muat = { n: 0, mulai: function () { if (this.n++ === 0) { var b = $('#bar'); if (b) { b.classList.add('on'); b.style.width = '35%'; setTimeout(function () { if (Muat.n) b.style.width = '70%'; }, 400); } } },
    selesai: function () { if (--this.n <= 0) { this.n = 0; var b = $('#bar'); if (b) { b.style.width = '100%'; setTimeout(function () { if (!Muat.n) { b.classList.remove('on'); b.style.width = '0'; } }, 250); } } } };

  /* ---------- Klien API ---------- */
  var BACA = {};
  ('auth.boot dash.data master.list nilai.grid nilai.hasil nilai.progres kokurikuler.get ekskul.get absensi.get catatan.get keputusan.get rekap.kelas raport.data pengaturan.get pengguna.list migrasi.pindai').split(' ').forEach(function (a) { BACA[a] = 1; });
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);
  var API = ER.API = {
    token: '', putus: false, lastMs: 0,
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: this.token, payload: payload || {} };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
        return o.lengkap ? res : res.data;
      }, function (err) { if (!o.diam) Muat.selesai(); throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.'); });
    },
    _kirim: function (req, o, coba) {
      var self = this, ctrl = window.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      var bolehUlang = BACA[req.action] || req.action === 'batch';
      return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Anyone".'); } })
        .then(function (res) {
          self.putus = false;
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          self.putus = true;
          throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server.');
        });
    },
    hangatkan: function (l) {
      try { var k = 'warm_' + l, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return;
        sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + l, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };

  /* ---------- Lapisan data: SWR + dedupe + epoch + batcher + prefetch ---------- */
  var Data = ER.Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) {
        if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
        return Promise.resolve(e.d);
      }
      return this._jaringan(a, p, k, false);
    },
    _jaringan: function (a, p, k, latar) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  ER.Q = function (a, p, o) { return Data.ambil(a, p, o); };
  ER.T = function (a, p, o) { return API.panggil(a, p, o); };
  var Q = ER.Q, T = ER.T;

  /* ---------- Sesi ---------- */
  function uidDari(t) { try { var b = String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return JSON.parse(decodeURIComponent(escape(atob(b)))).e || ''; } catch (e) { return ''; } }
  var Sesi = ER.Sesi = {
    uid: '', me: null, boot: null,
    simpanToken: function (t) { try { localStorage.setItem('er_token', t); } catch (e) { } API.token = t; },
    simpan: function (t) { this.simpanToken(t); this.uid = uidDari(t); },
    hapus: function () { try { sessionStorage.removeItem('boot_' + this.uid); localStorage.removeItem('er_token'); } catch (e) { } Data.hapusSemua(); API.token = ''; this.me = null; this.boot = null; ER.HST = {}; },
    berakhir: function (msg) { this.hapus(); Shell.tampilLogin(msg || 'Sesi berakhir. Silakan masuk kembali.'); },
    terapkanBoot: function (b) { this.boot = b; this.me = b.me; try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    muatBoot: function () { return T('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
    masuk: function (u, p) {
      Data.hapusSemua();
      return T('auth.login', { username: u, password: p }, { lengkap: true, sesudah: [['auth.boot', {}], ['dash.data', {}]] }).then(function (res) {
        Sesi.simpan(res.data.token);
        var boot = res.sesudah && res.sesudah[0];
        if (!boot || !boot.ok) return Sesi.muatBoot();
        Sesi.terapkanBoot(boot.data); return boot.data;
      });
    },
    keluar: function () { this.hapus(); Shell.tampilLogin(); }
  };
  ER.perbaruiBoot = function () { return T('auth.boot', {}, { paksa: true }).then(function (b) { Sesi.terapkanBoot(b); Shell.gambarMenu(); return b; }); };

  /* ---------- UI: toast, modal, util ---------- */
  ER.toast = function (msg, tipe) {
    var w = $('#toast'), d = document.createElement('div'); d.className = tipe || ''; d.textContent = msg; w.appendChild(d);
    setTimeout(function () { d.style.opacity = '0'; d.style.transition = 'opacity .3s'; setTimeout(function () { d.remove(); }, 300); }, tipe === 'er' ? 5000 : 2600);
  };
  ER.galat = function (er) { ER.toast(er && er.message ? er.message : 'Terjadi kesalahan.', 'er'); };
  ER.modal = function (html, opsi) {
    opsi = opsi || {};
    var m = document.createElement('div'); m.className = 'mdl'; m.innerHTML = '<div role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(m);
    var tutup = function () { m.remove(); document.removeEventListener('keydown', esk); };
    var esk = function (e) { if (e.key === 'Escape') tutup(); };
    document.addEventListener('keydown', esk);
    m.addEventListener('mousedown', function (e) { if (e.target === m) tutup(); });
    $$('[data-tutup]', m).forEach(function (b) { b.addEventListener('click', tutup); });
    var f = $('input,select,textarea', m); if (f && !opsi.tanpaFokus) f.focus();
    return { el: m, tutup: tutup, $: function (s) { return $(s, m); } };
  };
  ER.konfirmasi = function (pesan, label) {
    return new Promise(function (ok) {
      var m = ER.modal('<h2>Konfirmasi</h2><p>' + esc(pesan) + '</p><div class="ft"><button class="btn" data-tutup>Batal</button><button class="btn p" id="ya">' + esc(label || 'Ya, lanjutkan') + '</button></div>', { tanpaFokus: true });
      $('#ya', m.el).addEventListener('click', function () { m.tutup(); ok(true); });
      m.el.querySelector('[data-tutup]').addEventListener('click', function () { ok(false); });
    });
  };
  ER.semAktif = function () { return String((Sesi.boot && Sesi.boot.pengaturan.semester_aktif) || '1'); };
  ER.ref = function () { return (Sesi.boot && Sesi.boot.ref) || { kelas: [], mapel: [], ekskul: [], guru: [] }; };
  ER.kelasWali = function () { var me = Sesi.me, r = ER.ref().kelas; return me.peran === 'admin' ? r : r.filter(function (k) { return me.wali_kelas.indexOf(String(k.id)) > -1; }); };
  ER.kelasAjar = function () { var me = Sesi.me, r = ER.ref().kelas; if (me.peran === 'admin') return r; var ids = {}; me.wali_kelas.forEach(function (k) { ids[k] = 1; }); me.pengampu.forEach(function (p) { ids[String(p.kelas_id)] = 1; }); return r.filter(function (k) { return ids[String(k.id)]; }); };
  ER.opsi = function (arr, val, lab) { return arr.map(function (x) { return '<option value="' + esc(x[val || 'id']) + '">' + esc(x[lab || 'nama']) + '</option>'; }).join(''); };
  ER.pilih = function (el, v) { if (el && v !== undefined && v !== null) el.value = v; };
  ER.skeleton = function (k) {
    var b = function (w, h) { return '<div class="sk" style="width:' + w + ';height:' + h + 'px;margin-bottom:10px"></div>'; };
    if (k === 'tabel') return '<div class="isi-hal">' + b('40%', 28) + b('100%', 44) + b('100%', 280) + '</div>';
    return '<div class="isi-hal">' + b('50%', 30) + '<div class="grid g4">' + b('100%', 110) + b('100%', 110) + b('100%', 110) + b('100%', 110) + '</div>' + b('100%', 220) + '</div>';
  };
  ER.cetak = function () { window.print(); };
  ER.unduhCsv = function (nama, baris) {
    var csv = '\ufeff' + baris.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  ER.tglId = function (s) { if (!s) return ''; var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return s; var b = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']; return +m[3] + ' ' + b[+m[2]] + ' ' + m[1]; };
  ER.fmtNum = function (n, d) { return n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 1 : d }); };
  ER.pill = function (p) { return p ? '<span class="badge p' + p + '">' + p + '</span>' : ''; };

  /* ---------- Router instan ---------- */
  var Halaman = ER.Halaman = {}; ER.HST = {};
  ER.halaman = function (id, def) { Halaman[id] = def; };
  var Router = ER.Router = {
    seq: 0, cur: null,
    parse: function () {
      var h = location.hash.replace(/^#\/?/, ''), q = {}, i = h.indexOf('?'), id = i < 0 ? h : h.slice(0, i);
      if (i >= 0) h.slice(i + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
      return { id: id || 'dashboard', q: q };
    },
    tampil: function (diam) {
      if (!Sesi.boot) return;
      var r = this.parse(), d = Halaman[r.id];
      if (!d || !Sesi.boot.menu.some(function (m) { return m.id === r.id; })) { if (r.id !== 'dashboard') { location.hash = '#/dashboard'; return; } if (!d) return; }
      var seq = ++this.seq, host = $('#isi'), skel;
      var ctx = { id: r.id, q: r.q, seq: seq, el: document.createElement('div'), _nanti: [], st: (ER.HST[r.id] = ER.HST[r.id] || {}),
        basi: function () { return seq !== Router.seq; },
        on: function (ev, sel, fn) { ctx.el.addEventListener(ev, function (e) { var t = e.target.closest ? e.target.closest(sel) : null; if (t && ctx.el.contains(t)) fn(e, t); }); },
        nanti: function (fn) { ctx._nanti.push(fn); } };
      ctx.el.className = 'isi-hal';
      Shell.tandai(r.id); document.title = d.judul + ' · E-Raport Terpadu';
      var gulir = diam ? window.scrollY : 0;
      if (diam) host.classList.add('memuat-ulang'); else skel = setTimeout(function () { if (!ctx.basi()) host.innerHTML = ER.skeleton(d.kerangka); }, 90);
      Promise.resolve().then(function () { return d.render(ctx); }).then(function () {
        clearTimeout(skel); if (ctx.basi()) return;
        host.classList.remove('memuat-ulang'); host.innerHTML = ''; host.appendChild(ctx.el);
        ctx._nanti.forEach(function (f) { f(); }); window.scrollTo(0, gulir); Router.cur = { def: d, ctx: ctx };
      }).catch(function (er) {
        clearTimeout(skel); if (ctx.basi()) return; host.classList.remove('memuat-ulang');
        host.innerHTML = '<div class="card empty isi-hal">' + ik('alert') + '<h2>Gagal memuat halaman</h2><p>' + esc(er && er.message || 'Terjadi kesalahan.') + '</p><button class="btn p" id="ulang">' + ik('refresh', 's') + ' Coba lagi</button></div>';
        $('#ulang').addEventListener('click', function () { Router.tampil(); });
      });
    },
    segarkanDiam: debounce(function () { if (Router.cur && Router.cur.def.segarkan !== false) Router.tampil(true); }, 120)
  };

  /* ---------- Cangkang aplikasi ---------- */
  var Shell = ER.Shell = {
    tampilLogin: function (pesan) {
      $('#app').classList.add('hide'); var l = $('#login'); l.classList.remove('hide');
      l.innerHTML = '<div class="card"><div class="lg">' + ik('school') + '</div><h1 style="text-align:center">E-Raport Terpadu</h1><p class="muted" style="text-align:center;margin:4px 0 20px">SMP Dasana Indah · Kurikulum Merdeka 2025</p>' +
        '<form id="fLogin" autocomplete="on" novalidate><label class="fl">Nama pengguna<input type="text" id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>' +
        '<label class="fl" style="margin-top:12px">Kata sandi<input type="password" id="lp" autocomplete="current-password" required></label>' +
        '<p class="err" id="lerr" role="alert" style="min-height:18px;margin:8px 0">' + esc(pesan || '') + '</p><button class="btn p" style="width:100%;justify-content:center" id="lb" type="submit">Masuk</button></form>' +
        '<p class="muted sm" style="text-align:center;margin:14px 0 0">Lupa sandi? Hubungi admin sekolah.</p></div>';
      $('#fLogin').addEventListener('submit', function (e) {
        e.preventDefault();
        var u = $('#lu').value.trim(), p = $('#lp').value, b = $('#lb'), er = $('#lerr');
        if (!u || !p) { er.textContent = 'Nama pengguna dan kata sandi wajib diisi.'; return; }
        b.disabled = true; b.textContent = 'Memeriksa…'; er.textContent = '';
        Sesi.masuk(u, p).then(function () { location.hash = '#/dashboard'; Shell.mulaiApp(); }, function (x) { b.disabled = false; b.textContent = 'Masuk'; er.textContent = x.message; $('#lp').value = ''; $('#lp').focus(); });
      });
      API.hangatkan('admin'); setTimeout(function () { var f = $('#lu'); if (f) f.focus(); }, 50);
    },
    mulaiApp: function () {
      $('#login').classList.add('hide'); $('#login').innerHTML = ''; $('#app').classList.remove('hide');
      this.gambar(); Router.tampil(); this.prefetchAwal();
    },
    gambar: function () {
      var b = Sesi.boot, me = b.me, ini = (me.nama || '?').replace(/^(Hj\.|H\.|Ibu|Bapak)\s+/i, '').trim().charAt(0).toUpperCase();
      $('#sb').innerHTML = '<div class="brand"><div class="lg">' + ik('school') + '</div><div><b>' + esc(b.branding.nama) + '</b><span>E-Raport Terpadu</span></div></div><nav id="menu" aria-label="Menu utama"></nav>' +
        '<div class="ai-card"><b>' + ik('sparkles', 's') + ' Saran Otomatis</b><p>Catatan wali dan narasi capaian disusun otomatis dari nilai siswa.</p></div>';
      $('#hd').innerHTML = '<button class="btn ic" id="burger" aria-label="Menu">' + ik('menu') + '</button><div class="cari">' + ik('search') + '<input type="search" id="cari" placeholder="Cari siswa (tekan Enter)…" aria-label="Cari siswa"></div><div class="sp"></div>' +
        '<span class="badge bg-info" title="Tahun pelajaran dan semester aktif">' + esc(b.branding.tahun) + ' · Sem ' + esc(b.branding.semester) + '</span>' +
        '<div class="user" id="usr" tabindex="0" role="button" aria-haspopup="true"><div class="ava">' + esc(ini) + '</div><div class="t"><div class="n">' + esc(me.nama) + '</div><div class="r">' + esc(me.roles.indexOf('wali') > -1 ? 'Wali Kelas' : me.peran === 'admin' ? 'Super Admin' : 'Guru') + '</div></div>' + ik('chevd', 's') + '</div>';
      this.gambarMenu();
      $('#burger').addEventListener('click', function (e) { e.stopPropagation(); $('#sb').classList.toggle('open'); });
      $('#cari').addEventListener('keydown', function (e) { if (e.key === 'Enter' && this.value.trim()) { location.hash = '#/master?tab=siswa&q=' + encodeURIComponent(this.value.trim()); this.value = ''; } });
      var u = $('#usr'), buka = function (e) {
        e.stopPropagation(); var ada = $('.pop', u); if (ada) { ada.remove(); return; }
        var p = document.createElement('div'); p.className = 'pop';
        p.innerHTML = '<button data-a="sandi">' + ik('key', 's') + ' Ganti kata sandi</button><button data-a="keluar">' + ik('logout', 's') + ' Keluar</button>';
        u.appendChild(p);
        p.addEventListener('click', function (ev) { var a = ev.target.closest('button'); if (!a) return; p.remove(); if (a.dataset.a === 'keluar') Sesi.keluar(); else ER.gantiSandi(); });
        setTimeout(function () { document.addEventListener('click', function f() { p.remove(); document.removeEventListener('click', f); }); }, 0);
      };
      u.addEventListener('click', buka); u.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') buka(e); });
      $('#main').addEventListener('click', function () { $('#sb').classList.remove('open'); });
    },
    gambarMenu: function () {
      var m = $('#menu'); if (!m) return;
      m.innerHTML = Sesi.boot.menu.map(function (x) { return '<a href="#/' + x.id + '" data-id="' + x.id + '">' + ik(x.ikon) + '<span>' + esc(x.judul) + '</span></a>'; }).join('');
      var id = Router.parse().id; this.tandai(id);
    },
    tandai: function (id) { $$('#menu a').forEach(function (a) { a.classList.toggle('on', a.dataset.id === id); a.setAttribute('aria-current', a.dataset.id === id ? 'page' : 'false'); }); $('#sb').classList.remove('open'); },
    prefetchAwal: function () {
      var daftar = [], menu = Sesi.boot.menu.slice(0, 5);
      menu.forEach(function (m) { var d = Halaman[m.id]; if (d && d.muat) daftar = daftar.concat(d.muat({})); });
      Data.prefetch(daftar);
      var niat = {};
      ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
        document.addEventListener(ev, function (e) {
          var a = e.target.closest && e.target.closest('#menu a'); if (!a) return;
          var id = a.dataset.id, d = Halaman[id]; if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
          niat[id] = Date.now(); Data.prefetch(d.muat({}), true);
        }, { passive: true });
      });
    }
  };

  ER.gantiSandi = function () {
    var m = ER.modal('<h2>Ganti kata sandi</h2><form id="fs" class="grid" style="margin-top:12px"><label class="fl">Sandi lama<input type="password" id="s0" autocomplete="current-password"></label>' +
      '<label class="fl">Sandi baru (min. 8 karakter, huruf + angka)<input type="password" id="s1" autocomplete="new-password"></label><p class="err" id="se"></p>' +
      '<div class="ft"><button type="button" class="btn" data-tutup>Batal</button><button class="btn p" type="submit">Simpan</button></div></form>');
    $('#fs', m.el).addEventListener('submit', function (e) {
      e.preventDefault();
      T('auth.gantiSandi', { lama: $('#s0', m.el).value, baru: $('#s1', m.el).value }).then(function () { m.tutup(); ER.toast('Kata sandi diganti.', 'ok'); }, function (er) { $('#se', m.el).textContent = er.message; });
    });
  };

  /* ---------- Mulai ---------- */
  window.addEventListener('hashchange', function () { if (Sesi.boot) Router.tampil(); });
  window.addEventListener('online', function () { ER.toast('Kembali online.', 'ok'); });
  window.addEventListener('offline', function () { ER.toast('Anda sedang offline. Perubahan tidak dapat disimpan.', 'wr'); });
  ER.mulai = function () {
    API.token = ''; try { API.token = localStorage.getItem('er_token') || ''; } catch (e) { }
    Sesi.uid = uidDari(API.token);
    if (!API.token) { Shell.tampilLogin(); return; }
    var lama = Sesi.bootTersimpan();
    if (lama) {
      Sesi.terapkanBoot(lama); Data.pulihkanSesi(); Shell.mulaiApp();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b) !== hashData(lama)) { Sesi.terapkanBoot(b); Shell.gambarMenu(); } })
        .catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
    } else {
      $('#isi').innerHTML = ER.skeleton();
      Sesi.muatBoot().then(function () { Shell.mulaiApp(); }, function (er) { if (er.code !== 'AUTH_REQUIRED') Shell.tampilLogin(er.message); });
    }
  };
})();
