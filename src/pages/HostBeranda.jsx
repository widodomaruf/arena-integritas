import { Kredit, URL_PANDUAN } from '../components/Kredit.jsx'
import { TombolInstal } from '../components/Instal.jsx'
import { Avatar } from '../components/Avatar.jsx'
import Profil, { ambilProfil } from './Profil.jsx'
import BuatSesi from './BuatSesi.jsx'
import SesiSaya from './SesiSaya.jsx'
import { useEffect, useId, useRef, useState } from 'react'
import { useMasuk } from '../lib/animasi.jsx'
import { supabase, GAMES, pesanError } from '../supabase.js'
import { pindah } from '../App.jsx'
import TombolTema from '../components/TombolTema.jsx'
import { useTemaAktif } from '../lib/tema.js'
import { useTurnstile, PESAN_VERIFIKASI_BELUM } from '../components/Turnstile.jsx'

export default function HostBeranda({ profil, halaman }) {
  const [user, setUser] = useState(undefined)
  const [tokenHash, setTokenHash] = useState(() => new URLSearchParams(window.location.search).get('token_hash') || new URLSearchParams(window.location.hash.slice(1)).get('token_hash'))
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user && !data.user.is_anonymous ? data.user : null))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user && !s.user.is_anonymous ? s.user : null))
    return () => sub.subscription.unsubscribe()
  }, [])
  if (halaman === '/host/lupa') return <LupaSandi />
  if (halaman === '/host/kode') return <KodeSandi />
  if (tokenHash && (halaman === '/host/atur-sandi' || halaman === '/host/konfirmasi')) {
    return <TukarTautan tokenHash={tokenHash} pulih={halaman === '/host/atur-sandi'} onSelesai={() => { window.history.replaceState({}, '', window.location.pathname); setTokenHash(null); if (halaman === '/host/konfirmasi') pindah('/host') }} />
  }
  if (halaman === '/host/konfirmasi') return <KonfirmasiEmail />
  if (user === undefined) return <div className="host"><p className="muted">Memuat…</p></div>
  if (halaman === '/host/atur-sandi') return user ? <SandiBaru onSelesai={() => pindah('/host')} /> : <TautanTidakValid />
  if (!user) return <Masuk />
  if (halaman === '/host/baru') return <HalamanBaru user={user} />
  return profil ? <HalamanProfil user={user} /> : <Panel user={user} />
}

function ChipProfil({ user }) {
  const [p, setP] = useState(null)
  useEffect(() => { ambilProfil(user.id).then(setP).catch(() => {}) }, [user.id])
  return (
    <button type="button" className="chip-profil" onClick={() => pindah('/host/profil')}>
      <Avatar id={p?.avatar || 'p1'} size={36} />
      <span>{p?.nama || 'Lengkapi profil'}</span>
    </button>
  )
}

function KananPanel({ user, tanpaChip }) {
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
      <TombolInstal gelap />
      <TautanPanduan />
      {!tanpaChip && <ChipProfil user={user} />}
      <button className="btn sekunder kecil" onClick={() => supabase.auth.signOut()}>Keluar</button>
    </div>
  )
}

function HalamanProfil({ user }) {
  return (
    <div className="host">
      <Kepala kanan={<KananPanel user={user} tanpaChip />} />
      <main style={{ flex: 1 }}><Profil user={user} /></main>
      <Kredit />
    </div>
  )
}

function Kepala({ kanan }) {
  return (
    <header data-masuk className="host-header">
      <a href="/host" className="brand" aria-label="Arnitas, kembali ke dashboard fasilitator" style={{ color: 'inherit', textDecoration: 'none' }}
        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); pindah('/host') }}>
        <img src={useTemaAktif() === 'dark' ? '/logo-arnitas-on-dark.svg' : '/logo-arnitas.svg'} alt="" style={{ width: 178, height: 44 }} />
        <span className="muted" style={{ fontSize: 14, fontWeight: 700, borderLeft: '2px solid var(--line)', paddingLeft: 14 }}>Ruang fasilitator</span>
      </a>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}><TombolTema />{kanan}</div>
    </header>
  )
}

function TautanPanduan() {
  return <a href={URL_PANDUAN} target="_blank" rel="noopener noreferrer" className="btn sekunder kecil">Buka panduan</a>
}

