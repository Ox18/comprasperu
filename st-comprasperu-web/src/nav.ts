// Navegación con el hash (sin librería de rutas).
export const go = (path: string) => { location.hash = path }
export const searchLink = (params: Record<string, string>) => `#/buscar?${new URLSearchParams(params)}`
