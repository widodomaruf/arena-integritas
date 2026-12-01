import { aturTema, useTemaAktif } from '../lib/tema.js'

const Matahari = () => (
  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)
const Bulan = () => (
  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
)

/** Pindah antara tampilan terang dan gelap; pilihan diingat di perangkat ini. */
export default function TombolTema() {
  const gelap = useTemaAktif() === 'dark'
  return (
    <button type="button" className="btn sekunder kecil" style={{ padding: '0 14px' }} aria-pressed={gelap}
      aria-label={gelap ? 'Ganti ke tampilan terang' : 'Ganti ke tampilan gelap'} onClick={() => aturTema(gelap ? 'terang' : 'gelap')}>
      {gelap ? <Matahari /> : <Bulan />}<span>{gelap ? 'Terang' : 'Gelap'}</span>
    </button>
  )
}
