// Saber qué piano tiene, sin pedirle nombres de notas ni que cuente: toca la primera tecla y la última, y lo confirma en un dibujo.
import { buscaTonos } from './altura';
import { contexto } from './audio';
import { h } from './dom';
import { PIANOS, ajustes, guardarAjustes } from './guardado';
import * as microfono from './microfono';
import { COLOR, ajustarLienzo, dibujarTeclado, esNegra, medirTeclas, type Marca } from './teclado';

export interface Marco {
  hoja: HTMLDialogElement; mostrar(clase: string, ...hijos: (Node | string | false | undefined)[]): void;
  /** Deja lista la entrada. Falso si prefirió no seguir. */
  escuchar(): Promise<boolean>;
  porCable(): boolean;
  alTocar(f?: (tono: number) => void): void;
  /** Suelta el micrófono si nadie más lo usa. */
  soltar(): void;
}

export const blancasDe = (grave: number, agudo: number) => { let n = 0; for (let t = grave; t <= agudo; t++) if (!esNegra(t)) n++; return n; };
/** Quien cuenta suele contar solo las blancas: van siempre las dos cuentas. */
export const enPalabras = (grave: number, agudo: number) => { const n = agudo - grave + 1, b = blancasDe(grave, agudo); return `${n} teclas: ${b} blancas y ${n - b} negras`; };

export function fijarPiano(grave: number, agudo: number) {
  Object.assign(ajustes, { grave, agudo, pianoElegido: true });
  guardarAjustes();
}

/** Qué piano va de una tecla a otra, o por qué no puede ser. */
export function pianoEntre(a: number, b: number): { grave: number; agudo: number } | 'cerca' | 'corrido' {
  const [grave, agudo] = a < b ? [a, b] : [b, a];
  if (agudo - grave < 23) return 'cerca';
  // Un piano no parte ni termina en negra: o tocó otra tecla, o tiene corrido el tono («Transpose»).
  if (esNegra(grave) || esNegra(agudo)) return 'corrido';
  const de = PIANOS.find(p => p[0] === agudo - grave + 1);
  return de && (grave - de[1]) % 12 ? 'corrido' : { grave, agudo };
}

function dibujo(grave: number, agudo: number, marcadas: number[] = [], clase = 'mini') {
  const l = h('canvas', { class: clase, 'aria-hidden': 'true' });
  requestAnimationFrame(() => {
    if (l.clientWidth) dibujarTeclado(ajustarLienzo(l), medirTeclas(grave, agudo, l.clientWidth).teclas, 0, l.clientHeight, new Map<number, Marca>(marcadas.map(t => [t, { color: COLOR[1] }])), new Set(), false);
  });
  return l;
}

/** Los tamaños que existen, dibujados a la misma escala. */
export function elegirPorDibujo(m: Marco): Promise<boolean> {
  return new Promise(listo => {
    let elegido = false;
    const mayor = blancasDe(PIANOS.at(-1)![1], PIANOS.at(-1)![2]);
    m.mostrar('', h('h2', {}, '¿Cuál se parece al tuyo?'), h('p', { class: 'texto' }, 'Cuenta solo las teclas blancas, de una punta a la otra.'),
      h('div', { class: 'pianos' }, ...PIANOS.map(([n, g, a]) => {
        const l = dibujo(g, a);
        l.style.width = `${(blancasDe(g, a) / mayor) * 100}%`;
        return h('button', { 'aria-pressed': String(ajustes.pianoElegido && ajustes.agudo - ajustes.grave + 1 === n), onclick: () => { elegido = true; fijarPiano(g, a); m.hoja.close(); } },
          l, h('span', {}, h('b', {}, `${blancasDe(g, a)} blancas`), h('small', {}, `${n} con las negras`)));
      })),
      h('div', { class: 'acciones' }, h('button', { onclick: () => m.hoja.close() }, 'Cancelar')));
    const alCerrar = () => { if (m.hoja.open) return; m.hoja.removeEventListener('close', alCerrar); listo(elegido); };
    m.hoja.addEventListener('close', alCerrar);
  });
}

