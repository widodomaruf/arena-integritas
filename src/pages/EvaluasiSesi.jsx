import { useEffect, useState } from 'react'
import { pindah } from '../App.jsx'
import { supabase, pesanError } from '../supabase.js'
import { muatSesiLengkap, judulSesi, catatanAnalisis, htmlEvaluasi, unduhWord, cetakPdf } from '../lib/dokumen.js'
import { unduhCsv } from '../lib/csv.js'

const Kartu = ({ label, nilai, ket }) => (
  <div className="kartu-pilih" style={{ cursor: 'default' }}>
    <span className="label">{label}</span>
    <span style={{ fontSize: 34, fontWeight: 800 }}>{nilai ?? '-'}</span>
    {ket && <span className="muted" style={{ fontSize: 15, fontWeight: 600 }}>{ket}</span>}
  </div>
)

const ASPEK = [['materi', 'Materi'], ['penyampaian', 'Penyampaian'], ['fasilitator', 'Fasilitator'], ['penerapan', 'Penerapan']]

export default function EvaluasiSesi({ sid }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    muatSesiLengkap(sid).then((x) => (x.login ? setD(x) : pindah('/host'))).catch((e) => setErr(pesanError(e)))
  }, [sid])
  if (err) return <div className="host"><p className="error">{err}</p><button className="btn kecil" onClick={() => pindah('/host')}>Kembali</button></div>
  if (!d) return <div className="host"><p className="muted">Memuat evaluasi…</p></div>
  const { ev } = d
  const naik = ev.pre_rata != null && ev.post_rata != null ? ev.post_rata - ev.pre_rata : null

  /** Satu baris per responden survei. Survei anonim, jadi tidak ada nama atau ID peserta. */
  async function unduhSurvei() {
    try {
      const { data, error } = await supabase.rpc('get_session_survei', { p_session: sid })
      if (error) throw error
      const baris = (data || []).map((r) => ({ hari: r.hari, materi: r.skor?.materi, penyampaian: r.skor?.penyampaian, fasilitator: r.skor?.fasilitator, penerapan: r.skor?.penerapan, saran: r.saran }))
      unduhCsv(`survei-${sid.slice(0, 8)}`, ['hari', 'materi', 'penyampaian', 'fasilitator', 'penerapan', 'saran'], baris)
    } catch (e) { setErr(pesanError(e)) }
  }
  return (
    <main className="host" style={{ gap: 24, maxWidth: 1040, margin: '0 auto', width: '100%' }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn sekunder kecil" onClick={() => pindah('/host')}>← Ruang fasilitator</button>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn sekunder kecil" onClick={unduhSurvei}>Unduh survei (CSV)</button>
          <button className="btn sekunder kecil" onClick={() => unduhWord('evaluasi-sesi', htmlEvaluasi(d))}>Unduh Word</button>
          <button className="btn tekan kecil" onClick={() => cetakPdf(htmlEvaluasi(d)) || setErr('Izinkan jendela pop-up untuk mencetak PDF.')}>Cetak PDF</button>
        </span>
      </div>
      <header>
        <span className="label">Evaluasi sesi</span>
        <h1 style={{ fontSize: 32, fontWeight: 800 }}>{judulSesi(d.s)}</h1>
      </header>
      <section aria-label="Ringkasan" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <Kartu label="Peserta" nilai={ev.peserta} ket={`${ev.soal} soal`} />
        <Kartu label="Rata pre-test" nilai={ev.pre_rata} />
        <Kartu label="Rata post-test" nilai={ev.post_rata} ket={naik != null ? `${naik >= 0 ? '+' : ''}${naik} poin` : undefined} />
        <Kartu label="Responden survei" nilai={ev.responden} />
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 className="label">Level 2: pemahaman per topik (% benar)</h2>
        {(ev.topik || []).length ? (
          <table className="tabel-eval" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th scope="col" style={{ textAlign: 'left' }}>Topik</th><th scope="col">Pre</th><th scope="col">Post</th></tr></thead>
            <tbody>{ev.topik.map((t) => <tr key={t.topik}><th scope="row" style={{ textAlign: 'left' }}>{t.topik}</th><td style={{ textAlign: 'center' }}>{t.pre ?? '-'}</td><td style={{ textAlign: 'center' }}>{t.post ?? '-'}</td></tr>)}</tbody>
          </table>
        ) : <p className="muted">Sesi ini tidak memakai pre/post-test.</p>}
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 className="label">Level 1: reaksi peserta (skala 1-5)</h2>
        {ev.responden ? (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 8 }}>
            {ASPEK.map(([k, n]) => (
              <li key={k} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 40px', gap: 12, alignItems: 'center' }}>
                <span style={{ fontWeight: 700 }}>{n}</span>
                <span style={{ background: 'var(--line)', borderRadius: 999, height: 12 }} aria-hidden><span style={{ display: 'block', height: 12, borderRadius: 999, background: 'var(--toska)', width: `${((ev.reaksi?.[k] || 0) / 5) * 100}%` }} /></span>
                <span style={{ fontWeight: 800 }}>{ev.reaksi?.[k] ?? '-'}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted">Belum ada yang mengisi survei.</p>}
        {(ev.saran || []).length > 0 && <ul style={{ paddingLeft: 20 }}>{ev.saran.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 className="label">Catatan analisis</h2>
        {catatanAnalisis(ev).map((x, i) => <p key={i} style={{ fontSize: 18 }}>{x}</p>)}
      </section>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn tekan" onClick={() => pindah(`/host/laporan/${sid}`)}>Susun laporan</button>
        <button className="btn sekunder" onClick={() => pindah(`/host/dokumen/${sid}`)}>Dokumen portofolio</button>
      </div>
    </main>
  )
}
