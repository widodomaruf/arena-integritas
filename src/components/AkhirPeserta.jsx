import { useEffect, useState } from 'react'
import { supabase, pesanError, TOPIK } from '../supabase.js'
import { pindah } from '../App.jsx'

export const PERNYATAAN = [
  ['materi', 'Materinya sesuai kebutuhan saya'],
  ['penyampaian', 'Cara penyampaiannya menarik'],
  ['fasilitator', 'Fasilitator menguasai materi'],
  ['penerapan', 'Saya berniat menerapkannya di tempat kerja atau sekolah'],
]
const LABEL = ['sangat kurang', 'kurang', 'cukup', 'baik', 'sangat baik']
const persen = (b, t) => (t ? Math.round((100 * b) / t) : null)

/** Hasil pre-test dan post-test pribadi. Hanya peserta itu yang melihatnya. */
export function HasilPrePost({ sid, bisaSurvei, onLanjut }) {
  const [h, setH] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    supabase.rpc('get_prepost_result', { p_session: sid }).then(({ data, error }) => {
      if (error) setErr(pesanError(error)); else setH(data)
    })
  }, [sid])
  if (err) return <p className="error" role="alert">{err}</p>
  if (!h) return <p className="muted">Memuat hasilmu…</p>
  const pre = persen(h.pre_benar, h.pre_total), post = persen(h.post_benar, h.post_total)
  if (pre == null || post == null) {
    return (
      <>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Sesi selesai</h1>
        <p className="muted" style={{ fontWeight: 700 }}>Hasil pre-test dan post-test belum lengkap, jadi kenaikan tidak bisa dihitung.</p>
        <button type="button" className="btn tekan" onClick={onLanjut}>{bisaSurvei ? 'Nilai sesi ini' : 'Selesai'}</button>
      </>
    )
  }
  const naik = post - pre
  const topik = (h.topik || []).filter((t) => t.pre != null && t.post != null).map((t) => ({ nama: TOPIK[t.topik] || t.topik, naik: t.post - t.pre }))
    .sort((a, b) => b.naik - a.naik).slice(0, 3)
  return (
    <>
      <span className="label">Sesi selesai</span>
      <h1 style={{ fontSize: 26, fontWeight: 800 }}>{naik > 0 ? `Pengetahuanmu naik ${naik} poin` : naik === 0 ? 'Pengetahuanmu bertahan' : 'Skormu turun sedikit'}</h1>
      <p className="muted" style={{ fontWeight: 700 }}>Skor dari soal yang sama di awal dan akhir sesi. Hanya kamu yang melihatnya.</p>
      <div style={{ display: 'flex', gap: 12, width: '100%' }}>
        <div className="kartu-besar" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <span className="label">Pre-test (awal)</span><span style={{ fontSize: 40, fontWeight: 800 }}>{pre}</span><span className="muted">dari 100</span>
        </div>
        <div className="kartu-besar" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <span className="label">Post-test (akhir)</span><span style={{ fontSize: 40, fontWeight: 800 }}>{post}</span><span className="muted">dari 100</span>
        </div>
      </div>
      <span className={`chip ${naik > 0 ? 'benar' : ''}`} style={{ fontSize: 20 }}>{naik > 0 ? '+' : ''}{naik} poin</span>
      {topik.some((t) => t.naik > 0) && (
        <div className="kartu" style={{ width: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="label">Paling naik</span>
          {topik.filter((t) => t.naik > 0).map((t) => (
            <p key={t.nama} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontWeight: 700 }}><span>{t.nama}</span><span>+{t.naik}</span></p>
          ))}
        </div>
      )}
      <button type="button" className="btn tekan" onClick={onLanjut}>{bisaSurvei ? 'Nilai sesi ini (1 menit)' : 'Selesai'}</button>
      {bisaSurvei && <button type="button" className="btn teks" onClick={() => onLanjut(true)}>Lewati dulu</button>}
    </>
  )
}

/** Survei reaksi anonim (Kirkpatrick level 1). Jawaban tidak membawa identitas peserta. */
export function Survei({ sid, onSelesai }) {
  const [nilai, setNilai] = useState({})
  const [saran, setSaran] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [err, setErr] = useState('')
  const [terkirim, setTerkirim] = useState(false)
  const lengkap = PERNYATAAN.every(([k]) => nilai[k])

  async function kirim() {
    if (!lengkap || sibuk) return
    setSibuk(true); setErr('')
    const { error } = await supabase.rpc('submit_survey', { p_session: sid, p_skor: nilai, p_saran: saran })
    setSibuk(false)
    if (error) { setErr(/sudah diisi/i.test(error.message) ? 'Penilaian dari HP ini sudah masuk.' : pesanError(error)); if (/sudah diisi/i.test(error.message)) setTerkirim(true); return }
    setTerkirim(true)
    onSelesai?.()
  }

  if (terkirim) {
    return (
      <>
        <img src="/bening-senang.svg" alt="" width="140" height="140" />
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Terima kasih.</h1>
        <p className="muted" style={{ fontWeight: 700 }}>Penilaianmu sudah masuk ke rangkuman fasilitator.</p>
        <button className="btn sekunder kecil" onClick={() => pindah('/gabung')}>Gabung sesi lain</button>
      </>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%', textAlign: 'left' }}>
      <div>
        <span className="label">Penilaian sesi · anonim</span>
        <h1 style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>Bagaimana sesi tadi?</h1>
        <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>Ketuk angka 1 (kurang) sampai 5 (sangat baik). Namamu tidak ikut tersimpan di jawaban ini.</p>
      </div>
      {PERNYATAAN.map(([k, teks]) => (
        <fieldset key={k} style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <legend style={{ fontWeight: 800, fontSize: 17, marginBottom: 8 }}>{teks}</legend>
          <div role="radiogroup" aria-label={teks} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => {
              const aktif = nilai[k] === n
              return (
                <button key={n} type="button" role="radio" aria-checked={aktif} aria-label={`${n}, ${LABEL[n - 1]}`} onClick={() => setNilai((v) => ({ ...v, [k]: n }))}
                  style={{ minHeight: 48, borderRadius: 12, font: 'inherit', fontSize: 18, fontWeight: 800, cursor: 'pointer',
                    border: `2px solid ${aktif ? 'var(--toska)' : 'var(--line)'}`, background: aktif ? 'var(--toska)' : 'var(--surface)', color: aktif ? 'var(--on-accent, #0E1A30)' : 'var(--ink)' }}>{n}</button>
              )
            })}
          </div>
        </fieldset>
      ))}
      <label className="field">SARAN (BOLEH DIKOSONGKAN)
        <textarea className="input" rows={3} maxLength={300} value={saran} onChange={(e) => setSaran(e.target.value)} />
      </label>
      {err && <p className="error" role="alert">{err}</p>}
      <button type="button" className="btn tekan" disabled={!lengkap || sibuk} onClick={kirim}>{sibuk ? 'Mengirim…' : 'Kirim penilaian'}</button>
    </div>
  )
}
