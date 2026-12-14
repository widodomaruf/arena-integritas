// Label ESG/SDG: G (SDG 16.5) berlaku untuk semua soal; SDG 1-4 hanya untuk soal yang diberi label di bank soal.
export const SDG = {
  1: { nama: 'Tanpa Kemiskinan', warna: '#E5243B', teks: '#FFFFFF', ket: 'Bantuan sampai utuh ke yang berhak.' },
  2: { nama: 'Tanpa Kelaparan', warna: '#DDA63A', teks: '#14284B', ket: 'Pangan bantuan tepat mutu dan harga.' },
  3: { nama: 'Kehidupan Sehat dan Sejahtera', warna: '#4C9F38', teks: '#FFFFFF', ket: 'Layanan dan alat kesehatan layak pakai.' },
  4: { nama: 'Pendidikan Berkualitas', warna: '#C5192D', teks: '#FFFFFF', ket: 'Dana pendidikan sampai ke kelas.' },
}

const IKON = {
  g: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>',
  1: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  2: '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M8 4c1 2-1 3 0 5"/><path d="M12 3c1 2-1 3 0 6"/><path d="M16 4c1 2-1 3 0 5"/>',
  3: '<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/><path d="M7 12h3l1.5-3 2 5 1.5-2h2"/>',
  4: '<path d="M3 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H3z"/><path d="M21 5h-7a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7z"/>',
}

export function IkonSDG({ k, size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IKON[k] }} />
  )
}

/** Jumlah soal dan (bila ada data) akurasi per SDG 1-4. `soal` berisi { sdg, persen? }. */
export function hitungSDG(soal) {
  return [1, 2, 3, 4].map((n) => {
    const ada = soal.filter((x) => (x.sdg || []).includes(n))
    const nilai = ada.filter((x) => typeof x.persen === 'number')
    return { n, jumlah: ada.length, akurasi: nilai.length ? Math.round(nilai.reduce((a, x) => a + x.persen, 0) / nilai.length) : null }
  }).filter((x) => x.jumlah > 0)
}

/** Ringkasan layar proyektor di akhir sesi. */
export function RingkasanSDG({ soal }) {
  const per = hitungSDG(soal)
  return (
    <section className="ringkas-sdg" aria-label="Kontribusi ESG dan SDG sesi ini">
      <h2>Hari ini kalian ikut mendukung <span>tata kelola yang bersih</span></h2>
      <div className="g-sdg">
        <span className="g-ikon"><IkonSDG k="g" size={44} /></span>
        <div><b>Tata kelola (G) · SDG 16.5</b><span>Mengurangi korupsi dan suap dalam segala bentuknya.</span></div>
      </div>
      {per.length > 0 && (
        <div className="kartu-sdg-baris">
          {per.map(({ n, jumlah }) => (
            <div key={n} className="kartu-sdg" style={{ background: SDG[n].warna, color: SDG[n].teks }}>
              <div className="kartu-sdg-atas"><b>{n}</b><IkonSDG k={n} size={56} /></div>
              <strong>{SDG[n].nama}</strong>
              <span>{SDG[n].ket}</span>
              <em>{jumlah} soal</em>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** Pita di atas soal tayang: SDG dampak (bila soal berlabel) dan G / SDG 16.5. */
export function PitaSDG({ sdg, topik }) {
  const daftar = (sdg || []).filter((n) => SDG[n])
  if (!daftar.length) return null
  return (
    <div className="pita-sdg">
      {daftar.map((n) => (
        <span key={n} className="pita-sdg-item">
          <b style={{ background: SDG[n].warna, color: SDG[n].teks }}>{n}</b>
          <span><small>{topik === 'kejujuran_akademik' ? 'Integritas di dunia pendidikan' : 'Dampak korupsi pada tujuan global'}</small>SDG {n} · {SDG[n].nama}</span>
        </span>
      ))}
      <span className="pita-pil">Pilar S · Sosial</span><span className="pita-pil g">+ G · SDG 16.5</span>
    </div>
  )
}
