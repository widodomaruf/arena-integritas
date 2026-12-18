import { useEffect, useState } from 'react'
import { pindah } from '../App.jsx'
import { pesanError } from '../supabase.js'
import { unduhHasilKuis, unduhSurvei } from '../lib/csv.js'
import { muatSesiLengkap, judulSesi, htmlRencana, htmlLaporan, htmlEvaluasi, unduhWord, cetakPdf } from '../lib/dokumen.js'

export default function DokumenSesi({ sid }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    muatSesiLengkap(sid).then((x) => (x.login ? setD(x) : pindah('/host'))).catch((e) => setErr(pesanError(e)))
  }, [sid])
  if (err && !d) return <div className="host"><p className="error">{err}</p><button className="btn kecil" onClick={() => pindah('/host')}>Kembali</button></div>
  if (!d) return <div className="host"><p className="muted">Memuat dokumen…</p></div>

  const laporanAda = !!d.lap?.terkirim_at || !!(d.lap && (d.lap.kesimpulan || d.lap.rekomendasi))
  const DOK = [
    { id: 'rencana', judul: 'Rencana kegiatan', ket: d.s.rencana?.tujuan ? 'Tujuan, sasaran, metode, alat ukur, dan susunan acara.' : 'Sesi lama: bagian yang belum ada dikosongkan. Isi sendiri lewat Ubah.', html: () => htmlRencana(d), siap: true, nama: 'rencana-kegiatan', ubah: `/host/rencana/${sid}` },
    { id: 'laporan', judul: 'Laporan kegiatan penyuluhan', ket: laporanAda ? 'Berisi ringkasan, kesimpulan, dan rekomendasi Anda.' : 'Belum dilengkapi. Isi dulu kesimpulan dan rekomendasi.', html: () => htmlLaporan(d), siap: true, nama: 'laporan-kegiatan', ubah: `/host/laporan/${sid}` },
    { id: 'evaluasi', judul: 'Evaluasi sesi', ket: 'Hasil pre/post-test dan reaksi peserta (Kirkpatrick level 1 dan 2).', html: () => htmlEvaluasi(d), siap: true, nama: 'evaluasi-sesi', ubah: `/host/evaluasi/${sid}` },
  ]
  return (
    <main className="host" style={{ gap: 24, maxWidth: 820, margin: '0 auto', width: '100%' }}>
      <button className="btn sekunder kecil" style={{ alignSelf: 'flex-start' }} onClick={() => pindah('/host')}>← Ruang fasilitator</button>
      <header><span className="label">Dokumen portofolio</span><h1 style={{ fontSize: 32, fontWeight: 800 }}>{judulSesi(d.s)}</h1>
        <p className="muted">Unduh sebagai Word untuk disunting, atau cetak sebagai PDF. Isinya dibuat dari data sesi ini.</p></header>
      {err && <p className="error" role="alert">{err}</p>}
      <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 12 }}>
        {DOK.map((x) => (
          <li key={x.id} className="kartu-pilih" style={{ cursor: 'default', gap: 10 }}>
            <span style={{ fontSize: 20, fontWeight: 800 }}>{x.judul}</span>
            <span className="muted" style={{ fontSize: 15, fontWeight: 600 }}>{x.ket}</span>
            <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn sekunder kecil" disabled={!x.siap} onClick={() => unduhWord(x.nama, x.html())}>Unduh Word</button>
              <button className="btn tekan kecil" disabled={!x.siap} onClick={() => cetakPdf(x.html()) || setErr('Izinkan jendela pop-up untuk mencetak PDF.')}>Cetak PDF</button>
              {x.ubah && <button className="btn teks" onClick={() => pindah(x.ubah)}>{x.id === 'laporan' ? 'Isi laporan' : x.id === 'rencana' ? 'Ubah' : 'Lihat'}</button>}
            </span>
          </li>
        ))}
      </ul>
      <section className="kartu-pilih" style={{ cursor: 'default', gap: 10 }} aria-label="Data mentah">
        <span style={{ fontSize: 20, fontWeight: 800 }}>Data mentah (CSV)</span>
        <span className="muted" style={{ fontSize: 15, fontWeight: 600 }}>Satu baris per jawaban peserta, dan satu baris per responden survei. Bisa dibuka di Excel.</span>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn sekunder kecil" onClick={() => unduhHasilKuis(sid).catch((e) => setErr(pesanError(e)))}>Unduh hasil kuis (CSV)</button>
          <button className="btn sekunder kecil" onClick={() => unduhSurvei(sid).catch((e) => setErr(pesanError(e)))}>Unduh survei (CSV)</button>
        </span>
      </section>
    </main>
  )
}
