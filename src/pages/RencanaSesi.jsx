import { useEffect, useState } from 'react'
import { pindah } from '../App.jsx'
import { supabase, NAMA_SESI, pesanError } from '../supabase.js'
import { muatSesiLengkap, judulSesi } from '../lib/dokumen.js'

const BAGIAN = [['tujuan', 'Tujuan', 3], ['sasaran', 'Sasaran', 1], ['materi', 'Materi', 2], ['metode', 'Metode', 2], ['alat', 'Alat ukur', 2], ['tempat', 'Tempat', 1], ['jam', 'Waktu', 1], ['panitia', 'Panitia', 2]]

export default function RencanaSesi({ sid }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [err, setErr] = useState('')
  const [pesan, setPesan] = useState('')
  const [sibuk, setSibuk] = useState(false)

  useEffect(() => {
    muatSesiLengkap(sid).then((x) => {
      if (!x.login) return pindah('/host')
      const r = x.s.rencana || {}
      setD(x)
      setF({
        ...Object.fromEntries(BAGIAN.map(([k]) => [k, r[k] ?? ''])),
        metode: r.metode ?? `Permainan edukatif: ${NAMA_SESI[x.s.game] || x.s.game}`,
        sarana: Array.isArray(r.sarana) ? r.sarana.join(', ') : r.sarana ?? '',
        jadwal: Array.isArray(r.jadwal) && r.jadwal.length ? r.jadwal : [{ nama: '', waktu: '' }],
        komitmen_aktif: !!r.komitmen_aktif,
        komitmen: r.komitmen ?? '',
        tautan: Array.isArray(r.tautan) && r.tautan.length ? r.tautan : [{ judul: '', url: '' }],
      })
    }).catch((e) => setErr(pesanError(e)))
  }, [sid])

  if (err && !d) return <div className="host"><p className="error">{err}</p><button className="btn kecil" onClick={() => pindah('/host')}>Kembali</button></div>
  if (!d || !f) return <div className="host"><p className="muted">Memuat rencana…</p></div>

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPesan('') }
  const ubahJadwal = (i, k, v) => { setF({ ...f, jadwal: f.jadwal.map((j, n) => (n === i ? { ...j, [k]: v } : j)) }); setPesan('') }

  const tautanBersih = f.tautan.filter((t) => t.url.trim()).slice(0, 10).map((t) => ({ judul: t.judul.trim().slice(0, 100), url: t.url.trim().slice(0, 300) }))
  const tautanBad = tautanBersih.find((t) => !/^https?:\/\//i.test(t.url))
  const ubahTautan = (i, k, v) => { setF({ ...f, tautan: f.tautan.map((x, n) => (n === i ? { ...x, [k]: v } : x)) }); setPesan('') }

  async function simpan() {
    if (tautanBad) { setErr('Tautan harus diawali http:// atau https://.'); return }
    setSibuk(true); setErr('')
    const lama = d.s.rencana || {}
    const baru = {
      ...lama,
      ...Object.fromEntries(BAGIAN.map(([k]) => [k, f[k].trim().slice(0, 600)])),
      sarana: f.sarana.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12),
      jadwal: f.jadwal.filter((j) => j.nama.trim()).slice(0, 15).map((j) => ({ nama: j.nama.trim().slice(0, 120), waktu: j.waktu.trim().slice(0, 40) })),
      komitmen_aktif: f.komitmen_aktif,
      komitmen: f.komitmen.trim().slice(0, 3000),
      tautan: tautanBersih,
    }
    const { error } = await supabase.from('sessions').update({ rencana: baru }).eq('id', sid)
    setSibuk(false)
    if (error) { setErr(pesanError(error)); return }
    setD({ ...d, s: { ...d.s, rencana: baru } })
    setPesan('Rencana tersimpan.')
  }

  return (
    <main className="host" style={{ gap: 20, maxWidth: 820, margin: '0 auto', width: '100%' }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <button className="btn sekunder kecil" onClick={() => pindah(`/host/dokumen/${sid}`)}>← Dokumen</button>
      </div>
      <header><span className="label">Rencana kegiatan</span><h1 style={{ fontSize: 32, fontWeight: 800 }}>{judulSesi(d.s)}</h1>
        <p className="muted">Bagian yang belum terisi dibiarkan kosong. Isi sendiri sesuai kegiatan sebenarnya.</p></header>
      {BAGIAN.map(([k, n, baris]) => (
        <label key={k} htmlFor={k} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontWeight: 800 }}>{n}</span>
          {baris > 1 ? <textarea id={k} rows={baris} maxLength={600} value={f[k]} onChange={set(k)} /> : <input id={k} maxLength={600} value={f[k]} onChange={set(k)} />}
        </label>
      ))}
      <label htmlFor="sarana" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontWeight: 800 }}>Sarana (pisahkan dengan koma)</span>
        <input id="sarana" value={f.sarana} onChange={set('sarana')} />
      </label>
      <fieldset style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontWeight: 800, marginBottom: 6 }}>Susunan acara</legend>
        {f.jadwal.map((j, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 8 }}>
            <input aria-label={`Kegiatan ${i + 1}`} placeholder="Kegiatan" maxLength={120} value={j.nama} onChange={(e) => ubahJadwal(i, 'nama', e.target.value)} />
            <input aria-label={`Waktu kegiatan ${i + 1}`} placeholder="Waktu" maxLength={40} value={j.waktu} onChange={(e) => ubahJadwal(i, 'waktu', e.target.value)} />
          </div>
        ))}
        {f.jadwal.length < 15 && <button type="button" className="btn sekunder kecil" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, jadwal: [...f.jadwal, { nama: '', waktu: '' }] })}>Tambah baris</button>}
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontWeight: 800, marginBottom: 6 }}>Komitmen SDG/ESG</legend>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
          <input type="checkbox" checked={f.komitmen_aktif} onChange={(e) => { setF({ ...f, komitmen_aktif: e.target.checked }); setPesan('') }} style={{ width: 18, height: 18, margin: 0 }} />
          Sertakan komitmen SDG/ESG di rencana ini (pilihan fasilitator)
        </label>
        {f.komitmen_aktif && (
          <label htmlFor="komitmen" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 800 }}>Komitmen</span>
            <textarea id="komitmen" rows={4} maxLength={3000} value={f.komitmen} onChange={set('komitmen')} />
          </label>
        )}
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontWeight: 800, marginBottom: 6 }}>Referensi bacaan (tautan)</legend>
        {f.tautan.map((t, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', gap: 8 }}>
            <input aria-label={`Judul tautan ${i + 1}`} placeholder="Judul" value={t.judul} maxLength={100} onChange={(e) => ubahTautan(i, 'judul', e.target.value)} />
            <input aria-label={`Alamat tautan ${i + 1}`} placeholder="https://" inputMode="url" value={t.url} maxLength={300} onChange={(e) => ubahTautan(i, 'url', e.target.value)} />
          </div>
        ))}
        {f.tautan.length < 10 && <button type="button" className="btn sekunder kecil" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, tautan: [...f.tautan, { judul: '', url: '' }] })}>Tambah tautan</button>}
      </fieldset>
      {err && <p className="error" role="alert">{err}</p>}
      {pesan && <p role="status" style={{ fontWeight: 700 }}>{pesan}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn tekan" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan rencana'}</button>
        <button className="btn sekunder" onClick={() => pindah(`/host/dokumen/${sid}`)}>Ke dokumen</button>
      </div>
    </main>
  )
}