function TautanGabung() {
  return <>
    <TautanPanduan />
    <a href="/" onClick={(e) => { e.preventDefault(); pindah('/') }} className="btn sekunder kecil">← Kembali ke halaman PIN</a>
  </>
}

function InputSandi({ label, value, onChange, onBlur, autoComplete, galat }) {
  const [lihat, setLihat] = useState(false)
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input id={id} className="input" type={lihat ? 'text' : 'password'} required minLength={8} autoComplete={autoComplete}
          aria-invalid={!!galat} aria-describedby={galat ? `${id}-galat` : undefined}
          value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} style={{ paddingRight: 116 }} />
        <button type="button" onClick={() => setLihat(!lihat)} aria-pressed={lihat} aria-controls={id}
          aria-label={`${lihat ? 'Sembunyikan' : 'Lihat'} ${label.toLowerCase()}`}
          style={{ position: 'absolute', right: 6, top: 6, bottom: 6, minWidth: 100, border: 'none', borderRadius: 10, background: 'var(--line)', color: 'var(--ink)', font: 'inherit', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>
          {lihat ? 'Sembunyikan' : 'Lihat'}
        </button>
      </div>
      {galat && <p id={`${id}-galat`} className="error" style={{ letterSpacing: 0 }}>{galat}</p>}
    </div>
  )
}

