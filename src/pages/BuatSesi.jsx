import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase, GAMES, NAMA_SESI, SASARAN, TOPIK, BANK_V2, GAME_PILIHAN, estimasiSesi, pesanError } from '../supabase.js'
import { pindah } from '../App.jsx'

const acakUrut = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
const baca = (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const simpan = (k, v) => { try { localStorage.setItem(k, v) } catch {} }

function Chip({ aktif, onClick, children, peran = 'radio' }) {
  return (
    <button type="button" role={peran} aria-checked={aktif} onClick={onClick}
      style={{ minHeight: 44, padding: '0 18px', borderRadius: 999, border: `2px solid ${aktif ? 'var(--toska)' : 'var(--line)'}`,
        background: aktif ? 'var(--toska)' : 'var(--surface)', color: aktif ? 'var(--on-accent, #0E1A30)' : 'var(--ink)', font: 'inherit', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>
      {children}
    </button>
  )
}

function Langkah({ no, judul, children, refJudul }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 ref={refJudul} tabIndex={-1} style={{ fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 12, outline: 'none' }}>
        <span aria-hidden style={{ width: 32, height: 32, borderRadius: 16, background: 'var(--toska)', color: '#0E1A30', display: 'grid', placeItems: 'center', fontSize: 16 }}>{no}</span>
        {judul}
      </h2>
      {children}
    </section>
  )
}

export default function BuatSesi({ user }) {
  const [bank, setBank] = useState(null)
  const [soal, setSoal] = useState([])
  const [paket, setPaket] = useState([])
  const [durasi, setDurasi] = useState(() => baca('ai_durasi', '20'))
  const [durasiLain, setDurasiLain] = useState(() => Number(baca('ai_durasi_lain', '25')) || 25)
  const [sasaran, setSasaran] = useState(() => baca('ai_sasaran', ''))
  const [mode, setMode] = useState(() => baca('ai_mode_buat', 'paket'))
  const [pilihPaket, setPilihPaket] = useState('')
  const [topik, setTopik] = useState([])
  const [game, setGame] = useState('')
  const [skenario, setSkenario] = useState('')
  const [n, setN] = useState(10)
  const [acak, setAcak] = useState(true)
  const [err, setErr] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [langkah, setLangkah] = useState(1)
  const [ids, setIds] = useState([])
  const [tinjau, setTinjau] = useState({})
  const [setuju, setSetuju] = useState(false)
  const [bukaGanti, setBukaGanti] = useState('')
  const [calon, setCalon] = useState([])
  const [bukaLapor, setBukaLapor] = useState('')
  const [catatan, setCatatan] = useState('')
  const [terlapor, setTerlapor] = useState({})
  const [modeJalan, setModeJalan] = useState('kuis')
  const [survei, setSurvei] = useState(true)
  const [tempat, setTempat] = useState('')
  const [jam, setJam] = useState('')
  const [panitia, setPanitia] = useState('')
  const [sarana, setSarana] = useState(['Proyektor', 'HP peserta', 'Internet'])
  const refJudul = useRef(null)
  const awal = useRef(true)

  useEffect(() => {
    if (awal.current) { awal.current = false; return }
    window.scrollTo({ top: 0 })
    refJudul.current?.focus()
  }, [langkah])

  useEffect(() => {
    ;(async () => {
      let { data: b } = await supabase.from('question_banks').select('id, judul').eq('judul', BANK_V2).maybeSingle()
      if (!b) ({ data: b } = await supabase.from('question_banks').select('id, judul').order('created_at').limit(1).maybeSingle())
      setBank(b)
      if (b) {
        const { data: qs, error } = await supabase.from('questions')
          .select('id, game, topik, sasaran, payload, urutan, durasi_detik').eq('bank_id', b.id).eq('status', 'terverifikasi').order('urutan')
        if (error) setErr(pesanError(error))
        setSoal(qs || [])
      }
      const { data: pk } = await supabase.from('paket_sesi').select('*').order('urutan')
      setPaket(pk || [])
    })()
  }, [user.id])

  const untukSasaran = useMemo(() => soal.filter((q) => !sasaran || (q.sasaran || []).includes(sasaran)), [soal, sasaran])
  const cerita = useMemo(() => untukSasaran.filter((q) => q.game === 'dilema' && q.payload?.node === 'N1')
    .map((q) => ({ id: q.payload.skenario_id, judul: q.payload.judul, topik: q.topik })), [untukSasaran])
  const sesuaiTopik = (q) => !topik.length || topik.includes(q.topik)
  const hitungTopik = useMemo(() => {
    const c = {}
    untukSasaran.forEach((q) => { if (q.game !== 'dilema' || q.payload?.node === 'N1') c[q.topik] = (c[q.topik] || 0) + 1 })
    return c
  }, [untukSasaran])
  const hitungGame = useMemo(() => {
    const c = {}
    untukSasaran.filter(sesuaiTopik).forEach((q) => { if (q.game !== 'dilema') c[q.game] = (c[q.game] || 0) + 1 })
    c.dilema = cerita.filter(sesuaiTopik).length
    return c
  }, [untukSasaran, cerita, topik])
  const detikSoal = durasi === 'lain' ? Math.min(30, Math.max(5, Math.round(durasiLain) || 20)) : Number(durasi)
  const gantiDurasi = (d) => { setDurasi(d); simpan('ai_durasi', d) }
  const gantiLain = (v) => { const n = Math.min(30, Math.max(0, Math.round(Number(v) || 0))); setDurasiLain(n); simpan('ai_durasi_lain', String(n)) }
  const paketSasaran = paket.filter((p) => p.sasaran === sasaran)
  const gameTersedia = Object.keys(GAMES).filter((k) => hitungGame[k] > 0)

  useEffect(() => { if (game && !gameTersedia.includes(game)) setGame('') }, [gameTersedia.join(), game])
  useEffect(() => { setPilihPaket('') }, [sasaran])

  function gantiSasaran(id) { setSasaran(id); simpan('ai_sasaran', id); setTopik([]); setGame('') }
  function gantiMode(m) { setMode(m); simpan('ai_mode_buat', m) }
  const toggleTopik = (t) => setTopik((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))

  function susunPaket(p, acakPilih = true) {
    const dipakai = new Set()
    const ids = []
    for (const l of p.langkah) {
      const saring = untukSasaran.filter((q) => q.game === l.game && q.game !== 'dilema' && !dipakai.has(q.id)
        && (!l.topik?.length || l.topik.includes(q.topik)))
      const kolam = acakPilih ? acakUrut(saring) : saring
      kolam.slice(0, l.jumlah).forEach((q) => { dipakai.add(q.id); ids.push(q.id) })
    }
    return ids
  }

  const petaSoal = useMemo(() => new Map(soal.map((q) => [q.id, q])), [soal])
  const hitungEstimasi = (ids) => estimasiSesi(ids.map((id) => petaSoal.get(id)).filter(Boolean), detikSoal)
  const idsAtur = useMemo(() => {
    if (!game) return []
    if (game === 'dilema') return skenario ? soal.filter((q) => q.game === 'dilema' && q.payload?.skenario_id === skenario).map((q) => q.id) : []
    return untukSasaran.filter((q) => q.game === game && sesuaiTopik(q)).slice(0, n).map((q) => q.id)
  }, [game, skenario, n, topik, untukSasaran, soal])
  const paketTerpilih = paketSasaran.find((x) => x.id === pilihPaket)
  const estimasiPilihan = mode === 'paket' ? (paketTerpilih ? hitungEstimasi(susunPaket(paketTerpilih, false)) : null) : (idsAtur.length ? hitungEstimasi(idsAtur) : null)

  // Menyusun daftar soal dari pilihan langkah 2. Mengembalikan null (dan mengisi err) bila belum lengkap.
  function rancang() {
    setErr('')
    let gameSesi, daftar, judulPaket = ''
    if (mode === 'paket') {
      const p = paketSasaran.find((x) => x.id === pilihPaket)
      if (!p) { setErr('Pilih salah satu paket dulu, atau pilih "Atur sendiri".'); return null }
      daftar = susunPaket(p)
      const games = [...new Set(p.langkah.map((l) => l.game))]
      gameSesi = games.length === 1 ? games[0] : 'campuran'
      judulPaket = p.judul
    } else {
      if (!game) { setErr('Pilih satu permainan dulu.'); return null }
      gameSesi = game
      if (game === 'dilema') {
        if (!skenario) { setErr('Pilih ceritanya dulu.'); return null }
        daftar = soal.filter((q) => q.game === 'dilema' && q.payload?.skenario_id === skenario).map((q) => q.id)
      } else {
        daftar = untukSasaran.filter((q) => q.game === game && sesuaiTopik(q)).map((q) => q.id)
        if (acak) daftar = acakUrut(daftar)
        daftar = daftar.slice(0, n)
      }
    }
    if (!daftar.length) { setErr('Belum ada soal untuk pilihan ini. Coba sasaran atau topik lain.'); return null }
    return { gameSesi, ids: daftar, judulPaket }
  }

  async function muatTinjau(daftar) {
    const perlu = daftar.filter((id) => !tinjau[id])
    if (!perlu.length) return
    const { data, error } = await supabase.rpc('get_review_questions', { p_ids: perlu })
    if (error) { setErr(pesanError(error)); return }
    setTinjau((t) => ({ ...t, ...Object.fromEntries((data || []).map((q) => [q.id, q])) }))
  }

  async function keTinjau() {
    const r = rancang()
    if (!r) return
    setIds(r.ids); setSetuju(false); setBukaGanti(''); setBukaLapor(''); setLangkah(3)
    muatTinjau(r.ids)
  }

  function bukaPengganti(id) {
    if (bukaGanti === id) { setBukaGanti(''); return }
    const asal = petaSoal.get(id)
    const c = untukSasaran.filter((q) => q.game === asal?.game && q.topik === asal?.topik && !ids.includes(q.id)).slice(0, 3).map((q) => q.id)
    setCalon(c); setBukaGanti(id); setBukaLapor('')
    muatTinjau(c)
  }

  function pakaiPengganti(lama, baru) {
    setIds((d) => d.map((x) => (x === lama ? baru : x)))
    setBukaGanti(''); setSetuju(false)
  }

  async function kirimLapor(id) {
    const teks = catatan.trim()
    if (!teks) { setErr('Tulis catatan singkat dulu.'); return }
    setErr('')
    const { error } = await supabase.from('question_flags').insert({ question_id: id, catatan: teks.slice(0, 500) })
    if (error) { setErr(pesanError(error)); return }
    setTerlapor((t) => ({ ...t, [id]: true })); setCatatan(''); setBukaLapor('')
  }

  // Dokumen rencana (6A) tersusun otomatis dari soal yang dipakai.
  function susunRencana() {
    const daftar = ids.map((id) => petaSoal.get(id)).filter(Boolean)
    const namaTopik = [...new Set(daftar.map((q) => TOPIK[q.topik]).filter(Boolean))]
    const namaGame = [...new Set(daftar.map((q) => GAMES[q.game]?.nama).filter(Boolean))]
    const e = hitungEstimasi(ids)
    const materi = namaTopik.length ? namaTopik.join(', ') : 'materi antikorupsi'
    const jadwal = [{ nama: 'Pembukaan dan aturan main', waktu: '5 menit' }]
    if (modeJalan === 'pre_post') jadwal.push({ nama: 'Pre-test', waktu: `± ${Math.max(2, Math.round(e.menit / 4))} menit` })
    jadwal.push({ nama: `Permainan: ${namaGame.join(', ') || '-'}`, waktu: `± ${e.menit} menit` })
    if (modeJalan === 'pre_post') jadwal.push({ nama: 'Post-test', waktu: `± ${Math.max(2, Math.round(e.menit / 4))} menit` })
    if (survei) jadwal.push({ nama: 'Survei penilaian peserta', waktu: '2 menit' })
    jadwal.push({ nama: 'Penutup dan refleksi', waktu: '5 menit' })
    return {
      sasaran: namaSasaran, topik: namaTopik, tempat: tempat.trim(), jam: jam.trim(), panitia: panitia.trim(), sarana,
      tujuan: `Peserta (${namaSasaran}) memahami ${materi.toLowerCase()} dan mampu menentukan sikap yang tepat dalam situasi nyata.`,
      materi, metode: namaGame.length ? `Permainan edukatif: ${namaGame.join(', ')}` : 'Permainan edukatif',
      alat: [modeJalan === 'pre_post' ? 'pre-test dan post-test (soal sama)' : 'skor permainan', survei && 'survei reaksi peserta'].filter(Boolean).join(', '),
      jadwal, soal: e.soal, menit: e.menit,
    }
  }

  async function buat(simpanDulu = false) {
    const r = rancang()
    if (!r) return
    const { gameSesi, judulPaket } = r
    if (!ids.length) { setErr('Belum ada soal untuk pilihan ini. Coba sasaran atau topik lain.'); return }
    setSibuk(true)
    try {
      const { data, error } = await supabase.rpc('create_session', { p_bank: bank.id, p_game: gameSesi })
      if (error) throw error
      const judulSesi = judulPaket || (gameSesi === 'dilema' ? cerita.find((c) => c.id === skenario)?.judul : '') || NAMA_SESI[gameSesi]
      const { error: e2 } = await supabase.from('sessions').update({
        durasi_detik: detikSoal, judul: judulSesi, soal_ids: ids, mode_jalan: modeJalan, survei_aktif: survei, rencana: simpanDulu ? { ...susunRencana(), disimpan: true } : susunRencana(),
      }).eq('id', data.id)
      if (e2) throw e2
      if (modeJalan === 'pre_post') {
        const { error: e3 } = await supabase.rpc('host_set_tahap', { p_session: data.id, p_tahap: 'pre' })
        if (e3) throw e3
      }
      simpan(`ai_sesi_${data.id}`, JSON.stringify(ids))
      if (judulPaket) simpan(`ai_paket_${data.id}`, judulPaket)
      pindah(simpanDulu ? '/host?tersimpan=1' : `/host/${data.id}`)
    } catch (e) { setErr(pesanError(e)) } finally { setSibuk(false) }
  }

  const labelEstimasi = (e) => `${e.soal} soal · ± ${e.menit} menit`
  const ringkasLangkah = (p) => p.langkah.map((l) => `${GAMES[l.game]?.nama} ${l.jumlah}`).join(' · ')

  const siap3 = mode === 'paket' ? !!paketTerpilih : !!game && (game !== 'dilema' || !!skenario)
  const namaSasaran = SASARAN.find((x) => x.id === sasaran)?.nama
  const judulPilihan = mode === 'paket' ? paketTerpilih?.judul : game === 'dilema' ? cerita.find((c) => c.id === skenario)?.judul : GAMES[game]?.nama
  const maju = langkah < 4
  const lanjutMati = langkah === 1 ? !sasaran : langkah === 2 ? !siap3 : !setuju
  const estim = ids.length ? hitungEstimasi(ids) : estimasiPilihan
  const rencana = langkah === 4 ? susunRencana() : null
  const urutTinjau = ids.map((id) => tinjau[id]).filter((q) => q && q.game !== 'dilema')
  const jumlahDilema = ids.filter((id) => petaSoal.get(id)?.game === 'dilema').length

  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1040, width: '100%', margin: '0 auto' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800 }}>Buat sesi baru</h1>
        <p className="muted" style={{ fontWeight: 700 }}>{bank ? `${bank.judul} · ${soal.length} soal terverifikasi` : 'Memuat bank soal…'}</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="langkah-bar" aria-hidden>{[1, 2, 3, 4].map((n) => <span key={n} className={n <= langkah ? 'aktif' : ''} />)}</div>
        <p className="label" aria-live="polite">Langkah {langkah} dari 4</p>
      </div>

      {langkah === 1 && (
        <Langkah no="1" judul="Siapa pesertanya?" refJudul={refJudul}>
          <div role="radiogroup" aria-label="Sasaran peserta" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {SASARAN.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={sasaran === x.id} onClick={() => gantiSasaran(x.id)} className="kartu-pilih">
                <span style={{ fontSize: 20, fontWeight: 800 }}>{x.nama}</span>
                <span className="muted" style={{ fontSize: 15, fontWeight: 600 }}>{x.ket}</span>
              </button>
            ))}
          </div>
          {sasaran && <p className="muted" style={{ fontSize: 15 }}>{untukSasaran.filter((q) => q.game !== 'dilema').length} soal dan {cerita.length} cerita dilema tersedia untuk {namaSasaran}.</p>}
        </Langkah>
      )}

      {langkah === 2 && (
        <Langkah no="2" judul="Pakai paket siap pakai atau atur sendiri?" refJudul={refJudul}>
          <div role="radiogroup" aria-label="Cara menyusun sesi" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Chip aktif={mode === 'paket'} onClick={() => gantiMode('paket')}>Paket siap pakai</Chip>
            <Chip aktif={mode === 'atur'} onClick={() => gantiMode('atur')}>Atur sendiri</Chip>
          </div>

          {mode === 'paket' && (paketSasaran.length ? (
            <div role="radiogroup" aria-label="Paket sesi" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
              {paketSasaran.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={pilihPaket === p.id} onClick={() => setPilihPaket(p.id)} className="kartu-besar"
                  style={{ textAlign: 'left', cursor: 'pointer', color: 'var(--ink)', border: `3px solid ${pilihPaket === p.id ? 'var(--toska)' : 'var(--line)'}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span className="label">{labelEstimasi(hitungEstimasi(susunPaket(p, false)))}</span>
                  <span style={{ fontSize: 20, fontWeight: 800 }}>{p.judul}</span>
                  {p.deskripsi && <span className="muted" style={{ fontWeight: 600, fontSize: 15 }}>{p.deskripsi}</span>}
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{ringkasLangkah(p)}</span>
                </button>
              ))}
            </div>
          ) : <p className="muted">Belum ada paket untuk sasaran ini. Pilih "Atur sendiri".</p>)}

          {mode === 'atur' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p className="label">Topik materi (boleh lebih dari satu, kosongkan untuk semua)</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {Object.entries(TOPIK).filter(([k]) => hitungTopik[k]).map(([k, nama]) => (
                    <Chip key={k} peran="checkbox" aktif={topik.includes(k)} onClick={() => toggleTopik(k)}>{nama} ({hitungTopik[k]})</Chip>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p className="label">Permainan</p>
                {gameTersedia.length ? (
                  <div role="radiogroup" aria-label="Permainan" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                    {gameTersedia.map((k) => (
                      <button key={k} type="button" role="radio" aria-checked={game === k} onClick={() => setGame(k)} className="kartu-besar"
                        style={{ textAlign: 'left', cursor: 'pointer', color: 'var(--ink)', border: `3px solid ${game === k ? 'var(--toska)' : 'var(--line)'}`, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span style={{ fontSize: 20, fontWeight: 800 }}>{GAMES[k].nama}</span>
                        <span className="muted" style={{ fontWeight: 600, fontSize: 15 }}>{GAMES[k].ket}</span>
                        <span className="label" style={{ marginTop: 6 }}>{k === 'dilema' ? `${hitungGame[k]} cerita` : `${hitungGame[k]} soal`}</span>
                      </button>
                    ))}
                  </div>
                ) : <p className="muted">Belum ada soal untuk topik ini. Coba topik lain.</p>}
              </div>
              {game && (
                <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' }}>
                  {game === 'dilema' ? (
                    <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>CERITA
                      <select className="input" style={{ width: 340, maxWidth: '100%', height: 48, fontSize: 18 }} value={skenario} onChange={(e) => setSkenario(e.target.value)}>
                        <option value="">Pilih cerita</option>
                        {cerita.filter(sesuaiTopik).map((c) => <option key={c.id} value={c.id}>{c.judul}</option>)}
                      </select>
                    </label>
                  ) : (
                    <>
                      <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>JUMLAH SOAL
                        <select className="input" style={{ width: 120, height: 48, fontSize: 18 }} value={n} onChange={(e) => setN(Number(e.target.value))}>
                          {[3, 5, 10, 15, 20, 99].map((v) => <option key={v} value={v}>{v === 99 ? 'Semua' : v}</option>)}
                        </select>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, minHeight: 44 }}>
                        <input type="checkbox" checked={acak} onChange={(e) => setAcak(e.target.checked)} style={{ width: 22, height: 22 }} /> Acak urutan soal
                      </label>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </Langkah>
      )}

      {langkah === 3 && (
        <Langkah no="3" judul="Tinjau soal sebelum sesi dibuka" refJudul={refJudul}>
          <p className="muted" style={{ lineHeight: 1.5 }}>Hanya Anda yang melihat ini, lengkap dengan kunci jawaban. Ganti soal yang tidak cocok, atau laporkan kunci yang menurut Anda salah.</p>
          <p style={{ fontWeight: 800 }}>{urutTinjau.length} soal{jumlahDilema ? ` · ${jumlahDilema} babak cerita dilema (tidak ditinjau satu per satu)` : ''}</p>
          {urutTinjau.map((q, i) => {
            const kunci = typeof q.kunci === 'string' ? q.kunci : null
            const opsi = q.payload?.opsi && !Array.isArray(q.payload.opsi) ? Object.entries(q.payload.opsi) : (q.payload?.pilihan || q.payload?.opsi || []).map((t) => [t, t])
            return (
              <article key={q.id} className="kartu-besar" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span className="label">Soal {i + 1} · {GAMES[q.game]?.nama}</span>
                  <span className="label">{TOPIK[q.topik] || q.topik}</span>
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.35 }}>{q.prompt}</h3>
                {q.game === 'kuis_live' || q.game === 'terima_tolak' || q.game === 'tebak_delik' ? (
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {opsi.map(([k, t]) => {
                      const benar = kunci != null && String(k).toUpperCase() === kunci.toUpperCase()
                      return (
                        <li key={k} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 12, border: `2px solid ${benar ? 'var(--toska)' : 'var(--line)'}`, fontWeight: benar ? 800 : 600 }}>
                          <span style={{ minWidth: 24, fontWeight: 800 }}>{k.length <= 2 ? k : ''}</span><span style={{ flex: 1 }}>{t}</span>{benar && <span>Kunci</span>}
                        </li>
                      )
                    })}
                  </ul>
                ) : <p className="muted">Kunci: {JSON.stringify(q.kunci)}</p>}
                <p style={{ fontSize: 15, lineHeight: 1.5 }}>{q.pembahasan}</p>
                {q.dasar_hukum && <p className="muted" style={{ fontSize: 14 }}>Dasar: {q.dasar_hukum}</p>}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn sekunder kecil" aria-expanded={bukaGanti === q.id} onClick={() => bukaPengganti(q.id)}>Ganti soal</button>
                  <button type="button" className="btn sekunder kecil" aria-expanded={bukaLapor === q.id} onClick={() => { setBukaLapor(bukaLapor === q.id ? '' : q.id); setBukaGanti('') }}>Lapor kunci salah</button>
                  {terlapor[q.id] && <span className="muted" style={{ alignSelf: 'center' }}>Terkirim. Soal ditandai untuk diperiksa.</span>}
                </div>
                {bukaGanti === q.id && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <p className="label">Pilih pengganti (topik dan permainan sama)</p>
                    {calon.length === 0 && <p className="muted">Tidak ada soal pengganti yang cocok.</p>}
                    {calon.map((cid) => tinjau[cid] && (
                      <div key={cid} style={{ display: 'flex', gap: 12, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                        <span style={{ flex: '1 1 320px', fontWeight: 600 }}>{tinjau[cid].prompt}</span>
                        <button type="button" className="btn tekan kecil" onClick={() => pakaiPengganti(q.id, cid)}>Pakai soal ini</button>
                      </div>
                    ))}
                  </div>
                )}
                {bukaLapor === q.id && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <label className="field">CATATAN ANDA
                      <textarea className="input" rows={2} maxLength={500} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: Menurut aturan terbaru jawabannya B. Mohon dicek." />
                    </label>
                    <button type="button" className="btn tekan kecil" style={{ alignSelf: 'flex-start' }} onClick={() => kirimLapor(q.id)}>Kirim laporan</button>
                  </div>
                )}
              </article>
            )
          })}
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontWeight: 700, minHeight: 44 }}>
            <input type="checkbox" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} style={{ width: 22, height: 22, marginTop: 2 }} />
            Saya sudah meninjau soal dan kunci jawabannya, dan setuju memakainya.
          </label>
          {err && <p className="error" role="alert">{err}</p>}
        </Langkah>
      )}

      {langkah === 4 && (
        <Langkah no="4" judul="Rencana sesi, lalu buka lobi" refJudul={refJudul}>
          <div className="kartu-besar" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="label">1. Cara sesi berjalan</p>
            <div role="radiogroup" aria-label="Cara sesi berjalan" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Chip aktif={modeJalan === 'kuis'} onClick={() => setModeJalan('kuis')}>Kuis biasa</Chip>
              <Chip aktif={modeJalan === 'pre_post'} onClick={() => setModeJalan('pre_post')}>Pre-test lalu post-test</Chip>
            </div>
            <p className="muted" style={{ fontSize: 15 }}>{modeJalan === 'pre_post' ? 'Soal yang sama dijawab di awal dan akhir. Tanpa skor kecepatan, tanpa kunci di layar. Peserta melihat kenaikan pengetahuannya sendiri.' : 'Skor dan papan peringkat seperti biasa.'}</p>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, minHeight: 44 }}>
              <input type="checkbox" checked={survei} onChange={(e) => setSurvei(e.target.checked)} style={{ width: 22, height: 22 }} />
              Survei penilaian peserta (1 menit di HP, anonim, bahan evaluasi level 1)
            </label>
          </div>
          <div className="kartu-besar" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="label">2. Pengorganisasian (opsional)</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <label className="field">Tempat<input className="input" maxLength={200} value={tempat} onChange={(e) => setTempat(e.target.value)} placeholder="Aula, ruang kelas…" /></label>
              <label className="field">Hari dan jam mulai<input className="input" maxLength={80} value={jam} onChange={(e) => setJam(e.target.value)} placeholder="Sabtu 09.00" /></label>
            </div>
            <label className="field">Panitia dan pembagian tugas<input className="input" maxLength={200} value={panitia} onChange={(e) => setPanitia(e.target.value)} placeholder="Fasilitator, operator layar, dokumentasi" /></label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {['Proyektor', 'HP peserta', 'Internet', 'Pengeras suara', 'Lembar refleksi'].map((a) => (
                <Chip key={a} peran="checkbox" aktif={sarana.includes(a)} onClick={() => setSarana((x) => (x.includes(a) ? x.filter((y) => y !== a) : x.concat(a)))}>{a}</Chip>
              ))}
            </div>
          </div>
          {rencana && (
            <div className="kartu-besar" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p className="label">Tersusun otomatis · {rencana.soal} soal · ± {rencana.menit} menit</p>
              <p><b>Tujuan.</b> {rencana.tujuan}</p>
              <p><b>Materi.</b> {rencana.materi}</p>
              <p><b>Metode.</b> {rencana.metode}</p>
              <p><b>Alat evaluasi.</b> {rencana.alat}</p>
              <div><b>Susunan acara</b>
                <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>{rencana.jadwal.map((j) => <li key={j.nama}>{j.nama} · {j.waktu}</li>)}</ul>
              </div>
              <p className="muted" style={{ fontSize: 14 }}>Kalimat tujuan adalah draf. Sunting di Word setelah diunduh.</p>
            </div>
          )}
          <div className="kartu-besar" style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
            <span className="label">Ringkasan sesi</span>
            <p style={{ fontSize: 22, fontWeight: 800 }}>{judulPilihan}</p>
            {estim && <p style={{ fontSize: 20, fontWeight: 800 }}>{estim.soal} {game === 'dilema' && mode === 'atur' ? 'babak' : 'soal'} · ± {estim.menit} menit</p>}
            <p className="muted" style={{ fontSize: 15 }}>Peserta: {namaSasaran} · Waktu tiap soal: {detikSoal} detik</p>
          </div>
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 800, minHeight: 44, display: 'flex', alignItems: 'center' }}>Ubah waktu tiap soal ▾</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
              <div role="radiogroup" aria-label="Waktu tiap soal" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                {['15', '20', '30'].map((d) => <Chip key={d} aktif={durasi === d} onClick={() => gantiDurasi(d)}>{d} detik</Chip>)}
                <Chip aktif={durasi === 'lain'} onClick={() => gantiDurasi('lain')}>Atur sendiri</Chip>
                {durasi === 'lain' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <span className="sr-only">Waktu tiap soal dalam detik</span>
                    <input className="input" type="number" inputMode="numeric" min={5} max={30} value={durasiLain || ''} onChange={(e) => gantiLain(e.target.value)}
                      onBlur={() => gantiLain(Math.max(5, durasiLain))} style={{ width: 96, height: 48, fontSize: 18 }} /> detik (5–30)
                  </label>
                )}
              </div>
              <p className="muted" style={{ fontSize: 15 }}>Berlaku untuk soal pilihan ganda ({GAME_PILIHAN.map((g) => GAMES[g].nama).join(', ')}). Detektif SPJ, Susun Alur, dan Dilema memakai waktu bawaan karena perlu membaca lebih lama.</p>
            </div>
          </details>
          {err && <p className="error" role="alert">{err}</p>}
        </Langkah>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn sekunder" onClick={() => (langkah === 1 ? pindah('/host') : setLangkah(langkah - 1))}>
          {langkah === 1 ? '← Kembali ke dasbor' : '← Kembali'}
        </button>
        {maju
          ? <button type="button" className="btn tekan" disabled={lanjutMati} onClick={() => (langkah === 2 ? keTinjau() : setLangkah(langkah + 1))}>Lanjut</button>
          : (<>
              <button type="button" className="btn tekan" disabled={!bank || sibuk} onClick={() => buat(false)}>{sibuk ? 'Membuat…' : 'Buka lobi sekarang'}</button>
              <button type="button" className="btn sekunder" disabled={!bank || sibuk} onClick={() => buat(true)}>Simpan sesi, buka nanti</button>
            </>)}
        {maju && lanjutMati && langkah === 3 && <span className="muted" style={{ fontSize: 15 }}>Centang persetujuan dulu.</span>}
        {maju && lanjutMati && langkah === 2 && <span className="muted" style={{ fontSize: 15 }}>{mode === 'paket' ? 'Pilih satu paket dulu.' : 'Pilih permainan dulu.'}</span>}
      </div>
    </main>
  )
}
