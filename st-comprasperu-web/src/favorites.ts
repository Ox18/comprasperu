// Favoritos sin crear cuenta (mejor que Compy, que pide iniciar sesión): se guardan
// en este navegador con el precio del día en que se guardaron, para avisar si bajó.
import { useEffect, useState } from 'react'

export type Fav = { id: number; price: number | null; savedAt: string }
const KEY = 'compras-favoritos'
const EVENT = 'favoritos-cambio'

function read(): Fav[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
function write(list: Fav[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* modo privado: solo en memoria */ }
  dispatchEvent(new Event(EVENT))
}

export function toggleFavorite(id: number, price: number | null) {
  const list = read()
  write(list.some((f) => f.id === id) ? list.filter((f) => f.id !== id)
    : [{ id, price, savedAt: new Date().toISOString() }, ...list])
}

export function useFavorites() {
  const [list, setList] = useState<Fav[]>(read)
  useEffect(() => {
    const on = () => setList(read())
    addEventListener(EVENT, on)
    addEventListener('storage', on)
    return () => { removeEventListener(EVENT, on); removeEventListener('storage', on) }
  }, [])
  return { list, has: (id: number) => list.some((f) => f.id === id), get: (id: number) => list.find((f) => f.id === id) }
}