function Masuk() {
  const [mode, setMode] = useState(() => new URLSearchParams(window.location.search).get('daftar') ? 'daftar' : 'masuk')
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [ulang, setUlang] = useState('')
  const [ulangEmail, setUlangEmail] = useState('')
  const ts = useTurnstile()
  const [pesan, setPesan] = useState('')
  const [err, setErr] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState({})
  const akar = useRef(null)
  useMasuk(akar)
  const hapusGalat = (k) => setGalat((g) => ({ ...g, [k]: '' }))
  const cekBlur = (k) => {
    let m = ''
    if (k === 'email' && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) m = 'Format email belum lengkap, contoh nama@gmail.com.'
    if (k === 'ulangEmail' && ulangEmail && ulangEmail.trim().toLowerCase() !== email.trim().toLowerCase()) m = 'Belum sama dengan email di atas. Periksa lagi ejaannya.'
    if (k === 'sandi' && sandi && sandi.length < 8) m = `Kata sandi baru ${sandi.length} karakter. Tambah hingga minimal 8.`
    if (k === 'ulang' && ulang && ulang !== sandi) m = 'Belum sama dengan kata sandi di atas. Periksa dengan tombol Lihat.'
    setGalat((g) => ({ ...g, [k]: m }))
  }

  async function kirim(e) {
    e.preventDefault(); setErr(''); setPesan('')
    if (mode === 'daftar' && ulangEmail.trim().toLowerCase() !== email.trim().toLowerCase()) { setErr('Kedua email belum sama. Periksa lagi ejaannya, karena kode konfirmasi dikirim ke sana.'); return }
    if (mode === 'daftar' && sandi !== ulang) { setErr('Kedua kata sandi belum sama. Periksa lagi dengan tombol Lihat.'); return }
    if (ts.aktif && !ts.token) { setErr(PESAN_VERIFIKASI_BELUM); return }
    setSibuk(true)
    try {
      const { data: cur } = await supabase.auth.getSession()
      if (cur.session?.user?.is_anonymous) await supabase.auth.signOut()
      if (mode === 'daftar') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: sandi, options: { emailRedirectTo: `${window.location.origin}/host`, captchaToken: ts.token || undefined } })
        if (error) throw error
        if (data.user && data.user.identities?.length === 0) {
          setErr('Email ini sudah terdaftar. Pilih "Sudah punya akun? Masuk".')
        } else if (!data.session) {
          pindah(`/host/konfirmasi?email=${encodeURIComponent(email.trim())}&terkirim=1`)
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: sandi, options: { captchaToken: ts.token || undefined } })
        if (error) throw error
      }
    } catch (e2) {
      setErr(/Invalid login/i.test(e2.message) ? 'Email atau kata sandi belum cocok. Periksa dengan tombol Lihat, lalu masuk ulang.' : /not confirmed/i.test(e2.message) ? 'Email belum dikonfirmasi. Membuka halaman konfirmasi…' : pesanError(e2))
      if (/not confirmed/i.test(e2.message)) pindah(`/host/konfirmasi?email=${encodeURIComponent(email.trim())}`)
    } finally { setSibuk(false); ts.reset() }
  }

  return (
    <div className="host" ref={akar}>
      <Kepala kanan={<div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><TombolInstal gelap /><TautanGabung /></div>} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <form data-masuk onSubmit={kirim} className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{mode === 'masuk' ? 'Masuk sebagai fasilitator' : 'Daftar akun fasilitator'}</h1>
          <label className="field">EMAIL<input className="input" type="email" required autoComplete="email" value={email}
            aria-invalid={!!galat.email} aria-describedby={galat.email ? 'galat-email' : undefined}
            onBlur={() => cekBlur('email')} onChange={(e) => { setEmail(e.target.value); hapusGalat('email'); hapusGalat('ulangEmail') }} /></label>
          {galat.email && <p id="galat-email" className="error">{galat.email}</p>}
          {mode === 'daftar' && <>
            <label className="field">ULANGI EMAIL<input className="input" type="email" required autoComplete="off" value={ulangEmail}
              aria-invalid={!!galat.ulangEmail} aria-describedby={galat.ulangEmail ? 'galat-ulang-email' : undefined}
              onBlur={() => cekBlur('ulangEmail')} onChange={(e) => { setUlangEmail(e.target.value); hapusGalat('ulangEmail') }} /></label>
            {galat.ulangEmail
              ? <p id="galat-ulang-email" className="error">{galat.ulangEmail}</p>
              : <p className="muted" style={{ fontSize: 14, margin: 0 }} aria-live="polite">
                {ulangEmail && ulangEmail.trim().toLowerCase() === email.trim().toLowerCase() ? '✓ Email sudah sama.' : 'Ketik ulang email. Kode konfirmasi dikirim ke alamat ini.'}
              </p>}
          </>}
          <InputSandi label="KATA SANDI" value={sandi} galat={mode === 'daftar' ? galat.sandi : ''} onBlur={() => cekBlur('sandi')}
            onChange={(v) => { setSandi(v); hapusGalat('sandi'); hapusGalat('ulang') }} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} />
          {mode === 'masuk' && (
            <button type="button" className="btn sekunder kecil" onClick={() => pindah('/host/lupa')}>Lupa kata sandi?</button>
          )}
          {mode === 'daftar' && <>
            <InputSandi label="ULANGI KATA SANDI" value={ulang} galat={galat.ulang} onBlur={() => cekBlur('ulang')}
              onChange={(v) => { setUlang(v); hapusGalat('ulang') }} autoComplete="new-password" />
            {!galat.ulang && <p className="muted" style={{ fontSize: 14, margin: 0 }} aria-live="polite">
              {ulang && ulang === sandi && sandi.length >= 8 ? '✓ Kata sandi sudah sama.' : 'Minimal 8 karakter. Kalau lupa, kamu bisa mengaturnya ulang lewat email.'}
            </p>}
          </>}
          {ts.kotak}
          {err && <p className="error" role="alert">{err}</p>}
          {pesan && <p style={{ fontWeight: 700, color: 'var(--toska)' }} role="status">{pesan}</p>}
          <button className="btn tekan" disabled={sibuk}>{sibuk ? 'Sebentar…' : mode === 'masuk' ? 'Masuk' : 'Daftar'}</button>
          <button type="button" className="btn sekunder kecil" onClick={() => { setMode(mode === 'masuk' ? 'daftar' : 'masuk'); setUlang(''); setUlangEmail(''); setErr(''); setPesan(''); setGalat({}) }}>
            {mode === 'masuk' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
          </button>
        </form>
      </main>
      <Kredit />
    </div>
  )
}

// Akun dibuat sebelum verifikasi email aktif (25 Nov 2026, 08.00 WIB).
const BATAS_AKUN_LAMA = Date.parse('2026-11-25T01:00:00Z')
const KUNCI_TUTUP = 'arnitas-imbau-akun-lama'
const KUNCI_EMAIL_LUPA = 'arnitas-email-lupa'

