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

/** Hasil kuis: satu baris per peserta, satu kolom per soal (Ya/Tidak). Soal pre dan post dibedakan dari tahapnya. */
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
  const { data: qs } = semua.length ? await supabase.from('questions').select('id, kode').in('id', [...new Set(semua.map((a) => a.question_id))]) : { data: [] }
  const kodeSoal = new Map((qs || []).map((q) => [q.id, q.kode || q.id.slice(0, 8)]))

  // Kolom: satu per (soal, tahap), urut kemunculan pertama.
  const kolomKey = []
  const kolomSet = new Set()
  for (const a of semua) {
    const key = `${kodeSoal.get(a.question_id)} (${a.tahap || 'main'})`
    if (!kolomSet.has(key)) { kolomSet.add(key); kolomKey.push(key) }
  }
  const per = new Map()
  for (const a of semua) {
    const key = `${kodeSoal.get(a.question_id)} (${a.tahap || 'main'})`
    if (!per.has(a.player_id)) per.set(a.player_id, {})
    per.get(a.player_id)[key] = a.benar === null ? '' : a.benar ? 'Ya' : 'Tidak'
  }
  const baris = (pemain || []).map((p) => {
    const isi = per.get(p.id) || {}
    const r = { nama: p.nama, skor_total: p.skor }
    for (const k of kolomKey) r[k] = isi[k] ?? ''
    return r
  })
  unduhCsv(`hasil-kuis-${sid.slice(0, 8)}`, ['nama', 'skor_total', ...kolomKey], baris)
}

/** Survei evaluasi: satu baris per responden, anonim. */
export async function unduhSurvei(sid) {
  const { data, error } = await supabase.rpc('get_session_survei', { p_session: sid })
  if (error) throw error
  const baris = (data || []).map((r) => ({ hari: r.hari, materi: r.skor?.materi, penyampaian: r.skor?.penyampaian, fasilitator: r.skor?.fasilitator, penerapan: r.skor?.penerapan, saran: r.saran }))
  unduhCsv(`survei-${sid.slice(0, 8)}`, ['hari', 'materi', 'penyampaian', 'fasilitator', 'penerapan', 'saran'], baris)
}
