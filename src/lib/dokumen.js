import { supabase, NAMA_SESI, GAMES, durasiEfektif, pesanError } from '../supabase.js'
import { ambilProfil } from '../pages/Profil.jsx'
import { SDG, hitungSDG } from './sdg.jsx'

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const par = (t) => esc(t).split(/\n+/).filter(Boolean).map((x) => `<p>${x}</p>`).join('') || '<p class="kecil">[belum diisi]</p>'
const tgl = (t) => (t ? new Date(t).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-')
const angka = (n) => (n ?? 0).toLocaleString('id-ID')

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

/** Papan skor dan hasil per soal, dihitung dari jawaban peserta. */
async function muatHasil(s) {
  const [{ data: pemain, error }, jawaban] = await Promise.all([
    supabase.from('players').select('id, nama, skor').eq('session_id', s.id).order('skor', { ascending: false }),
    ambilSemuaJawaban(s.id),
  ])
  if (error) throw error
  const dijawab = [...new Set(jawaban.map((a) => a.question_id))]
  const urut = (s.soal_ids || dijawab).filter((id) => dijawab.includes(id))
  const { data: qs } = urut.length ? await supabase.from('questions').select('id, game, prompt, payload, durasi_detik, sdg').in('id', urut) : { data: [] }
  const peta = new Map((qs || []).map((q) => [q.id, q]))
  const soal = urut.map((id) => peta.get(id)).filter(Boolean).map((q) => {
    const j = jawaban.filter((a) => a.question_id === q.id)
    const benar = j.filter((a) => a.benar === true).length
    return { q, jumlah: j.length, benar, persen: q.game === 'dilema' ? null : j.length ? Math.round((benar / j.length) * 100) : 0 }
  })
  return { pemain: pemain || [], soal }
}

/** Muat sesi, profil fasilitator, evaluasi, hasil peserta, dan laporan tersimpan milik host. */
export async function muatSesiLengkap(sid) {
  const { data: u } = await supabase.auth.getUser()
  if (!u.user || u.user.is_anonymous) return { login: false }
  const { data: s, error } = await supabase.from('sessions').select('*').eq('id', sid).maybeSingle()
  if (error || !s || s.host_id !== u.user.id) throw new Error('Sesi tidak ditemukan atau bukan milik akun ini.')
  const [ev, lap, profil, hasil] = await Promise.all([
    supabase.rpc('get_session_eval', { p_session: sid }),
    supabase.from('session_reports').select('*').eq('session_id', sid).maybeSingle(),
    ambilProfil(u.user.id).catch(() => null),
    muatHasil(s),
  ])
  if (ev.error) throw new Error(pesanError(ev.error))
  return { login: true, s, profil, ev: ev.data, lap: lap.data || null, pemain: hasil.pemain, soal: hasil.soal }
}

export const judulSesi = (s) => s.judul || NAMA_SESI[s.game] || s.game
export const namaFasilitator = (p) => [p?.nama, p?.skema_paksi && `Penyuluh Antikorupsi ${p.skema_paksi}`, p?.no_reg_paksi && `No. ${p.no_reg_paksi}`, p?.instansi].filter(Boolean).join(' · ')

/** Tafsiran singkat hasil evaluasi, tanpa mengarang angka. */
export function catatanAnalisis(ev) {
  const baris = []
  if (ev.pre_rata != null && ev.post_rata != null) {
    const d = ev.post_rata - ev.pre_rata
    baris.push(`Rata-rata nilai naik dari ${ev.pre_rata} menjadi ${ev.post_rata} (${d >= 0 ? '+' : ''}${d} poin). ${ev.meningkat} dari ${ev.berpasangan} peserta yang mengikuti kedua tes nilainya meningkat.`)
    const turun = (ev.topik || []).filter((t) => t.pre != null && t.post != null && t.post <= t.pre)
    if (turun.length) baris.push(`Topik yang belum membaik dan perlu penguatan: ${turun.map((t) => t.topik).join(', ')}.`)
  } else baris.push('Sesi ini tidak memakai pre/post-test, sehingga peningkatan pemahaman belum bisa diukur.')
  if (ev.responden > 0) {
    const r = ev.reaksi || {}
    const urut = Object.entries(r).filter(([, v]) => v != null).sort((a, b) => a[1] - b[1])
    if (urut.length) baris.push(`Penilaian peserta (${ev.responden} responden, skala 1-5): aspek terendah ${urut[0][0]} (${urut[0][1]}), tertinggi ${urut[urut.length - 1][0]} (${urut[urut.length - 1][1]}).`)
  }
  return baris
}

const GAYA = `body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#14284B;line-height:1.45}
h1{font-size:18pt;margin:0 0 4pt}.judul-dok{font-size:22pt;text-transform:uppercase;letter-spacing:.02em;line-height:1.2;margin:0 0 4pt}.nama-kegiatan{font-size:15pt;border:0;margin:6pt 0 2pt}h2{font-size:13pt;margin:16pt 0 4pt;border-bottom:1px solid #D9E0EA;padding-bottom:2pt}
table{border-collapse:collapse;width:100%;margin:6pt 0}td,th{border:1px solid #9AA8BD;padding:4pt 6pt;text-align:left;vertical-align:top}
th{background:#EAF0F7}.kecil{color:#4A5B78;font-size:9.5pt}`

const bungkus = (judul, isi) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><style>${GAYA}</style></head><body>${isi}</body></html>`
const kosong = '<span class="kecil">[belum diisi]</span>'
export const identitas = (p) => ({
  nama: p?.nama || '', skema: p?.skema_paksi ? `Penyuluh Antikorupsi ${p.skema_paksi}` : '', noreg: p?.no_reg_paksi || '', instansi: p?.instansi || '',
})
/** Kop seragam untuk rencana, evaluasi, dan laporan: logo Arnitas, judul dokumen, data kegiatan. */
const LOGO = () => `${location.origin}/logo-arnitas.png`
const kop = (jenis, d) => {
  const i = identitas(d.profil)
  const judul = judulSesi(d.s)
  return `<div style="text-align:center;border-bottom:2.25pt solid #2CC4B0;padding-bottom:8pt">
<img src="${LOGO()}" alt="Arnitas" width="242" height="60" style="margin-bottom:6pt">
<p style="font-size:20pt;font-weight:bold;color:#0B7F73;margin:0;text-transform:uppercase">${esc(jenis)}</p>
<p style="font-size:18pt;font-weight:bold;margin:6pt 0 4pt">${esc(judul)}</p>
<p class="kecil">Nama kegiatan: ${esc(judul)}</p>
<p class="kecil">${esc(tgl(d.s.ended_at || d.s.created_at))}${d.s.pin ? ` · PIN ${esc(d.s.pin)}` : ''}</p>
<p class="kecil">Fasilitator: ${i.nama ? esc(i.nama) : '[belum diisi]'}</p>
<p class="kecil">Skema PAKSI: ${i.skema ? esc(i.skema) : '[belum diisi]'}</p>
<p class="kecil">Nomor Registrasi PAKSI: ${i.noreg ? esc(i.noreg) : '[belum diisi]'}</p>
${i.instansi ? `<p class="kecil">Instansi: ${esc(i.instansi)}</p>` : ''}</div>`
}

/** Ringkasan rencana, dipakai ulang di laporan dan evaluasi agar isinya selalu sama dengan rencana. */
function blokRencana(d, penuh) {
  const r = d.s.rencana || {}
  const baris = [['Tujuan', r.tujuan], ['Sasaran', r.sasaran], ['Materi', r.materi], ['Metode', r.metode], ['Alat ukur', r.alat], ['Tempat dan waktu', [r.tempat, r.jam].filter(Boolean).join(' · ')]]
    .map(([n, v]) => `<tr><td>${n}</td><td>${v ? esc(v) : kosong}</td></tr>`).join('')
  const jadwal = (r.jadwal || []).map((j) => `<tr><td>${esc(j.nama)}</td><td>${esc(j.waktu)}</td></tr>`).join('')
  return `<table>${baris}</table>${penuh && jadwal ? `<h2>Susunan acara</h2><table><tr><th>Kegiatan</th><th>Waktu</th></tr>${jadwal}</table>` : ''}`
}

/** Blok tanda tangan fasilitator di bagian paling bawah setiap dokumen. */
function tandaTangan(d) {
  const i = identitas(d.profil)
  return `<div style="margin-top:36pt;margin-left:52%;text-align:center;page-break-inside:avoid">
<p>............................., ${esc(tgl(d.s.ended_at || d.s.created_at).replace(/^\S+, /, ''))}</p>
<p>Fasilitator,</p>
<p style="height:64pt">&nbsp;</p>
<p><b><u>${i.nama ? esc(i.nama) : '(nama fasilitator)'}</u></b></p>
<p>${esc(i.skema || 'Penyuluh Antikorupsi')}</p>
<p>No. Registrasi PAKSI: ${i.noreg ? esc(i.noreg) : '..................'}</p></div>`
}

/** Daftar tautan referensi; kosong menghasilkan string kosong. */
function blokTautan(daftar) {
  const li = (daftar || []).map((t) => `<li>${esc(t.judul || t.url)}: ${esc(t.url)}</li>`).join('')
  return li ? `<ul>${li}</ul>` : ''
}

export function htmlRencana(d) {
  const r = d.s.rencana || {}
  const jadwal = (r.jadwal || []).map((j) => `<tr><td>${esc(j.nama)}</td><td>${esc(j.waktu)}</td></tr>`).join('')
  return bungkus('Rencana kegiatan', `${kop('Rencana kegiatan penyuluhan', d)}
<h2>Tujuan</h2>${par(r.tujuan)}<h2>Sasaran</h2>${par(r.sasaran)}<h2>Materi</h2>${par(r.materi)}<h2>Metode</h2>${par(r.metode)}
<h2>Alat ukur</h2>${par(r.alat)}<h2>Tempat dan waktu</h2>${par([r.tempat, r.jam].filter(Boolean).join(' · '))}
<h2>Panitia dan sarana</h2>${par([r.panitia, Array.isArray(r.sarana) ? r.sarana.join(', ') : r.sarana].filter(Boolean).join('\n'))}
<h2>Susunan acara</h2><table><tr><th>Kegiatan</th><th>Waktu</th></tr>${jadwal}</table>
${r.komitmen_aktif && r.komitmen ? `<h2>Komitmen SDG/ESG</h2>${par(r.komitmen)}` : ''}${blokTautan(r.tautan) ? `<h2>Referensi bacaan</h2>${blokTautan(r.tautan)}` : ''}${tandaTangan(d)}`)
}

export function htmlEvaluasi(d) {
  const ev = d.ev
  const topik = (ev.topik || []).map((t) => `<tr><td>${esc(t.topik)}</td><td>${t.pre ?? '-'}</td><td>${t.post ?? '-'}</td></tr>`).join('')
  const r = ev.reaksi || {}
  const reaksi = [['Materi', r.materi], ['Penyampaian', r.penyampaian], ['Fasilitator', r.fasilitator], ['Penerapan', r.penerapan]]
    .map(([n, v]) => `<tr><td>${n}</td><td>${v ?? '-'}</td></tr>`).join('')
  return bungkus('Evaluasi sesi', `${kop('Evaluasi sesi (Kirkpatrick level 1 dan 2)', d)}
<h2>Rencana kegiatan</h2>${blokRencana(d, false)}
<h2>Ringkasan hasil</h2><table><tr><th>Peserta</th><th>Soal</th><th>Durasi</th><th>Rata pre-test</th><th>Rata post-test</th></tr>
<tr><td>${ev.peserta}</td><td>${ev.soal}</td><td>${ev.menit ?? '-'} menit</td><td>${ev.pre_rata ?? '-'}</td><td>${ev.post_rata ?? '-'}</td></tr></table>
<h2>Level 2: pemahaman per topik (% benar)</h2>${topik ? `<table><tr><th>Topik</th><th>Pre</th><th>Post</th></tr>${topik}</table>` : '<p>Tidak ada data pre/post-test.</p>'}
<h2>Level 1: reaksi peserta (${ev.responden} responden, skala 1-5)</h2>${ev.responden ? `<table><tr><th>Aspek</th><th>Rata-rata</th></tr>${reaksi}</table>` : '<p>Belum ada responden survei.</p>'}
${(ev.saran || []).length ? `<h2>Saran peserta</h2><ul>${ev.saran.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<h2>Catatan analisis</h2>${catatanAnalisis(ev).map((x) => `<p>${esc(x)}</p>`).join('')}${tandaTangan(d)}`)
}

