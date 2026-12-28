import { PIELES, pielDe } from './apariencia';
import { ajustes } from './guardado';

const NOMBRES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const BEMOLES = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const LETRAS: Record<string, string> = { Do: 'C', Re: 'D', Mi: 'E', Fa: 'F', Sol: 'G', La: 'A', Si: 'B' };
const LUGAR: Record<number, string> = {
  0: 'justo a la izquierda de las dos negras', 2: 'entre las dos negras', 4: 'justo a la derecha de las dos negras',
  5: 'justo a la izquierda de las tres negras', 7: 'entre la primera y la segunda de las tres negras', 9: 'entre la segunda y la tercera de las tres negras', 11: 'justo a la derecha de las tres negras',
};
const ORDEN = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo'];
/** «tercer Do»: cuál es, contando desde la izquierda del piano de quien toca. Solo blancas. */
export const cualEs = (t: number) => `${ORDEN[Math.floor((t - ajustes.grave) / 12)] ?? ''} ${nombre(t)}`.trim();
/** Cómo encontrar en el piano lo que toca ahora. `enPiano`: tiene un piano de verdad, donde hay varias con el mismo nombre. */
export function dondeEsta(tonos: number[], enPiano = false) {
  const una = (t: number) => LUGAR[t % 12] ? NOMBRES[t % 12] : `la negra entre ${NOMBRES[(t + 11) % 12]} y ${NOMBRES[(t + 1) % 12]}`;
  const [t] = tonos;
  if (tonos.length === 1) return conCifra(LUGAR[t % 12] ? `Es el ${enPiano ? `${cualEs(t)} desde la izquierda` : una(t)}: ${LUGAR[t % 12]}` : `Es ${una(t)}`);
  const n = [...tonos].sort((a, b) => a - b).map(una);
  return conCifra(`Van juntas: ${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);
}
/** Pasa las notas de un texto a cifrado americano, si está elegido. «La» y «Si» solo cuando son notas. */
export const conCifra = (texto: string) => !ajustes.cifrado ? texto : texto
  .replace(/(clave de )?\b(Do|Re|Mi(?! (?:parte|pieza|unidad|rizo)\b)|Fa|Sol)\b/g, (todo, clave, n) => clave ? todo : LETRAS[n])
  .replace(/(\b(?:al|el|y)|,) La\b/g, '$1 A')
  .replace(/\bSi( bemol| y [A-G]\b)/g, 'B$1');
export const nombre = (t: number, bemoles = false) => {
  const n = (bemoles ? BEMOLES : NOMBRES)[t % 12];
  return ajustes.cifrado ? n.replace(/^[A-Za-z]+/, x => LETRAS[x]) : n;
};
export const esNegra = (t: number) => [1, 3, 6, 8, 10].includes(t % 12);
export const LETRA = `'Bricolage Grotesque Variable', system-ui, sans-serif`;
export const COLOR = ['', '#e8502f', '#5a55d6'];
export const TINTA = '#2a1a3e';
export const BIEN = '#13965c';
export const MAL = '#c81e4a';

export interface Tecla { x: number; ancho: number; negra: boolean }
export interface Marca { color: string; dedo?: number }

export function medirTeclas(min: number, max: number, ancho: number) {
  const teclas = new Map<number, Tecla>();
  if (esNegra(min)) min--;
  if (esNegra(max)) max++;
  let blancas = 0;
  for (let t = min; t <= max; t++) if (!esNegra(t)) blancas++;
  const w = ancho / blancas;
  let i = 0;
  for (let t = min; t <= max; t++) {
    if (esNegra(t)) teclas.set(t, { x: i * w - w * 0.3, ancho: w * 0.6, negra: true });
    else teclas.set(t, { x: i++ * w, ancho: w, negra: false });
  }
  return { teclas, blanca: w };
}

/** El teclado en reposo de las pieles con dibujo: se pinta una vez y después solo cambian las teclas tocadas. */
const reposo = new WeakMap<HTMLCanvasElement, { clave: string; copia: HTMLCanvasElement }>();
export function dibujarTeclado(
  c: CanvasRenderingContext2D, teclas: Map<number, Tecla>, arriba: number, alto: number,
  marcas: Map<number, Marca>, presionadas: Set<number>, nombres: boolean, piel = pielDe(), directo = false,
) {
  const pintar = (t: number, k: Tecla) => {
    const m = marcas.get(t);
    const baja = presionadas.has(t);
    const h = k.negra ? alto * 0.62 : alto - (baja ? 1 : 5);
    c.fillStyle = m?.color ?? (k.negra ? (baja ? piel.negraBaja : piel.negra) : baja ? piel.blancaBaja : piel.blanca);
    c.beginPath();
    c.roundRect(k.x + 1, arriba, k.ancho - 2, h, [0, 0, 8, 8]);
    c.fill();
    if (!m && piel.deco) {
      c.save();
      c.clip();
      piel.deco(c, k.x + 1, arriba, k.ancho - 2, h, k.negra, t);
      c.restore();
    } else if (m && piel.oscura) {
      c.strokeStyle = '#ffffffb0';
      c.lineWidth = 2;
      c.stroke();
    }
    if (k.negra) {
      // Cara de arriba más clara y canto: se ve el relieve
      const canto = baja ? 0.93 : 0.86;
      c.fillStyle = m ? '#ffffff30' : baja ? '#ffffff14' : '#ffffff24';
      c.beginPath();
      c.roundRect(k.x + k.ancho * 0.17, arriba, k.ancho * 0.66, h * canto, [0, 0, 5, 5]);
      c.fill();
    } else {
      const sombra = c.createLinearGradient(0, arriba, 0, arriba + Math.min(26, alto * 0.2));
      sombra.addColorStop(0, baja ? '#2a1a3e40' : '#2a1a3e26');
      sombra.addColorStop(1, '#2a1a3e00');
      c.fillStyle = sombra;
      c.fillRect(k.x + 1, arriba, k.ancho - 2, Math.min(26, alto * 0.2));
      if (m && !baja) {
        c.fillStyle = '#2a1a3e2e';
        c.beginPath();
        c.roundRect(k.x + 1, arriba + h - 7, k.ancho - 2, 7, [0, 0, 8, 8]);
        c.fill();
      }
    }
    c.textAlign = 'center';
    const cx = k.x + k.ancho / 2;
    if (m?.dedo) {
      const r = Math.min(k.ancho * 0.42, 17);
      const cy = arriba + h - r - (k.negra ? 8 : nombres ? 32 : 12);
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(cx, cy, r, 0, 7);
      c.fill();
      c.fillStyle = m.color;
      c.font = `800 ${r * 1.25}px ${LETRA}`;
      c.fillText(String(m.dedo), cx, cy + r * 0.44);
    }
    if (!k.negra && nombres && (k.ancho > 22 || t % 12 === 0)) {
      c.fillStyle = m ? '#fff' : piel.letra;
      c.font = `650 ${Math.min(Math.max(k.ancho * 0.32, 10), 16)}px ${LETRA}`;
      c.fillText(nombre(t), cx, arriba + alto - 15);
    }
  };
  const ultimo = [...teclas.values()].at(-1)!;
  const ancho = ultimo.x + ultimo.ancho;
  const todo = () => {
    c.fillStyle = piel.hueco;
    c.fillRect(0, arriba, ancho, alto);
    for (const [t, k] of teclas) if (!k.negra) pintar(t, k);
    for (const [t, k] of teclas) if (k.negra) pintar(t, k);
  };
  if (!piel.deco || directo) return todo();
  const dpr = c.getTransform().a;
  const clave = [Object.keys(PIELES).find(p => PIELES[p] === piel), ancho, arriba, alto, dpr, nombres, ajustes.cifrado, ...[...teclas.keys()].slice(0, 1), teclas.size].join();
  let r = reposo.get(c.canvas);
  if (r?.clave !== clave) {
    const copia = document.createElement('canvas');
    copia.width = Math.ceil(ancho * dpr);
    copia.height = Math.ceil(alto * dpr);
    const otro = copia.getContext('2d')!;
    otro.setTransform(dpr, 0, 0, dpr, 0, 0);
    dibujarTeclado(otro, teclas, 0, alto, NADA, NINGUNA, nombres, piel, true);
    reposo.set(c.canvas, r = { clave, copia });
  }
  c.drawImage(r.copia, 0, arriba, r.copia.width / dpr, r.copia.height / dpr);
  const cambia = (t: number) => marcas.has(t) || presionadas.has(t);
  const blancas = [...teclas].filter(([t, k]) => !k.negra && cambia(t));
  c.fillStyle = piel.hueco;
  for (const [, k] of blancas) c.fillRect(k.x, arriba, k.ancho, alto);
  for (const [t, k] of blancas) pintar(t, k);
  // Las negras vecinas van encima de la blanca que cambió.
  for (const [t, k] of teclas) if (k.negra && (cambia(t) || cambia(t - 1) || cambia(t + 1))) pintar(t, k);
}

const NADA = new Map<number, Marca>(), NINGUNA = new Set<number>();

/** Ajusta un canvas a su tamaño en pantalla y devuelve su contexto en px CSS. */
export function ajustarLienzo(l: HTMLCanvasElement) {
  const dpr = Math.min(devicePixelRatio, 2);
  l.width = l.clientWidth * dpr;
  l.height = l.clientHeight * dpr;
  const c = l.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}
