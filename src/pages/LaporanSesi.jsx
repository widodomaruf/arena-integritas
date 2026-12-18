import { useEffect, useRef, useState } from 'react'
import { useMasuk } from '../lib/animasi.jsx'
import { supabase, GAMES, NAMA_SESI, durasiEfektif, pesanError } from '../supabase.js'
import { pindah } from '../App.jsx'
import { ambilProfil } from './Profil.jsx'
import { SDG, hitungSDG } from '../lib/sdg.jsx'
import { unduhCsv } from '../lib/csv.js'

const angka = (n) => (n ?? 0).toLocaleString('id-ID')
const tgl = (t) => new Date(t).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// Supabase membatasi 1000 baris per permintaan, jadi jawaban diambil per halaman.
async function ambilSemuaJawaban(sid) {
  const semua = []
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await supabase.from('answers').select('question_id, benar').eq('session_id', sid).range(dari, dari + 999)
    if (error) throw error
    semua.push(...data)
    if (data.length < 1000) break
  }
  return semua
}

/** Batang akurasi; angka tetap tertulis supaya terbaca di cetakan hitam putih. */
function BatangAkurasi({ persen, warna }) {
  if (persen === null || persen === undefined) return <span>–</span>
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span className="bar-sdg" role="img" aria-label={`${persen}% benar`}><i style={{ width: `${persen}%`, background: warna }} /></span>
      <b style={{ minWidth: 42, textAlign: 'right' }}>{persen}%</b>
    </div>
  )
}

