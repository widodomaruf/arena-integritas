import { useEffect, useState } from 'react'
import { pindah } from '../App.jsx'
import { supabase, pesanError } from '../supabase.js'
import { muatSesiLengkap, judulSesi, htmlLaporan, unduhWord, cetakPdf } from '../lib/dokumen.js'
import { PilihKomitmen } from '../lib/komitmen.jsx'
import { unduhHasilKuis } from '../lib/csv.js'

const KOMPONEN = [
  ['Dasar dan tujuan', (d) => !!d.s.rencana?.tujuan],
  ['Waktu dan tempat', (d) => !!(d.f.tempat || d.s.rencana?.tempat)],
  ['Penyelenggara', (d) => !!d.f.penyelenggara.trim()],
  ['Jumlah peserta', (d) => d.ev.peserta > 0],
  ['Ringkasan materi', (d) => !!d.f.ringkasan_materi.trim()],
  ['Hasil evaluasi', (d) => d.ev.responden > 0 || d.ev.post_rata != null],
  ['Kesimpulan', (d) => !!d.f.kesimpulan.trim()],
  ['Rekomendasi', (d) => !!d.f.rekomendasi.trim()],
  ['Dokumentasi/tautan', (d) => d.f.tautan.some((t) => t.url.trim())],
]
const BATAS = { tempat: 200, penyelenggara: 200, ringkasan_materi: 3000, kesimpulan: 3000, rekomendasi: 3000, komitmen: 3000 }

function Isian({ id, label, nilai, ubah, baris }) {
  return (
    <label htmlFor={id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontWeight: 800 }}>{label}</span>
      {baris ? <textarea id={id} rows={baris} maxLength={BATAS[id]} value={nilai} onChange={ubah} />
        : <input id={id} maxLength={BATAS[id]} value={nilai} onChange={ubah} />}
    </label>
  )
}

