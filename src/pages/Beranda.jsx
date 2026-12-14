import { useRef } from 'react'
import TombolTema from '../components/TombolTema.jsx'
import { Kredit } from '../components/Kredit.jsx'
import { TombolInstal } from '../components/Instal.jsx'
import { useMasuk, useMengambang } from '../lib/animasi.jsx'
import { SDG, IkonSDG } from '../lib/sdg.jsx'
import { pindah } from '../App.jsx'

const GAME = [
  { warna: '#0B7F73', teks: '#FFFFFF', nama: 'Kuis Live', isi: 'Pilihan ganda dan benar-salah dengan timer. Makin cepat menjawab, makin tinggi skornya.', ikon: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>' },
  { warna: '#0A64D8', teks: '#FFFFFF', nama: 'Terima atau Tolak?', isi: 'Geser kartu skenario pemberian: boleh diterima, atau harus ditolak dan dilaporkan.', ikon: '<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>' },
  { warna: '#FFC531', teks: '#14284B', nama: 'Tebak Delik', isi: 'Cocokkan kasus ke jenis tindak pidana korupsi yang tepat.', ikon: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>' },
  { warna: '#C62828', teks: '#FFFFFF', nama: 'Detektif SPJ', isi: 'Temukan kejanggalan pada kuitansi dan nota fiktif sebelum terlambat.', ikon: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8h-6M16 12H8M13 16H8"/>' },
  { warna: '#14284B', teks: '#FFC531', nama: 'Dilema Bercabang', isi: 'Pilihan tim mengubah Indeks Integritas. Setiap keputusan ada akibatnya.', ikon: '<path d="M6 3v12"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>' },
  { warna: '#2CC4B0', teks: '#14284B', nama: 'Susun Alur Lapor', isi: 'Urutkan langkah melapor gratifikasi atau pelanggaran lewat kanal yang benar.', ikon: '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>' },
]

const FITUR = [
  { warna: '#2CC4B0', judul: 'Layar proyektor yang terbaca dari belakang', isi: 'Tema gelap berwarna, PIN berkotak, dan QR sangat besar supaya mudah dipindai dari HP.' },
  { warna: '#FFC531', judul: 'Pre-test, post-test, dan survei', isi: 'Ukur perubahan pemahaman peserta sebelum dan sesudah sesi, tanpa kunci jawaban di layar.' },
  { warna: '#0A64D8', judul: 'Laporan kegiatan siap cetak', isi: 'Rencana, hasil per soal, papan skor, dan akurasi per tujuan SDG dalam satu dokumen PDF.' },
  { warna: '#C62828', judul: 'Bank soal untuk berbagai sasaran', isi: 'Lebih dari 600 soal untuk umum, ASN, mahasiswa, SMA, dan SMP, lengkap dengan pembahasan dan dasar hukum.' },
]

const CONTOH_SDG = {
  1: 'Bansos dipotong dan nama fiktif di daftar penerima.',
  2: 'Mutu beras diturunkan dan harga bantuan pangan digelembungkan.',
  3: 'Alat kesehatan tak sesuai spesifikasi dan pungutan di puskesmas.',
  4: 'Dana BOS dipakai pribadi, serta menyontek dan plagiat.',
}

const PIN_DEMO = [['4', 'ber-pin-a'], ['8', 'ber-pin-b'], ['2', 'ber-pin-c'], ['9', 'ber-pin-a'], ['1', 'ber-pin-b'], ['7', 'ber-pin-d']]

function Ikon({ d, size = 28, warna = 'currentColor' }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={warna} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
}

function ke(path) { return (e) => { e.preventDefault(); pindah(path) } }

export default function Beranda() {
  const akar = useRef(null)
  const maskot = useRef(null)
  useMasuk(akar)
  useMengambang(maskot)
  return (
    <div className="ber" ref={akar}>
      <header className="ber-bar">
        <a href="/" aria-label="Arnitas, Arena Integritas" onClick={ke('/')}><img src="/logo-arnitas.svg" alt="Arnitas" width="150" height="37" /></a>
        <nav aria-label="Bagian halaman" className="ber-nav">
          <a href="#cara">Cara main</a><a href="#permainan">Permainan</a><a href="#fitur">Fitur</a><a href="#sdg">ESG dan SDG</a>
        </nav>
        <TombolTema />
      </header>

      <section className="ber-hero" aria-labelledby="ber-judul">
        <div data-masuk className="ber-hero-teks">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: '1 1 460px' }}>
            <span className="ber-eyebrow">Arnitas · Arena Integritas</span>
            <h1 id="ber-judul">Seru mainnya, jujur sikapnya.</h1>
            <p className="ber-lead">Game edukasi antikorupsi untuk dimainkan bersama. Fasilitator membuka sesi, peserta bergabung lewat HP, dan semuanya belajar sambil bersaing sehat.</p>
          </div>
          <div className="ber-maskot"><span aria-hidden="true" /><img ref={maskot} src="/bening-senang.svg" alt="" width="190" height="190" /></div>
        </div>

        <h2 data-masuk className="ber-tanya">Kamu masuk sebagai apa?</h2>
        <div data-masuk className="ber-pilihan">
          <a href="/host" className="ber-kartu ber-fasil" onClick={ke('/host')}>
            <div className="ber-kartu-kepala"><span className="ber-ikon" style={{ background: '#FFC531' }}><Ikon warna="#14284B" d='<rect x="3" y="3" width="18" height="12" rx="2"/><path d="M8 21h8M12 15v6"/>' /></span><b>Saya fasilitator</b></div>
            <p>Buat sesi dari bank soal, tampilkan QR di proyektor, atur tempo permainan, lalu unduh laporan kegiatan.</p>
            <ul><li><span aria-hidden="true">✓</span>Pre-test, post-test, dan survei</li><li><span aria-hidden="true">✓</span>Laporan siap cetak</li></ul>
            <span className="ber-aksi" style={{ background: '#FFC531', color: '#14284B' }}>Masuk atau daftar <span aria-hidden="true">→</span></span>
          </a>
          <a href="/gabung" className="ber-kartu ber-peserta" onClick={ke('/gabung')}>
            <div className="ber-kartu-kepala"><span className="ber-ikon" style={{ background: '#14284B' }}><Ikon warna="#FFC531" d='<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>' /></span><b>Saya peserta</b></div>
            <p>Punya PIN dari fasilitator? Ketik 6 angka dan namamu, atau pindai QR di layar. Tanpa akun.</p>
            <div className="ber-pin" aria-hidden="true">{PIN_DEMO.map(([a, k], i) => <span key={i} className={k}>{a}</span>)}</div>
            <span className="ber-aksi" style={{ background: '#14284B', color: '#FFFFFF' }}>Gabung ke sesi <span aria-hidden="true">→</span></span>
          </a>
        </div>
      </section>

      <section id="cara" className="ber-pita ber-putih" aria-labelledby="ber-cara">
        <div className="ber-isi ber-dua">
          <div style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <span className="ber-eyebrow">Apa itu Arnitas?</span>
            <h2 id="ber-cara" className="ber-h2">Belajar antikorupsi tanpa terasa menggurui.</h2>
            <p className="ber-lead">Arnitas (singkatan dari Arena Integritas) mengubah materi antikorupsi menjadi kuis live dan mini games. Setiap soal ditutup dengan pembahasan dan dasar hukum, supaya diskusi fasilitator punya pegangan. Materi merujuk regulasi KPK dan peraturan perundang-undangan.</p>
          </div>
          <ol className="ber-langkah">
            {[['1', 'Fasilitator membuka sesi', 'Pilih soal dan jenis permainan. Layar proyektor menampilkan PIN dan QR yang besar.', '#0B7F73', '#fff', '50%'],
              ['2', 'Peserta bergabung lewat HP', 'Pindai QR atau ketik PIN, isi nama panggilan, selesai. Tidak perlu akun atau unduh aplikasi.', '#0A64D8', '#fff', '14px'],
              ['3', 'Main, bahas, dan bandingkan', 'Jawab di HP, lihat skor dan podium di layar depan, lalu diskusikan pembahasan bersama.', '#FFC531', '#14284B', '12px']].map(([n, j, t, bg, fg, r]) => (
              <li key={n}><span style={{ background: bg, color: fg, borderRadius: r }}>{n}</span><div><h3>{j}</h3><p>{t}</p></div></li>
            ))}
          </ol>
        </div>
      </section>

      <section id="permainan" className="ber-isi" aria-labelledby="ber-game" style={{ paddingTop: 72, paddingBottom: 72 }}>
        <span className="ber-eyebrow">Enam permainan</span>
        <h2 id="ber-game" className="ber-h2">Satu sesi, banyak cara belajar.</h2>
        <div className="ber-grid3">
          {GAME.map((g) => (
            <div key={g.nama} className="ber-game">
              <span className="ber-ikon" style={{ background: g.warna }}><Ikon warna={g.teks} d={g.ikon} /></span>
              <h3>{g.nama}</h3><p>{g.isi}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="fitur" className="ber-pita ber-putih" aria-labelledby="ber-fitur">
        <div className="ber-isi">
          <span className="ber-eyebrow">Fitur</span>
          <h2 id="ber-fitur" className="ber-h2">Dibuat untuk ruang kelas, aula, dan kegiatan penyuluhan.</h2>
          <div className="ber-grid2">
            {FITUR.map((f) => <div key={f.judul} className="ber-fitur"><span style={{ background: f.warna }} aria-hidden="true" /><div><h3>{f.judul}</h3><p>{f.isi}</p></div></div>)}
          </div>
        </div>
      </section>

      <section id="sdg" className="ber-pita ber-navy" aria-labelledby="ber-sdg">
        <div className="ber-isi">
          <span className="ber-eyebrow" style={{ color: '#FFC531' }}>ESG dan SDG</span>
          <h2 id="ber-sdg" className="ber-h2" style={{ color: '#FFFFFF' }}>Setiap soal ikut mendukung tata kelola yang bersih.</h2>
          <p className="ber-lead" style={{ color: '#C8D6EE' }}>Semua soal berlabel tata kelola (G) dan SDG 16.5. Soal tertentu juga menunjukkan dampak korupsi pada kemiskinan, kelaparan, kesehatan, dan pendidikan.</p>
          <div className="ber-g">
            <span style={{ background: '#14284B', color: '#FFC531' }}><IkonSDG k="g" size={36} /></span>
            <div><b>G · Tata kelola · SDG 16.5</b><p>Pilar utama di semua soal: menolak suap dan gratifikasi, melapor, dan menjaga akuntabilitas.</p></div>
            <em>Semua soal</em>
          </div>
          <div className="ber-sdg4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} style={{ background: n === 3 ? '#3F7E2E' : SDG[n].warna, color: SDG[n].teks }}>
                <IkonSDG k={n} size={30} />
                <b>SDG {n} · {SDG[n].nama}</b>
                <span>{CONTOH_SDG[n]}</span>
              </div>
            ))}
          </div>
          <p className="ber-catatan">Saat bermain, pita SDG tampil di atas soal. Di akhir sesi, peserta melihat ringkasan dukungan mereka, dan fasilitator mendapat tabel akurasi per SDG di laporan.</p>
        </div>
      </section>

      <section className="ber-akhir" aria-labelledby="ber-siap">
        <h2 id="ber-siap">Siap main?</h2>
        <div>
          <a href="/host" className="ber-aksi" style={{ background: '#14284B', color: '#FFFFFF' }} onClick={ke('/host')}>Saya fasilitator <span aria-hidden="true">→</span></a>
          <a href="/gabung" className="ber-aksi" style={{ background: '#2CC4B0', color: '#14284B' }} onClick={ke('/gabung')}>Saya peserta <span aria-hidden="true">→</span></a>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'center' }}><TombolInstal /></div>
      <Kredit />
    </div>
  )
}