/** Toca la primera, toca la última, y lo confirma. Devuelve si quedó puesto. */
export async function mostrarMiPiano(m: Marco): Promise<boolean> {
  if (!(await m.escuchar())) return false;
  // Va a tocar en la pantalla: no hay nada que oír.
  if (!m.porCable() && !microfono.activo()) return elegirPorDibujo(m);
  return new Promise<boolean>(listo => {
    let fin: 'si' | 'dibujo' | undefined, primera: number | undefined, espera = 0, desde = performance.now();
    const pide = h('p', { class: 'pide chica', role: 'status' }), ayuda = h('p', { class: 'nota' }), lugar = h('div');
    const paso = (dice = '') => {
      const una = primera === undefined;
      pide.textContent = una ? 'Toca la primera tecla' : 'Ahora la última';
      ayuda.textContent = dice || (una ? 'La blanca de más a la izquierda de tu piano. Una vez, con fuerza normal.' : 'La blanca de más a la derecha.');
      lugar.replaceChildren(dibujo(48, 84, [una ? 48 : 84]));
      desde = performance.now() + 700; // que se apague la anterior
      clearTimeout(espera);
      espera = window.setTimeout(() => { ayuda.textContent = 'Todavía no la oigo. Acerca el aparato y tócala más fuerte, o elige por dibujo.'; }, 10_000);
    };
    const oye = (t: number) => {
      if (fin || performance.now() < desde) return;
      if (primera === undefined) { primera = t; return paso(); }
      const p = pianoEntre(primera, t);
      if (p === 'cerca') { primera = undefined; return paso('Esas dos suenan muy cerca. Probemos otra vez: la de más a la izquierda.'); }
      if (p === 'corrido') { primera = undefined; return paso('Algo no calza. Si tu teclado tiene «Transpose», ponlo en 0. Otra vez: la de más a la izquierda.'); }
      dejar();
      m.mostrar('final', h('h2', {}, '¿Así es tu piano?'), dibujo(p.grave, p.agudo), h('p', { class: 'texto' }, enPalabras(p.grave, p.agudo) + '.'),
        h('div', { class: 'acciones' }, h('button', { onclick: () => { fin = 'dibujo'; m.hoja.close(); } }, 'No, elegir por dibujo'),
          h('button', { class: 'principal', onclick: () => { fin = 'si'; fijarPiano(p.grave, p.agudo); m.hoja.close(); } }, 'Sí, es ese')));
    };
    const dejar = () => { clearTimeout(espera); m.alTocar(); microfono.oirCrudo(); m.soltar(); };
    m.mostrar('final', h('h2', {}, 'Muéstrame tu piano'), lugar, pide, ayuda,
      h('div', { class: 'acciones' }, h('button', { onclick: () => m.hoja.close() }, 'Cancelar'), h('button', { onclick: () => { fin = 'dibujo'; m.hoja.close(); } }, 'Elegir por dibujo')));
    paso();
    if (m.porCable()) m.alTocar(oye);
    else microfono.oirCrudo(buscaTonos(contexto().sampleRate, oye));
    const alCerrar = () => {
      if (m.hoja.open) return;
      m.hoja.removeEventListener('close', alCerrar);
      dejar();
      if (fin === 'dibujo') void elegirPorDibujo(m).then(listo); else listo(fin === 'si');
    };
    m.hoja.addEventListener('close', alCerrar);
  });
}

/** Cuenta las veces seguidas que una nota llega en otra octava que la pedida. A la tercera, el piano está mal puesto. */
export function vigilaOctava(avisa: () => void) {
  let cual = 0, veces = 0;
  return (pedida: number | undefined, sono: number) => {
    if (pedida === undefined || (sono - pedida) % 12) return;
    const k = (sono - pedida) / 12;
    veces = k && k === cual ? veces + 1 : k ? 1 : 0;
    cual = k;
    if (veces === 3) { veces = 0; avisa(); }
  };
}
