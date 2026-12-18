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