function ImbauanAkunLama({ user }) {
  const [tutup, setTutup] = useState(() => { try { return sessionStorage.getItem(KUNCI_TUTUP) === '1' } catch { return false } })
  const akunLama = Date.parse(user.created_at) < BATAS_AKUN_LAMA
  if (tutup || !akunLama || user.user_metadata?.kredensial_diperbarui || !user.email) return null
  function mulai() {
    try { sessionStorage.setItem(KUNCI_EMAIL_LUPA, user.email) } catch { /* abaikan */ }
    pindah('/host/lupa')
  }
  function nanti() { try { sessionStorage.setItem(KUNCI_TUTUP, '1') } catch { /* abaikan */ } setTutup(true) }
  return (
    <section className="kartu" role="region" aria-label="Imbauan keamanan akun" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ fontSize: 17, fontWeight: 800 }}>Amankan akun kamu</h2>
      <p style={{ lineHeight: 1.5, fontSize: 15 }}>
        Akun ini dibuat sebelum verifikasi email aktif. Konfirmasi email <strong>{user.email}</strong> dan ganti kata sandi lewat kode yang kami kirim.
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn sekunder kecil" onClick={mulai}>Kirim kode ke email saya</button>
        <button type="button" className="btn teks" onClick={nanti}>Nanti saja</button>
      </div>
    </section>
  )
}

// Email dari tautan (?email=…): tanda + di alamat email terbaca spasi saat diurai.
const emailDariUrl = () => (new URLSearchParams(window.location.search).get('email') || '').replace(/ /g, '+')
const emailValid = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

// Langkah 1: minta kode. Setelah terkirim, pengguna dibawa ke halaman /host/kode.
function LupaSandi() {
  const [email, setEmail] = useState(() => { const q = emailDariUrl(); if (q) return q; try { const e = sessionStorage.getItem(KUNCI_EMAIL_LUPA) || ''; sessionStorage.removeItem(KUNCI_EMAIL_LUPA); return e } catch { return '' } })
  const ts = useTurnstile()
  const [galat, setGalat] = useState('')
  const [err, setErr] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const akar = useRef(null)
  useMasuk(akar)
  async function kirim(e) {
    e.preventDefault(); setErr('')
    if (!emailValid(email)) { setGalat('Format email belum lengkap, contoh nama@gmail.com.'); return }
    if (ts.aktif && !ts.token) { setErr(PESAN_VERIFIKASI_BELUM); return }
    setSibuk(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { captchaToken: ts.token || undefined })
      if (error) throw error
      pindah(`/host/kode?email=${encodeURIComponent(email.trim())}&terkirim=1`)
    } catch (e2) { setErr(pesanError(e2)); ts.reset() } finally { setSibuk(false) }
  }
  return (
    <div className="host" ref={akar}>
      <Kepala kanan={<TautanPanduan />} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <form data-masuk onSubmit={kirim} className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>Lupa kata sandi</h1>
          <p className="muted" style={{ lineHeight: 1.5 }}>Masukkan email akun fasilitator. Kami kirim kode untuk membuat kata sandi baru.</p>
          <label className="field">EMAIL<input className="input" type="email" required autoComplete="email" autoFocus value={email}
            aria-invalid={!!galat} aria-describedby={galat ? 'galat-lupa-email' : undefined}
            onBlur={() => setGalat(email && !emailValid(email) ? 'Format email belum lengkap, contoh nama@gmail.com.' : '')}
            onChange={(e) => { setEmail(e.target.value); setGalat('') }} /></label>
          {galat && <p id="galat-lupa-email" className="error">{galat}</p>}
          {ts.kotak}
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn tekan" disabled={sibuk}>{sibuk ? 'Mengirim…' : 'Kirim kode'}</button>
          <button type="button" className="btn sekunder kecil" onClick={() => pindah(`/host/kode${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`)}>Sudah punya kode?</button>
          <button type="button" className="btn sekunder kecil" onClick={() => pindah('/host')}>← Kembali ke halaman masuk</button>
        </form>
      </main>
      <Kredit />
    </div>
  )
}

