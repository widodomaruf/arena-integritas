import { useEffect, useState } from 'react'
import { supabase, NAMA_SESI, pesanError } from '../supabase.js'
import { pindah } from '../App.jsx'
import { ambilProfil } from './Profil.jsx'

const STATUS = { lobby: 'Menunggu peserta', running: 'Sedang berjalan', reveal: 'Sedang berjalan' }
const tanggal = (t) => (t ? new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')

/** Tombol ikon: tulisan keterangan muncul saat kursor didekatkan dan dibaca pembaca layar. */
function IkonTombol({ judul, onClick, warna = 'var(--toska-strong)', children }) {
  return (
    <button type="button" className="btn sekunder kecil" title={judul} aria-label={judul} onClick={onClick}
      style={{ width: 44, height: 44, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: warna, borderColor: warna }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
    </button>
  )
}

export function Baris({ s, selesai, konfirmasi, setKonfirmasi, hapus, sibuk, bukaLobi }) {
  const tersimpan = s.disimpan === 'true' && s.status === 'lobby'
  const judul = s.judul || NAMA_SESI[s.game] || s.game
  const buka = () => (tersimpan && bukaLobi ? bukaLobi(s) : pindah(selesai ? `/host/riwayat/${s.id}` : `/host/${s.id}`))
  const mau = konfirmasi === s.id
  return (
    <li className={selesai ? 'baris-sesi' : 'sesi-jalan'}>
      <a href={selesai ? `/host/riwayat/${s.id}` : tersimpan ? '/host' : `/host/${s.id}`} onClick={(e) => { e.preventDefault(); buka() }} className="info-sesi"
        aria-label={selesai ? `Lihat laporan ${judul}, PIN ${s.pin}` : undefined}>
        <span className="info-teks">
          <span style={{ fontWeight: 800 }}>{judul}</span>
          <span className="muted" style={{ fontSize: 15 }}>PIN {s.pin} · {tanggal(selesai ? s.ended_at || s.created_at : s.created_at)}{!selesai && ` · ${tersimpan ? 'Tersimpan, belum dibuka' : STATUS[s.status] || s.status}`}</span>
        </span>
      </a>
      {mau ? (
        <span className="konfirmasi-hapus" role="group" aria-label={`Konfirmasi hapus sesi PIN ${s.pin}`}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>{selesai ? 'Hapus riwayat ini?' : 'Hapus sesi ini?'} Data peserta ikut terhapus.</span>
          <button type="button" className="btn kecil" style={{ background: 'var(--salah)', color: '#fff' }} disabled={sibuk} onClick={() => hapus(s.id)}>Ya, hapus</button>
          <button type="button" className="btn sekunder kecil" onClick={() => setKonfirmasi('')}>Batal</button>
        </span>
      ) : (
        <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {!selesai && <button type="button" className="btn tekan kecil" disabled={sibuk} onClick={buka}>{tersimpan ? 'Buka lobi' : 'Lanjutkan'}</button>}
          {selesai && s.mode_jalan === 'pre_post' && <button type="button" className="btn sekunder kecil" onClick={() => pindah(`/host/evaluasi/${s.id}`)}>Evaluasi</button>}
          {selesai && <IkonTombol judul="Lihat laporan" onClick={() => pindah(`/host/riwayat/${s.id}`)}><path d="M4 20V11M10 20V5M16 20v-8M22 20H2" /></IkonTombol>}
          {selesai && <IkonTombol judul="Dokumen" warna="var(--navy, #14284B)" onClick={() => pindah(`/host/dokumen/${s.id}`)}><path d="M14 3H6v18h12V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h6" /></IkonTombol>}
          <IkonTombol judul="Hapus" warna="var(--salah)" onClick={() => setKonfirmasi(s.id)}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></IkonTombol>
        </span>
      )}
    </li>
  )
}

const KOLOM_PROFIL = [['nama', 'nama'], ['no_reg_paksi', 'nomor registrasi PAKSI'], ['skema_paksi', 'skema PAKSI'], ['instansi', 'instansi']]

// Pengingat mengisi profil: laporan dan dokumen memakai data ini, jadi hilang sendiri setelah lengkap.
function BannerProfil({ uid }) {
  const [kurang, setKurang] = useState([])
  useEffect(() => {
    ambilProfil(uid).then((p) => setKurang(KOLOM_PROFIL.filter(([k]) => !p?.[k]?.toString().trim()).map(([, label]) => label))).catch(() => {})
  }, [uid])
  if (!kurang.length) return null
  return (
    <section className="kartu" aria-label="Lengkapi profil" style={{ display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', borderColor: 'var(--kuning)' }}>
      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <p style={{ fontWeight: 800, fontSize: 18 }}>Lengkapi profil Anda</p>
        <p className="muted" style={{ lineHeight: 1.5 }}>Belum terisi: {kurang.join(', ')}. Data ini otomatis dipakai di kop laporan, evaluasi, dan dokumen portofolio.</p>
      </div>
      <button type="button" className="btn tekan" onClick={() => pindah('/host/profil')}>Isi profil</button>
    </section>
  )
}

export default function SesiSaya({ user, children }) {
  const [daftar, setDaftar] = useState(null)
  const [konfirmasi, setKonfirmasi] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [err, setErr] = useState('')

  async function muat() {
    const { data, error } = await supabase.from('sessions').select('id, pin, game, judul, status, created_at, ended_at, mode_jalan, disimpan:rencana->>disimpan')
      .eq('host_id', user.id).order('created_at', { ascending: false }).limit(60)
    if (error) setErr(pesanError(error))
    setDaftar(data || [])
  }
  useEffect(() => { muat() }, [user.id])

  async function hapus(id) {
    setSibuk(true); setErr('')
    const { error } = await supabase.from('sessions').delete().eq('id', id)
    setSibuk(false)
    if (error) { setErr(pesanError(error)); return }
    setKonfirmasi('')
    setDaftar((d) => d.filter((s) => s.id !== id))
    try { localStorage.removeItem(`ai_sesi_${id}`); localStorage.removeItem(`ai_paket_${id}`); localStorage.removeItem(`ai_dilema_${id}`) } catch {}
  }

  async function bukaLobi(s) {
    setSibuk(true); setErr('')
    try {
      const { data: row, error } = await supabase.from('sessions').select('rencana').eq('id', s.id).maybeSingle()
      if (error) throw error
      const { disimpan, ...sisa } = row?.rencana || {}
      const { error: e2 } = await supabase.from('sessions').update({ rencana: sisa }).eq('id', s.id)
      if (e2) throw e2
      pindah(`/host/${s.id}`)
    } catch (e) { setErr(pesanError(e)) } finally { setSibuk(false) }
  }

  if (!daftar) return children ? children({ kosong: false }) : null
  const semuaTerbuka = daftar.filter((s) => s.status !== 'ended')
  const tersimpan = semuaTerbuka.filter((s) => s.disimpan === 'true' && s.status === 'lobby')
  const terbuka = semuaTerbuka.filter((s) => !tersimpan.includes(s))
  const selesai = daftar.filter((s) => s.status === 'ended')
  const umum = { konfirmasi, setKonfirmasi, hapus, sibuk, bukaLobi }
  const baruDisimpan = new URLSearchParams(window.location.search).get('tersimpan') === '1'
  const tampil = selesai.slice(0, 3)
  return (
    <>
      <BannerProfil uid={user.id} />
      {err && <p className="error" role="alert">{err}</p>}
      {selesai.length > 0 && (
        <section aria-label="Ringkasan" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          <div className="kartu-pilih" style={{ cursor: 'default' }}><span className="label">Sesi selesai</span><span style={{ fontSize: 32, fontWeight: 800 }}>{selesai.length}</span></div>
          <div className="kartu-pilih" style={{ cursor: 'default' }}><span className="label">Sesi pre/post</span><span style={{ fontSize: 32, fontWeight: 800 }}>{selesai.filter((x) => x.mode_jalan === 'pre_post').length}</span></div>
          <div className="kartu-pilih" style={{ cursor: 'default' }}><span className="label">Sesi berjalan</span><span style={{ fontSize: 32, fontWeight: 800 }}>{terbuka.length}</span></div>
        </section>
      )}
      {baruDisimpan && <p role="status" style={{ fontWeight: 700 }}>Sesi tersimpan. Buka lobinya dari daftar "Sesi tersimpan" saat acara akan dimulai.</p>}
      {tersimpan.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="label">Sesi tersimpan</h2>
          <ul className="daftar-sesi">{tersimpan.map((s) => <Baris key={s.id} s={s} {...umum} />)}</ul>
        </section>
      )}
      {terbuka.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="label">Sesi yang sedang berjalan</h2>
          <ul className="daftar-sesi">{terbuka.map((s) => <Baris key={s.id} s={s} {...umum} />)}</ul>
        </section>
      )}
      {children && children({ kosong: daftar.length === 0 })}
      {daftar.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="label">Riwayat terbaru</h2>
          {selesai.length ? (
            <>
              <ul className="daftar-sesi">{tampil.map((s) => <Baris key={s.id} s={s} selesai {...umum} />)}</ul>
              {selesai.length > 3 && (
                <button type="button" className="btn sekunder kecil" style={{ alignSelf: 'flex-start' }} onClick={() => pindah('/host/riwayat')}>
                  Lihat semua riwayat ({selesai.length})
                </button>
              )}
            </>
          ) : <p className="muted">Belum ada sesi yang selesai. Laporan dan tombol cetak PDF muncul di sini setelah sesi diakhiri.</p>}
        </section>
      )}
    </>
  )
}
