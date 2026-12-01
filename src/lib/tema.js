import { useSyncExternalStore } from 'react'

const KUNCI = 'ai_tema'
export function pilihanTema() {
  try { const v = localStorage.getItem(KUNCI); return v === 'terang' || v === 'gelap' ? v : null } catch { return null }
}
/** Tema yang berlaku: pilihan pengguna, atau bawaan (halaman fasilitator gelap, lainnya terang). */
export function temaAktif(path = window.location.pathname) {
  const p = pilihanTema()
  if (p) return p === 'gelap' ? 'dark' : 'light'
  return path.startsWith('/host') ? 'dark' : 'light'
}
export function aturTema(pilihan) {
  try { localStorage.setItem(KUNCI, pilihan) } catch {}
  window.dispatchEvent(new Event('ai-tema'))
}
function langgan(cb) {
  window.addEventListener('ai-tema', cb); window.addEventListener('popstate', cb)
  return () => { window.removeEventListener('ai-tema', cb); window.removeEventListener('popstate', cb) }
}
export const useTemaAktif = () => useSyncExternalStore(langgan, () => temaAktif(), () => 'light')