// Langkah 2: email + kode dari email + kata sandi baru dalam satu formulir.
function KodeSandi() {
  const [email, setEmail] = useState(emailDariUrl)
  const terkirim = new URLSearchParams(window.location.search).get('terkirim') === '1'
  const [kode, setKode] = useState('')
  const [sandi, setSandi] = useState('')
  const [ulang, setUlang] = useState('')
  const [err, setErr] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const akar = useRef(null)
  useMasuk(akar)
  async function simpan(e) {
    e.preventDefault(); setErr('')
    const token = kode.replace(/\s/g, '')
    if (!emailValid(email)) { setErr('Format email belum lengkap, contoh nama@gmail.com.'); return }
    if (!/^\d{6,10}$/.test(token)) { setErr('Kode terdiri dari angka, seperti yang tertulis di email.'); return }
    if (sandi.length < 8) { setErr('Kata sandi minimal 8 karakter.'); return }
    if (sandi !== ulang) { setErr('Kedua kata sandi belum sama. Periksa dengan tombol Lihat.'); return }
    setSibuk(true)
    try {
      const { error: eKode } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'recovery' })
      if (eKode) { setErr('Kode salah atau sudah kedaluwarsa. Minta kode baru di bawah.'); return }
      const { error } = await supabase.auth.updateUser({ password: sandi, data: { kredensial_diperbarui: true } })
      if (error) throw error
      pindah('/host')
    } catch (e2) { setErr(pesanError(e2)) } finally { setSibuk(false) }
  }
  return (
    <div className="host" ref={akar}>
      <Kepala kanan={<TautanPanduan />} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <form data-masuk onSubmit={simpan} className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>Buat kata sandi baru</h1>
          <p className={terkirim ? undefined : 'muted'} style={{ lineHeight: 1.5, ...(terkirim ? { fontWeight: 700, color: 'var(--toska)' } : {}) }} role={terkirim ? 'status' : undefined}>
            {terkirim ? 'Jika email itu terdaftar, kode sudah dikirim. Buka emailnya, cek juga folder spam.' : 'Ketik email akun, kode dari email Arnitas, lalu kata sandi baru.'}
          </p>
          <label className="field">EMAIL<input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field">KODE DARI EMAIL<input className="input" inputMode="numeric" autoComplete="one-time-code" required autoFocus={!!email}
            value={kode} onChange={(e) => setKode(e.target.value)} placeholder="mis. 123456" style={{ letterSpacing: '.2em', fontSize: 24 }} /></label>
          <InputSandi label="KATA SANDI BARU" value={sandi} onChange={setSandi} autoComplete="new-password" />
          <InputSandi label="ULANGI KATA SANDI" value={ulang} onChange={setUlang} autoComplete="new-password" />
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn tekan" disabled={sibuk}>{sibuk ? 'Memeriksa…' : 'Simpan kata sandi'}</button>
          <button type="button" className="btn sekunder kecil" onClick={() => pindah(`/host/lupa${emailValid(email) ? `?email=${encodeURIComponent(email.trim())}` : ''}`)}>Belum dapat kode? Minta kode baru</button>
          <button type="button" className="btn sekunder kecil" onClick={() => pindah('/host')}>← Kembali ke halaman masuk</button>
        </form>
      </main>
      <Kredit />
    </div>
  )
}

