/** Pilihan komitmen SDG/ESG yang dipakai di rencana dan laporan. Fasilitator memilih, tidak mengetik. */
export const KOMITMEN_OPSI = [
  { kode: 'G · SDG 16.5', teks: 'Menolak gratifikasi yang melampaui batas dan melaporkannya sesuai ketentuan.' },
  { kode: 'G · SDG 16.5', teks: 'Mengungkapkan konflik kepentingan sejak awal kepada atasan atau pihak yang berwenang.' },
  { kode: 'G · SDG 16.5', teks: 'Tidak memakai jabatan atau fasilitas kantor untuk kepentingan pribadi atau keluarga.' },
  { kode: 'G · SDG 16.5', teks: 'Menolak suap dalam bentuk apa pun dan memilih jalur layanan yang resmi.' },
  { kode: 'SDG 4', teks: 'Mengajarkan integritas kepada keluarga dan lingkungan sekitar sebagai bagian dari belajar.' },
  { kode: 'SDG 4', teks: 'Menjadikan kejujuran dalam ujian dan tugas sebagai kebiasaan sehari-hari.' },
]

/** Pilihan berbentuk checkbox. nilai dan ubah memakai teks komitmen yang dipisah baris baru. */
export function PilihKomitmen({ nilai, ubah }) {
  const terpilih = nilai ? nilai.split('\n') : []
  function pilih(teks, ya) {
    const baru = KOMITMEN_OPSI.map((o) => o.teks).filter((t) => (t === teks ? ya : terpilih.includes(t)))
    ubah(baru.join('\n'))
  }
  return (
    <fieldset style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <legend style={{ fontWeight: 800, marginBottom: 6 }}>Pilih komitmen yang berlaku</legend>
      {KOMITMEN_OPSI.map((o) => (
        <label key={o.teks} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontWeight: 600 }}>
          <input type="checkbox" checked={terpilih.includes(o.teks)} onChange={(e) => pilih(o.teks, e.target.checked)} style={{ width: 18, height: 18, margin: '2px 0 0' }} />
          <span><b>{o.kode}</b> · {o.teks}</span>
        </label>
      ))}
    </fieldset>
  )
}
