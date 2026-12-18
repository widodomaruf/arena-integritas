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

/** Hasil kuis: satu baris per jawaban peserta. Dipakai di Riwayat sesi dan Dokumen portofolio. */
export async function unduhHasilKuis(sid) {
  const semua = []
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await supabase.from('answers').select('player_id, question_id, tahap, benar, jawaban, waktu_ms, poin, created_at').eq('session_id', sid).order('created_at').range(dari, dari + 999)
    if (error) throw error
    semua.push(...data)
    if (data.length < 1000) break
  }
  const { data: pemain } = await supabase.from('players').select('id, nama, skor').eq('session_id', sid)
  const namaPemain = new Map((pemain || []).map((p) => [p.id, p]))
  const { data: qs } = semua.length ? await supabase.from('questions').select('id, kode, topik, prompt').in('id', [...new Set(semua.map((a) => a.question_id))]) : { data: [] }
  const peta = new Map((qs || []).map((q) => [q.id, q]))
  const baris = semua.map((a) => {
    const p = namaPemain.get(a.player_id) || {}
    const q = peta.get(a.question_id) || {}
    return { nama: p.nama, skor_total: p.skor, tahap: a.tahap, kode_soal: q.kode, topik: q.topik, soal: q.prompt, benar: a.benar ? 'Ya' : 'Tidak', jawaban: a.jawaban, waktu_ms: a.waktu_ms, poin: a.poin, waktu: a.created_at }
  })
  unduhCsv(`hasil-kuis-${sid.slice(0, 8)}`, ['nama', 'skor_total', 'tahap', 'kode_soal', 'topik', 'soal', 'benar', 'jawaban', 'waktu_ms', 'poin', 'waktu'], baris)
}

/** Survei evaluasi: satu baris per responden, anonim. */
export async function unduhSurvei(sid) {
  const { data, error } = await supabase.rpc('get_session_survei', { p_session: sid })
  if (error) throw error
  const baris = (data || []).map((r) => ({ hari: r.hari, materi: r.skor?.materi, penyampaian: r.skor?.penyampaian, fasilitator: r.skor?.fasilitator, penerapan: r.skor?.penerapan, saran: r.saran }))
  unduhCsv(`survei-${sid.slice(0, 8)}`, ['hari', 'materi', 'penyampaian', 'fasilitator', 'penerapan', 'saran'], baris)
}
