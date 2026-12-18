import { supabase } from '../supabase.js'

/** Ubah baris objek menjadi teks CSV. Nilai yang memuat koma, kutip, atau baris baru dikutip; Excel membaca BOM sebagai UTF-8. */
export function buatCsv(kolom, baris) {
  const sel = (v) => {
    if (v === null || v === undefined) return ''
    const t = typeof v === 'object' ? JSON.stringify(v) : String(v)
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const isi = baris.map((r) => kolom.map((k) => sel(r[k])).join(',')).join('\r\n')
  return '﻿' + kolom.join(',') + '\r\n' + isi
}

export function unduhCsv(nama, kolom, baris) {
  const blob = new Blob([buatCsv(kolom, baris)], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${nama}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

/** Tulis matriks (baris berupa larik) menjadi CSV. Dipakai bila baris pertama bukan header biasa. */
export function buatCsvMatriks(matriks) {
  const sel = (v) => {
    if (v === null || v === undefined) return ''
    const t = String(v)
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return '﻿' + matriks.map((baris) => baris.map(sel).join(',')).join('\r\n')
}

function unduhMatriks(nama, matriks) {
  const blob = new Blob([buatCsvMatriks(matriks)], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${nama}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

/** Hasil kuis: satu baris per peserta, satu kolom per soal. Di atas: topik dan soal. Di bawah: rekap. */
export async function unduhHasilKuis(sid) {
  const semua = []
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await supabase.from('answers').select('player_id, question_id, tahap, benar, created_at').eq('session_id', sid).order('created_at').range(dari, dari + 999)
    if (error) throw error
    semua.push(...data)
    if (data.length < 1000) break
  }
  const { data: pemain, error: errPemain } = await supabase.from('players').select('id, nama, skor').eq('session_id', sid).order('nama')
  if (errPemain) throw errPemain
  const idSoal = [...new Set(semua.map((a) => a.question_id))]
  const { data: qs } = idSoal.length ? await supabase.from('questions').select('id, kode, topik, prompt').in('id', idSoal) : { data: [] }
  const soalById = new Map((qs || []).map((q) => [q.id, q]))

  // Kolom: satu per (soal, tahap), urut kemunculan pertama.
  const kolom = []
  const kolomSet = new Set()
  for (const a of semua) {
    const q = soalById.get(a.question_id) || {}
    const key = `${q.kode || a.question_id.slice(0, 8)} (${a.tahap || 'main'})`
    if (!kolomSet.has(key)) { kolomSet.add(key); kolom.push({ key, topik: q.topik || '', prompt: q.prompt || '' }) }
  }
  const per = new Map()
  for (const a of semua) {
    const q = soalById.get(a.question_id) || {}
    const key = `${q.kode || a.question_id.slice(0, 8)} (${a.tahap || 'main'})`
    if (!per.has(a.player_id)) per.set(a.player_id, {})
    per.get(a.player_id)[key] = a.benar === null || a.benar === undefined ? '-' : a.benar ? 'Ya' : 'Tidak'
  }

  const matriks = [
    ['nama', 'id_peserta', 'skor_total', 'benar_persen', ...kolom.map((k) => k.key)],
    ['topik', '', '', '', ...kolom.map((k) => k.topik)],
    ['soal', '', '', '', ...kolom.map((k) => k.prompt)],
  ]
  const jumlahYa = new Map(kolom.map((k) => [k.key, 0]))
  const jumlahDijawab = new Map(kolom.map((k) => [k.key, 0]))
  for (const p of pemain || []) {
    const isi = per.get(p.id) || {}
    const nilai = kolom.map((k) => isi[k.key] ?? '-')
    let ya = 0
    let dijawab = 0
    kolom.forEach((k, i) => {
      if (nilai[i] !== '-') { dijawab++; jumlahDijawab.set(k.key, jumlahDijawab.get(k.key) + 1) }
      if (nilai[i] === 'Ya') { ya++; jumlahYa.set(k.key, jumlahYa.get(k.key) + 1) }
    })
    const persen = dijawab ? Math.round((ya / dijawab) * 100) : ''
    matriks.push([p.nama, p.id, p.skor, persen, ...nilai])
  }
  matriks.push([])
  matriks.push(['Jumlah benar', '', '', '', ...kolom.map((k) => jumlahYa.get(k.key))])
  matriks.push(['Persen benar', '', '', '', ...kolom.map((k) => (jumlahDijawab.get(k.key) ? Math.round((jumlahYa.get(k.key) / jumlahDijawab.get(k.key)) * 100) : ''))])

  unduhMatriks(`hasil-kuis-${sid.slice(0, 8)}`, matriks)
}

/** Survei evaluasi: satu baris per responden, anonim. */
export async function unduhSurvei(sid) {
  const { data, error } = await supabase.rpc('get_session_survei', { p_session: sid })
  if (error) throw error
  const baris = (data || []).map((r) => ({ hari: r.hari, materi: r.skor?.materi, penyampaian: r.skor?.penyampaian, fasilitator: r.skor?.fasilitator, penerapan: r.skor?.penerapan, saran: r.saran }))
  unduhCsv(`survei-${sid.slice(0, 8)}`, ['hari', 'materi', 'penyampaian', 'fasilitator', 'penerapan', 'saran'], baris)
}