export function htmlLaporan(d) {
  const l = d.lap || {}
  const ev = d.ev
  const pemain = d.pemain || []
  const soal = d.soal || []
  const nilai = soal.filter((x) => x.persen !== null)
  const rata = nilai.length ? Math.round(nilai.reduce((a, x) => a + x.persen, 0) / nilai.length) : null
  const lama = d.s.ended_at ? Math.max(1, Math.round((new Date(d.s.ended_at) - new Date(d.s.created_at)) / 60000)) : null
  const batang = (persen, warna) => (persen == null ? '–' : `<span style="display:inline-block;width:120px;height:9px;background:#E6ECF3;vertical-align:middle"><span style="display:block;width:${persen}%;height:9px;background:${warna}"></span></span> <b>${persen}%</b>`)
  const kartu = [[pemain.length, 'peserta'], [soal.length, d.s.game === 'dilema' ? 'babak' : 'soal'], [rata == null ? '–' : `${rata}%`, 'rata-rata benar'], [lama ? `${lama} mnt` : '–', 'lama sesi']]
    .map(([n, k]) => `<td style="width:25%"><b style="font-size:18pt">${n}</b><br><span class="kecil">${k}</span></td>`).join('')
  const sdg = hitungSDG(soal.map((x) => ({ sdg: x.q.sdg, persen: x.persen })))
    .map(({ n, jumlah, akurasi }) => `<tr><td><b style="color:${SDG[n].warna}">SDG ${n} · ${esc(SDG[n].nama)}</b> Dampak sosial korupsi.</td><td style="text-align:right">${jumlah}</td><td>${batang(akurasi, SDG[n].warna)}</td></tr>`).join('')
  const papan = pemain.map((p, k) => `<tr><td>${k + 1}</td><td>${esc(p.nama)}</td><td style="text-align:right">${angka(p.skor)}</td></tr>`).join('')
  const perSoal = soal.map(({ q, jumlah, benar, persen }, k) => `<tr><td>${k + 1}</td><td>${esc(q.prompt)}<br><span class="kecil">${esc(GAMES[q.game]?.nama || q.game)} · ${durasiEfektif(q, d.s)} dtk</span></td><td style="text-align:right">${persen == null ? 'Tanpa benar/salah' : `${persen}% (${benar}/${jumlah})`}</td></tr>`).join('')
  return bungkus('Laporan kegiatan penyuluhan', `${kop('Laporan kegiatan penyuluhan', d)}

<h2>Rencana kegiatan</h2>${blokRencana(d, false)}
<table><tr>${kartu}</tr></table>

<h2>Pelaksanaan</h2>${par(`Tempat: ${l.tempat || d.s.rencana?.tempat || '[belum diisi]'}\nPenyelenggara: ${l.penyelenggara || '[belum diisi]'}`)}
<h2>Ringkasan materi</h2>${par(l.ringkasan_materi)}
<h2>Kontribusi ESG dan SDG</h2><table><tr><th>Tujuan</th><th style="text-align:right">Soal</th><th>Akurasi</th></tr>
<tr><td><b>Tata kelola (G) · SDG 16.5</b> Mengurangi korupsi dan suap dalam segala bentuknya.</td><td style="text-align:right">${soal.length}</td><td>${batang(rata, '#00689D')}</td></tr>${sdg}</table>
${catatanAnalisis(ev).map((x) => `<p>${esc(x)}</p>`).join('')}
<h2>Kesimpulan</h2>${par(l.kesimpulan)}
<h2>Rekomendasi tindak lanjut</h2>${par(l.rekomendasi)}
${l.komitmen_aktif && l.komitmen ? `<h2>Komitmen SDG/ESG</h2>${par(l.komitmen)}` : ''}
<h2>Papan skor</h2>${pemain.length ? `<table><tr><th>#</th><th>Nama</th><th style="text-align:right">Skor</th></tr>${papan}</table>` : '<p>Tidak ada peserta.</p>'}
<h2>Hasil per soal</h2>${soal.length ? `<table><tr><th>No</th><th>Soal</th><th style="text-align:right">Benar</th></tr>${perSoal}</table>` : '<p>Belum ada soal yang dijawab.</p>'}
<h2>Dokumentasi dan tautan</h2>${blokTautan(l.tautan) || '<p>-</p>'}${tandaTangan(d)}`)
}

export function unduhWord(nama, html) {
  const blob = new Blob(['﻿', html], { type: 'application/msword' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = `${nama}.doc`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

export function cetakPdf(html) {
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.open(); w.document.write(html); w.document.close()
  w.focus(); setTimeout(() => w.print(), 300)
  return true
}