// Konfirmasi email pendaftar baru: email + kode dari email. Juga dipakai saat masuk dengan email belum terkonfirmasi.
function KonfirmasiEmail() {
  const [email, setEmail] = useState(emailDariUrl)
  const terkirim = new URLSearchParams(window.location.search).get('terkirim') === '1'
  const [kode, setKode] = useState('')
  const [err, setErr] = useState('')
  const [pesan, setPesan] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [jeda, setJeda] = useState(terkirim ? 60 : 0)
  const ts = useTurnstile()
  const akar = useRef(null)
  useMasuk(akar)
  useEffect(() => {
    if (jeda <= 0) return
    const t = setTimeout(() => setJeda((j) => j - 1), 1000)
    return () => clearTimeout(t)
  }, [jeda])
  async function simpan(e) {
    e.preventDefault(); setErr(''); setPesan('')
    const token = kode.replace(/\s/g, '')
    if (!emailValid(email)) { setErr('Format email belum lengkap, contoh nama@gmail.com.'); return }
    if (!/^\d{6,10}$/.test(token)) { setErr('Kode terdiri dari angka, seperti yang tertulis di email.'); return }
    setSibuk(true)
    try {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'signup' })
      if (error) { setErr('Kode salah atau sudah kedaluwarsa. Minta kode baru di bawah.'); return }
      pindah('/host')
    } catch (e2) { setErr(pesanError(e2)) } finally { setSibuk(false) }
  }
  async function kirimUlang() {
    setErr(''); setPesan('')
    if (!emailValid(email)) { setErr('Isi email dulu, contoh nama@gmail.com.'); return }
    if (ts.aktif && !ts.token) { setErr(PESAN_VERIFIKASI_BELUM); return }
    setSibuk(true)
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { captchaToken: ts.token || undefined } })
      if (error) throw error
      setPesan(`Kode konfirmasi dikirim ke ${email.trim()}. Cek juga folder spam.`)
      setJeda(60)
    } catch (e3) { setErr(pesanError(e3)) } finally { setSibuk(false); ts.reset() }
  }
  return (
    <div className="host" ref={akar}>
      <Kepala kanan={<TautanPanduan />} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <form data-masuk onSubmit={simpan} className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>Konfirmasi email</h1>
          <p className={terkirim ? undefined : 'muted'} style={{ lineHeight: 1.5, ...(terkirim ? { fontWeight: 700, color: 'var(--toska)' } : {}) }} role={terkirim ? 'status' : undefined}>
            {terkirim ? 'Kami mengirim kode konfirmasi ke email itu. Buka emailnya, cek juga folder spam.' : 'Ketik email akun dan kode konfirmasi dari email Arnitas.'}
          </p>
          <label className="field">EMAIL<input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field">KODE DARI EMAIL<input className="input" inputMode="numeric" autoComplete="one-time-code" required autoFocus={!!email}
            value={kode} onChange={(e) => setKode(e.target.value)} placeholder="mis. 123456" style={{ letterSpacing: '.2em', fontSize: 24 }} /></label>
          {ts.kotak}
          {err && <p className="error" role="alert">{err}</p>}
          {pesan && <p style={{ fontWeight: 700, color: 'var(--toska)' }} role="status">{pesan}</p>}
          <button className="btn tekan" disabled={sibuk}>{sibuk ? 'Memeriksa…' : 'Konfirmasi email'}</button>
          <button type="button" className="btn sekunder kecil" disabled={sibuk || jeda > 0} onClick={kirimUlang}>
            {jeda > 0 ? `Kirim ulang kode (${jeda} dtk)` : 'Belum dapat kode? Kirim ulang'}
          </button>
          <button type="button" className="btn sekunder kecil" onClick={() => pindah('/host')}>← Kembali ke halaman masuk</button>
        </form>
      </main>
      <Kredit />
    </div>
  )
}

// Tautan email membawa token_hash ke halaman ini; token baru ditukar saat tombol ditekan,
// jadi pemindai tautan (Gmail, antivirus) yang hanya membuka halaman tidak menghabiskannya.
function TukarTautan({ tokenHash, pulih, onSelesai }) {
  const [sibuk, setSibuk] = useState(false)
  const [gagal, setGagal] = useState(false)
  async function lanjut() {
    setSibuk(true)
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: pulih ? 'recovery' : 'email' })
    if (error) { setGagal(true); setSibuk(false); return }
    onSelesai()
  }
  if (gagal) return <TautanTidakValid />
  return (
    <div className="host">
      <Kepala kanan={<TautanPanduan />} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{pulih ? 'Ganti kata sandi' : 'Konfirmasi email'}</h1>
          <p className="muted" style={{ lineHeight: 1.5 }}>
            {pulih ? 'Tekan tombol di bawah untuk lanjut membuat kata sandi baru.' : 'Tekan tombol di bawah untuk mengonfirmasi email kamu.'}
          </p>
          <button type="button" className="btn tekan" onClick={lanjut} disabled={sibuk}>{sibuk ? 'Memeriksa…' : 'Lanjutkan'}</button>
        </div>
      </main>
      <Kredit />
    </div>
  )
}

function TautanTidakValid() {
  return (
    <div className="host">
      <Kepala kanan={<TautanPanduan />} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>Tautan sudah tidak berlaku</h1>
          <p className="muted" style={{ lineHeight: 1.5 }}>Tautan atau kode ganti kata sandi hanya berlaku sebentar. Minta kode baru dengan email kamu.</p>
          <button type="button" className="btn tekan" onClick={() => pindah('/host/lupa')}>Minta kode baru</button>
          <button type="button" className="btn sekunder kecil" onClick={() => pindah('/host')}>← Kembali ke halaman masuk</button>
        </div>
      </main>
      <Kredit />
    </div>
  )
}