export default function LaporanPortofolio({ sid }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [err, setErr] = useState('')
  const [pesan, setPesan] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [tab, setTab] = useState('isi')

  useEffect(() => {
    muatSesiLengkap(sid).then((x) => {
      if (!x.login) return pindah('/host')
      const l = x.lap || {}
      setD(x)
      setF({ tempat: l.tempat ?? x.s.rencana?.tempat ?? '', penyelenggara: l.penyelenggara ?? '', ringkasan_materi: l.ringkasan_materi ?? x.s.rencana?.materi ?? '',
        kesimpulan: l.kesimpulan ?? '', rekomendasi: l.rekomendasi ?? '', komitmen_aktif: !!l.komitmen_aktif, komitmen: l.komitmen ?? '',
        tautan: Array.isArray(l.tautan) && l.tautan.length ? l.tautan : [{ judul: '', url: '' }] })
    }).catch((e) => setErr(pesanError(e)))
  }, [sid])

  if (err && !d) return <div className="host"><p className="error">{err}</p><button className="btn kecil" onClick={() => pindah('/host')}>Kembali</button></div>
  if (!d || !f) return <div className="host"><p className="muted">Memuat laporan…</p></div>

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPesan('') }
  const tautanBersih = f.tautan.filter((t) => t.url.trim()).slice(0, 10).map((t) => ({ judul: t.judul.trim().slice(0, 100), url: t.url.trim().slice(0, 300) }))
  const tautanBad = tautanBersih.find((t) => !/^https?:\/\//i.test(t.url))
  const lengkap = KOMPONEN.map(([n, cek]) => [n, cek({ ...d, f })])

  async function simpan() {
    if (tautanBad) { setErr('Tautan harus diawali http:// atau https://.'); return }
    setSibuk(true); setErr('')
    const { error } = await supabase.from('session_reports').upsert({
      session_id: sid, tempat: f.tempat.trim(), penyelenggara: f.penyelenggara.trim(), ringkasan_materi: f.ringkasan_materi.trim(),
      kesimpulan: f.kesimpulan.trim(), rekomendasi: f.rekomendasi.trim(), komitmen_aktif: f.komitmen_aktif, komitmen: f.komitmen.trim(), tautan: tautanBersih, updated_at: new Date().toISOString(),
    })
    setSibuk(false)
    if (error) { setErr(pesanError(error)); return }
    setPesan('Laporan tersimpan.')
    setD({ ...d, lap: { ...f, tautan: tautanBersih } })
  }
  const dok = { ...d, lap: { ...f, tautan: tautanBersih } }

  return (
    <main className="host" style={{ gap: 24, maxWidth: 820, margin: '0 auto', width: '100%' }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <button className="btn sekunder kecil" onClick={() => pindah('/host')}>← Ruang fasilitator</button>
        <button className="btn sekunder kecil" onClick={() => pindah(`/host/evaluasi/${sid}`)}>Lihat evaluasi</button>
      </div>
      <header><span className="label">Laporan kegiatan penyuluhan</span><h1 style={{ fontSize: 32, fontWeight: 800 }}>{judulSesi(d.s)}</h1>
        <p className="muted">Angka peserta dan hasil terisi otomatis. Lengkapi bagian yang perlu tulisan Anda.</p></header>

      {tab === 'isi' && (<>
      <section aria-label="Kelengkapan" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 className="label">Kelengkapan laporan ({lengkap.filter(([, ok]) => ok).length} dari {lengkap.length})</h2>
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {lengkap.map(([n, ok]) => <li key={n} style={{ padding: '6px 14px', borderRadius: 999, fontWeight: 700, border: '2px solid var(--line)', background: ok ? 'var(--toska)' : 'transparent', color: ok ? '#0E1A30' : 'inherit' }}>{ok ? '✓ ' : '○ '}{n}</li>)}
        </ul>
      </section>

      <Isian id="tempat" label="Tempat kegiatan" nilai={f.tempat} ubah={set('tempat')} />
      <Isian id="penyelenggara" label="Penyelenggara" nilai={f.penyelenggara} ubah={set('penyelenggara')} />
      <Isian id="ringkasan_materi" label="Ringkasan materi" nilai={f.ringkasan_materi} ubah={set('ringkasan_materi')} baris={4} />
      <Isian id="kesimpulan" label="Kesimpulan" nilai={f.kesimpulan} ubah={set('kesimpulan')} baris={4} />
      <Isian id="rekomendasi" label="Rekomendasi tindak lanjut" nilai={f.rekomendasi} ubah={set('rekomendasi')} baris={4} />

      <fieldset style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontWeight: 800, marginBottom: 6 }}>Komitmen SDG/ESG</legend>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
          <input type="checkbox" checked={f.komitmen_aktif} onChange={(e) => { setF({ ...f, komitmen_aktif: e.target.checked }); setPesan('') }} style={{ width: 18, height: 18, margin: 0 }} />
          Sertakan komitmen SDG/ESG di laporan ini (pilihan fasilitator)
        </label>
        {f.komitmen_aktif && <PilihKomitmen nilai={f.komitmen} ubah={(v) => { setF({ ...f, komitmen: v }); setPesan('') }} />}
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontWeight: 800, marginBottom: 6 }}>Dokumentasi dan tautan</legend>
        {f.tautan.map((t, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', gap: 8 }}>
            <input aria-label={`Judul tautan ${i + 1}`} placeholder="Judul" value={t.judul} maxLength={100}
              onChange={(e) => setF({ ...f, tautan: f.tautan.map((x, k) => (k === i ? { ...x, judul: e.target.value } : x)) })} />
            <input aria-label={`Alamat tautan ${i + 1}`} placeholder="https://" inputMode="url" value={t.url} maxLength={300}
              onChange={(e) => setF({ ...f, tautan: f.tautan.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} />
          </div>
        ))}
        {f.tautan.length < 10 && <button type="button" className="btn sekunder kecil" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, tautan: [...f.tautan, { judul: '', url: '' }] })}>Tambah tautan</button>}
      </fieldset>

      </>)}
      {err && <p className="error" role="alert">{err}</p>}
      {pesan && <p role="status" style={{ fontWeight: 700 }}>{pesan}</p>}
      {tab === 'isi' && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn tekan" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan…' : 'Simpan laporan'}</button>
          <button className="btn sekunder" onClick={() => setTab('laporan')}>Lihat laporan →</button>
        </div>
      )}
      {tab === 'laporan' && (<>
        <p className="muted" style={{ margin: 0 }}>Pratinjau dari isian terbaru. Simpan dulu agar tersimpan di server.</p>
        <iframe title="Pratinjau laporan kegiatan" srcDoc={htmlLaporan(dok)} style={{ width: '100%', minHeight: 900, border: '1px solid var(--line)', borderRadius: 12, background: '#fff' }} />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn sekunder" onClick={() => setTab('isi')}>← Ubah isian</button>
          <button className="btn sekunder" onClick={() => unduhWord('laporan-kegiatan', htmlLaporan(dok))}>Unduh Word</button>
          <button className="btn tekan" onClick={() => cetakPdf(htmlLaporan(dok)) || setErr('Izinkan jendela pop-up untuk mencetak PDF.')}>Cetak PDF</button>
          <button className="btn sekunder" onClick={() => unduhHasilKuis(sid).catch((e) => setErr(pesanError(e)))}>Unduh hasil kuis (CSV)</button>
        </div>
      </>)}
    </main>
  )
}
