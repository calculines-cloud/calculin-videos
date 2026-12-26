// El texto en castellano es la clave; ca.json trae la versión catalana. Si faltara alguna, se ve en castellano.
let ca = {}, actual = 'es';
try { ca = await (await fetch('/js/ca.json')).json(); } catch { /* sin traducciones: castellano */ }
export const idioma = () => actual;
export function ponerIdioma(l) { actual = l === 'ca' ? 'ca' : 'es'; document.documentElement.lang = actual; }
export function t(es, v) {
  const s = actual === 'ca' ? ca[es] || es : es;
  return v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : s;
}