export default function LaporanSesi({ sid }) {
  const [lap, setLap] = useState(null)
  const [err, setErr] = useState('')

  const akar = useRef(null)
  useMasuk(akar, [!!lap])
  useEffect(() => {
    ;(async () => {
      try {
        const { data: u } = await supabase.auth.getUser()
        if (!u.user || u.user.is_anonymous) return pindah('/host')
        const { data: s, error } = await supabase.from('sessions').select('*').eq('id', sid).maybeSingle()
        if (error || !s || s.host_id !== u.user.id) { setErr('Sesi tidak ditemukan atau bukan milik akun ini.'); return }
        const [{ data: pemain }, jawaban, profil] = await Promise.all([
          supabase.from('players').select('id, nama, skor').eq('session_id', sid).order('skor', { ascending: false }),
          ambilSemuaJawaban(sid),
          ambilProfil(u.user.id).catch(() => null),
        ])
        const dijawab = [...new Set(jawaban.map((a) => a.question_id))]
        const urut = (s.soal_ids || dijawab).filter((id) => dijawab.includes(id))
        const { data: qs } = urut.length ? await supabase.from('questions').select('id, game, prompt, payload, durasi_detik, sdg').in('id', urut) : { data: [] }
        const peta = new Map((qs || []).map((q) => [q.id, q]))
        const soal = urut.map((id) => peta.get(id)).filter(Boolean).map((q) => {
          const j = jawaban.filter((a) => a.question_id === q.id)
          const benar = j.filter((a) => a.benar === true).length
          return { q, jumlah: j.length, benar, persen: q.game === 'dilema' ? null : j.length ? Math.round((benar / j.length) * 100) : 0 }
        })
        setLap({ s, pemain: pemain || [], soal, profil })
      } catch (e) { setErr(pesanError(e)) }
    })()
  }, [sid])

  if (err) return <div className="host"><p className="error">{err}</p><button className="btn kecil" onClick={() => pindah('/host')}>Kembali</button></div>
  if (!lap) return <div className="host"><p className="muted">Memuat laporan…</p></div>

  const { s, pemain, soal, profil } = lap

  /** Satu baris per jawaban peserta: nama, soal, benar/salah, jawaban, dan waktu. */
  async function unduhHasilKuis() {
    try {
      const semua = []
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await supabase.from('answers').select('player_id, question_id, tahap, benar, jawaban, waktu_ms, poin, created_at').eq('session_id', sid).order('created_at').range(dari, dari + 999)
        if (error) throw error
        semua.push(...data)
        if (data.length < 1000) break
      }
      const namaPemain = new Map(pemain.map((p) => [p.id, p]))
      const { data: qs } = await supabase.from('questions').select('id, kode, topik, prompt').in('id', [...new Set(semua.map((a) => a.question_id))])
      const peta = new Map((qs || []).map((q) => [q.id, q]))
      const baris = semua.map((a) => {
        const p = namaPemain.get(a.player_id) || {}
        const q = peta.get(a.question_id) || {}
        return { nama: p.nama, skor_total: p.skor, tahap: a.tahap, kode_soal: q.kode, topik: q.topik, soal: q.prompt, benar: a.benar ? 'Ya' : 'Tidak', jawaban: a.jawaban, waktu_ms: a.waktu_ms, poin: a.poin, waktu: a.created_at }
      })
      unduhCsv(`hasil-kuis-${sid.slice(0, 8)}`, ['nama', 'skor_total', 'tahap', 'kode_soal', 'topik', 'soal', 'benar', 'jawaban', 'waktu_ms', 'poin', 'waktu'], baris)
    } catch (e) { setErr(pesanError(e)) }
  }
  const nilai = soal.filter((x) => x.persen !== null)
  const rata = nilai.length ? Math.round(nilai.reduce((a, x) => a + x.persen, 0) / nilai.length) : null
  const lama = s.ended_at ? Math.max(1, Math.round((new Date(s.ended_at) - new Date(s.created_at)) / 60000)) : null
  const judul = s.judul || NAMA_SESI[s.game] || s.game

  return (
    <div className="host halaman-laporan" ref={akar}>
      <div data-masuk className="no-print" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn sekunder kecil" onClick={() => pindah('/host')}>← Ruang fasilitator</button>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn sekunder" onClick={unduhHasilKuis}>Unduh hasil kuis (CSV)</button>
          <button className="btn tekan" onClick={() => window.print()}>Cetak PDF</button>
        </span>
      </div>
      <p className="muted no-print" style={{ fontSize: 15, marginTop: -8 }}>Di kotak cetak, pilih "Simpan sebagai PDF" sebagai printer.</p>

      <article className="laporan">
        <header data-masuk className="laporan-kop">
          <span className="laporan-label">Laporan kegiatan penyuluhan</span>
          <p>Arnitas (Arena Integritas)</p>
          <h1>{judul}</h1>
          <p>Nama kegiatan: {judul}</p>
          <p>{tgl(s.ended_at || s.created_at)} · PIN {s.pin}</p>
          <p>Fasilitator: {profil?.nama || '[belum diisi]'}</p>
          <p>Skema PAKSI: {profil?.skema_paksi ? `Penyuluh Antikorupsi ${profil.skema_paksi}` : '[belum diisi]'}</p>
          <p>Nomor Registrasi PAKSI: {profil?.no_reg_paksi || '[belum diisi]'}</p>
          {profil?.instansi && <p>Instansi: {profil.instansi}</p>}
        </header>

        <section data-masuk aria-label="Rencana kegiatan">
          <h2>Rencana kegiatan</h2>
          <table>
            <tbody>
              {[['Tujuan', s.rencana?.tujuan], ['Sasaran', s.rencana?.sasaran], ['Materi', s.rencana?.materi], ['Metode', s.rencana?.metode], ['Alat ukur', s.rencana?.alat],
                ['Tempat dan waktu', [s.rencana?.tempat, s.rencana?.jam].filter(Boolean).join(' · ')]].map(([n, v]) => (
                <tr key={n}><th scope="row" style={{ width: 160 }}>{n}</th><td>{v || '[belum diisi]'}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section data-masuk className="laporan-ringkas" aria-label="Ringkasan">
          <div><b>{pemain.length}</b><span>peserta</span></div>
          <div><b>{soal.length}</b><span>{s.game === 'dilema' ? 'babak' : 'soal'}</span></div>
          <div><b>{rata === null ? '–' : `${rata}%`}</b><span>rata-rata benar</span></div>
          <div><b>{lama ? `${lama} mnt` : '–'}</b><span>lama sesi</span></div>
        </section>

        <section aria-label="Kontribusi ESG dan SDG">
          <h2>Kontribusi ESG dan SDG</h2>
          <table>
            <thead><tr><th scope="col">Tujuan</th><th scope="col" style={{ width: 70, textAlign: 'right' }}>Soal</th><th scope="col" style={{ width: 170 }}>Akurasi</th></tr></thead>
            <tbody>
              <tr><td><b>Tata kelola (G) · SDG 16.5</b> Mengurangi korupsi dan suap dalam segala bentuknya.</td><td style={{ textAlign: 'right' }}>{soal.length}</td><td><BatangAkurasi persen={rata} warna="#00689D" /></td></tr>
              {hitungSDG(soal.map((x) => ({ sdg: x.q.sdg, persen: x.persen }))).map(({ n, jumlah, akurasi }) => (
                <tr key={n}><td><b style={{ borderLeft: `6px solid ${SDG[n].warna}`, paddingLeft: 8 }}>SDG {n} · {SDG[n].nama}</b> Dampak sosial korupsi.</td><td style={{ textAlign: 'right' }}>{jumlah}</td><td><BatangAkurasi persen={akurasi} warna={SDG[n].warna} /></td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2>Papan skor</h2>
          {pemain.length ? (
            <table>
              <thead><tr><th scope="col" style={{ width: 48 }}>#</th><th scope="col">Nama</th><th scope="col" style={{ width: 110, textAlign: 'right' }}>Skor</th></tr></thead>
              <tbody>{pemain.map((p, i) => <tr key={p.id}><td>{i + 1}</td><td>{p.nama}</td><td style={{ textAlign: 'right' }}>{angka(p.skor)}</td></tr>)}</tbody>
            </table>
          ) : <p>Tidak ada peserta.</p>}
        </section>

        <section>
          <h2>Hasil per soal</h2>
          {soal.length ? (
            <table>
              <thead><tr><th scope="col" style={{ width: 40 }}>No</th><th scope="col">Soal</th><th scope="col" className="kol-jenis" style={{ width: 104 }}>Jenis</th><th scope="col" style={{ width: 96, textAlign: 'right' }}>Benar</th></tr></thead>
              <tbody>{soal.map(({ q, jumlah, benar, persen }, i) => (
                <tr key={q.id}>
                  <td>{i + 1}</td>
                  <td>{q.prompt}<span className="laporan-kecil"><span className="hanya-hp"> · {GAMES[q.game]?.nama || q.game}</span> · {durasiEfektif(q, s)} dtk</span></td>
                  <td className="kol-jenis">{GAMES[q.game]?.nama || q.game}</td>
                  <td style={{ textAlign: 'right' }}>{persen === null ? 'Tanpa benar/salah' : `${persen}% (${benar}/${jumlah})`}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : <p>Belum ada soal yang dijawab.</p>}
        </section>

        <section className="ttd" aria-label="Tanda tangan fasilitator">
          <p>............................., {tgl(s.ended_at || s.created_at).replace(/^\S+, /, '')}</p>
          <p>Fasilitator,</p>
          <div className="ttd-ruang" aria-hidden />
          <p><b><u>{profil?.nama || '(nama fasilitator)'}</u></b></p>
          <p>{profil?.skema_paksi ? `Penyuluh Antikorupsi ${profil.skema_paksi}` : 'Penyuluh Antikorupsi'}</p>
          <p>No. Registrasi PAKSI: {profil?.no_reg_paksi || '..................'}</p>
        </section>

        <footer className="laporan-kaki">Dibuat dengan Arnitas (Arena Integritas) · arnitas.my.id</footer>
      </article>
    </div>
  )
}
