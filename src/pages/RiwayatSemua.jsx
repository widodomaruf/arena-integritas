import { useEffect, useState } from 'react'
import { supabase, pesanError } from '../supabase.js'
import { pindah } from '../App.jsx'
import { Baris } from './SesiSaya.jsx'

export default function RiwayatSemua() {
  const [daftar, setDaftar] = useState(null)
  const [konfirmasi, setKonfirmasi] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    ;(async () => {
      const { data: u } = await supabase.auth.getUser()
      if (!u.user || u.user.is_anonymous) return pindah('/host')
      const { data, error } = await supabase.from('sessions').select('id, pin, game, judul, status, created_at, ended_at, mode_jalan')
        .eq('host_id', u.user.id).eq('status', 'ended').order('created_at', { ascending: false }).limit(500)
      if (error) setErr(pesanError(error))
      setDaftar(data || [])
    })()
  }, [])

  async function hapus(id) {
    setSibuk(true); setErr('')
    const { error } = await supabase.from('sessions').delete().eq('id', id)
    setSibuk(false)
    if (error) { setErr(pesanError(error)); return }
    setKonfirmasi('')
    setDaftar((d) => d.filter((s) => s.id !== id))
    try { localStorage.removeItem(`ai_sesi_${id}`); localStorage.removeItem(`ai_paket_${id}`); localStorage.removeItem(`ai_dilema_${id}`) } catch {}
  }

  return (
    <main className="host" style={{ gap: 20, maxWidth: 900, margin: '0 auto', width: '100%' }}>
      <button className="btn sekunder kecil" style={{ alignSelf: 'flex-start' }} onClick={() => pindah('/host')}>← Ruang fasilitator</button>
      <header><span className="label">Riwayat sesi</span><h1 style={{ fontSize: 32, fontWeight: 800 }}>Semua sesi selesai{daftar ? ` (${daftar.length})` : ''}</h1></header>
      {err && <p className="error" role="alert">{err}</p>}
      {!daftar ? <p className="muted">Memuat riwayat…</p> : daftar.length === 0 ? <p className="muted">Belum ada sesi yang selesai.</p> : (
        <ul className="daftar-sesi">{daftar.map((s) => <Baris key={s.id} s={s} selesai konfirmasi={konfirmasi} setKonfirmasi={setKonfirmasi} hapus={hapus} sibuk={sibuk} />)}</ul>
      )}
    </main>
  )
}
