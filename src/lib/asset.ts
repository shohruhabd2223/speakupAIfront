/**
 * Address of a file from public/ (images, audio, data). The app may be served from a sub-path,
 * e.g. GitHub Pages: https://user.github.io/repo/ — Vite's BASE_URL is then '/repo/'.
 */
export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, '')