function SandiBaru({ onSelesai }) {
  const [sandi, setSandi] = useState('')
  const [ulang, setUlang] = useState('')
  const [err, setErr] = useState('')
  const [sibuk, setSibuk] = useState(false)
  async function simpan(e) {
    e.preventDefault(); setErr('')
    if (sandi.length < 8) { setErr('Kata sandi minimal 8 karakter.'); return }
    if (sandi !== ulang) { setErr('Kedua kata sandi belum sama. Periksa dengan tombol Lihat.'); return }
    setSibuk(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: sandi, data: { kredensial_diperbarui: true } })
      if (error) throw error
      onSelesai()
    } catch (e2) { setErr(pesanError(e2)) } finally { setSibuk(false) }
  }
  return (
    <div className="host">
      <Kepala kanan={<TautanPanduan />} />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <form onSubmit={simpan} className="kartu-besar" style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>Buat kata sandi baru</h1>
          <p className="muted" style={{ lineHeight: 1.5 }}>Email kamu sudah terkonfirmasi. Pilih kata sandi baru, minimal 8 karakter.</p>
          <InputSandi label="KATA SANDI BARU" value={sandi} onChange={setSandi} autoComplete="new-password" />
          <InputSandi label="ULANGI KATA SANDI" value={ulang} onChange={setUlang} autoComplete="new-password" />
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn tekan" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Simpan kata sandi'}</button>
        </form>
      </main>
      <Kredit />
    </div>
  )
}

function MenuAkun({ user }) {
  const [buka, setBuka] = useState(false)
  const [p, setP] = useState(null)
  const akar = useRef(null)
  const id = useId()
  useEffect(() => { ambilProfil(user.id).then(setP).catch(() => {}) }, [user.id])
  useEffect(() => {
    if (!buka) return
    const tutup = (e) => { if (!akar.current?.contains(e.target)) setBuka(false) }
    const esc = (e) => { if (e.key === 'Escape') setBuka(false) }
    document.addEventListener('pointerdown', tutup)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', tutup); document.removeEventListener('keydown', esc) }
  }, [buka])
  return (
    <div className="menu-akun" ref={akar}>
      <button type="button" className="chip-profil" aria-expanded={buka} aria-controls={id} onClick={() => setBuka(!buka)}>
        <Avatar id={p?.avatar || 'p1'} size={36} />
        <span>{p?.nama || 'Akun saya'}</span>
        <span aria-hidden>▾</span>
      </button>
      {buka && (
        <div id={id} className="menu-akun-isi">
          <button type="button" className="btn sekunder kecil" onClick={() => { setBuka(false); pindah('/host/profil') }}>Profil saya</button>
          <TautanPanduan />
          <TombolInstal gelap />
          <button type="button" className="btn sekunder kecil" onClick={() => supabase.auth.signOut()}>Keluar</button>
        </div>
      )}
    </div>
  )
}

function Mulai({ kosong }) {
  return (
    <section className="kartu-besar hero-mulai" style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start' }}>
      <h1 style={{ fontSize: 32, fontWeight: 800 }}>{kosong ? 'Buat sesi pertamamu' : 'Mulai sesi baru'}</h1>
      <p className="muted" style={{ lineHeight: 1.5 }}>
        {kosong ? 'Pilih peserta dan paket, lalu bagikan PIN. Peserta gabung dari HP tanpa akun.' : 'Pilih peserta dan paket, lalu buka lobi.'}
      </p>
      <button type="button" className="btn tekan" onClick={() => pindah('/host/baru')}>+ Buat sesi baru</button>
    </section>
  )
}

function Panel({ user }) {
  const akar = useRef(null)
  useMasuk(akar)
  return (
    <div className="host" ref={akar}>
      <Kepala kanan={<MenuAkun user={user} />} />
      <main data-masuk style={{ display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1040, width: '100%', margin: '0 auto' }}>
        <ImbauanAkunLama user={user} />
        <SesiSaya user={user}>{({ kosong }) => <Mulai kosong={kosong} />}</SesiSaya>
      </main>
      <Kredit />
    </div>
  )
}

function HalamanBaru({ user }) {
  const akar = useRef(null)
  useMasuk(akar)
  return (
    <div className="host" ref={akar}>
      <Kepala kanan={<MenuAkun user={user} />} />
      <div data-masuk><BuatSesi user={user} /></div>
      <Kredit />
    </div>
  )
}
