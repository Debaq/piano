// Las dos tipografías. El lienzo no se redibuja solo cuando llega una fuente: lo pintado antes queda con cuadros en vez de notas.
import archivo from './signos.woff2?url';

const espera = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
let listos = false;

async function traerSignos() {
  // Una fuente que falló no se vuelve a pedir sola: cada intento es una nueva.
  for (let k = 0; ; k++) {
    try {
      document.fonts.add(await new FontFace('SignosPiano', `url(${archivo})`).load());
      listos = true;
      dispatchEvent(new Event('resize')); // lo que ya estaba dibujado se repinta
      return;
    } catch { await espera(Math.min(30_000, 1000 * 2 ** k)); }
  }
}
const signos = traerSignos();
export const letras = document.fonts.load(`600 16px 'Bricolage Grotesque Variable'`).then(() => {}, () => {});

/** Dibuja algo que lleva signos musicales; si todavía no llegan, otra vez cuando estén. */
export function conSignos(dibuja: () => void) {
  void letras.then(dibuja);
  if (!listos) void signos.then(dibuja);
}
/** Para el primer dibujo. Con mala señal no espera más que esto: la app parte igual. */
export const fuentesListas = () => Promise.race([Promise.all([letras, signos]), espera(1500)]);
