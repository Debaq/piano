// Cómo lee cada persona: qué notas confunde, en qué nivel va, y melodías nuevas a su medida.
import { ajustes, guardar, leer } from './guardado';

interface Datos {
  /** Por clave y nota («sol:64»): cuánto acierta a la primera, de 0 a 1, y cuántas veces la vio. */
  notas: Record<string, [number, number]>;
  nivel: number;
  /** Cuántos pulsos por delante se tapa la partitura. */
  tapa: number;
  hechas: number; bien: number;
  /** Velocidad de «Sin parar», de PASO_MIN a PASO_MAX. */
  paso: number;
}
export const NIVELES_LECTURA = 8;
const d: Datos = { notas: {}, nivel: 0, tapa: 0, hechas: 0, bien: 0, paso: 0.7, ...leer<Partial<Datos>>('lectura', {}) };
const guarda = () => guardar('lectura', d);
export const nivelLectura = () => d.nivel || (ajustes.nivel === 'lee' ? 5 : ajustes.nivel === 'algo' ? 3 : 1);
export const melodiasLeidas = () => d.hechas;
export const tapaLectura = () => d.tapa;

// ---------- Mapa de notas ----------

const clave = (tono: number) => `${tono < 60 ? 'fa' : 'sol'}:${tono}`;
/** Lo último pesa más: una nota difícil deja de serlo apenas empieza a salir. */
export function anotarNota(tono: number, bien: boolean) {
  const [p, n] = d.notas[clave(tono)] ?? [bien ? 0.6 : 0.4, 0];
  d.notas[clave(tono)] = [Math.round((p + ((bien ? 1 : 0) - p) * 0.28) * 1000) / 1000, n + 1];
  guarda();
}
export type Estado = 'nueva' | 'cuesta' | 'aprende' | 'firme';
export function estadoNota(tono: number): Estado {
  const x = d.notas[clave(tono)];
  return !x ? 'nueva' : x[0] < 0.6 ? 'cuesta' : x[0] >= 0.85 && x[1] >= 4 ? 'firme' : 'aprende';
}
const vistas = () => Object.keys(d.notas).map(k => Number(k.split(':')[1]));
export const firmes = () => vistas().filter(t => estadoNota(t) === 'firme').length;
/** Hasta cinco que cuestan, con las vecinas que hacen falta para que haya de dónde elegir. */
export function lasQueCuestan(): number[] {
  const dudosas = vistas().filter(t => estadoNota(t) !== 'firme').sort((a, b) => d.notas[clave(a)][0] - d.notas[clave(b)][0]);
  if (!dudosas.some(t => estadoNota(t) === 'cuesta')) return [];
  const elegidas = dudosas.slice(0, 5);
  for (const t of [60, 64, 67, 62, 65]) if (elegidas.length < 4 && !elegidas.includes(t)) elegidas.push(t);
  return elegidas;
}
/** Al azar, pero las que cuestan salen más. */
export function elegirNota(notas: number[], antes?: number) {
  const pueden = notas.length > 1 ? notas.filter(t => t !== antes) : notas;
  const pesos = pueden.map(t => { const x = d.notas[clave(t)]; return x ? 1 + 5 * (1 - x[0]) : 2; });
  let n = Math.random() * pesos.reduce((a, b) => a + b, 0);
  return pueden[Math.max(0, pesos.findIndex(p => (n -= p) < 0))];
}

// ---------- Nivel ----------

/** Dos melodías bien leídas seguidas suben el nivel; una que cuesta mucho lo baja, sin castigo. */
export function anotarLectura(puntaje: number, nivel: number, conTapa: boolean): 'sube' | 'baja' | undefined {
  d.hechas++;
  let que: 'sube' | 'baja' | undefined;
  if (conTapa) {
    if (puntaje >= 85 && d.tapa < 2) { d.tapa++; que = 'sube'; }
    else if (puntaje < 50 && d.tapa > 0) { d.tapa--; que = 'baja'; }
  } else if (nivel >= nivelLectura()) {
    d.nivel = nivelLectura();
    d.bien = puntaje >= 85 ? d.bien + 1 : 0;
    if (d.bien >= 2 && d.nivel < NIVELES_LECTURA) { d.nivel++; d.bien = 0; que = 'sube'; }
    else if (puntaje < 45 && d.nivel > 1) { d.nivel--; que = 'baja'; }
  }
  guarda();
  return que;
}

export const PASO_MIN = 0.5, PASO_MAX = 1.1;
export const pasoLectura = () => Math.min(PASO_MAX, Math.max(PASO_MIN, d.paso));
/** Un nivel más fácil que lo que se lee con calma: aquí lo nuevo es no detenerse. */
export const nivelSinParar = () => Math.max(1, nivelLectura() - 1);
/** Ajusta el pulso de la próxima. `parte`: compases seguidos, de 0 a 1. */
export function anotarSinParar(parte: number): 'sube' | 'baja' | undefined {
  d.hechas++;
  const antes = pasoLectura();
  d.paso = Math.round(Math.min(PASO_MAX, Math.max(PASO_MIN, antes + (parte >= 0.85 ? 0.05 : parte < 0.5 ? -0.1 : 0))) * 100) / 100;
  guarda();
  return d.paso > antes ? 'sube' : d.paso < antes ? 'baja' : undefined;
}

// ---------- Melodías nuevas ----------

export const QUE_TRAE = ['', 'Mano derecha, de a pasos', 'Con saltos chicos', 'La mano izquierda', 'Las manos por turnos', 'Corcheas y más teclas', 'Las dos manos juntas', 'En otra tonalidad', 'De todo un poco'];
const LETRAS = { b: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], s: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] };
const MAYOR = [0, 2, 4, 5, 7, 9, 11];

/** Una melodía que nadie ha oído, en el formato de las lecciones. */
export function inventarMelodia(nivel: number, azar = Math.random) {
  const de = <T>(x: T[]) => x[Math.floor(azar() * x.length)];
  const tonica = nivel === 7 ? de([7, 5]) : nivel >= 8 ? de([7, 5, 2, 10]) : 0;
  const letras = tonica === 5 || tonica === 10 ? LETRAS.b : LETRAS.s;
  const raiz = [0, 60 + tonica - (tonica > 7 ? 12 : 0)];
  raiz[2] = raiz[1] - 12;
  const tono = (mano: number, g: number) => raiz[mano] + 12 * Math.floor(g / 7) + MAYOR[((g % 7) + 7) % 7];
  const escribe = (t: number) => letras[t % 12] + (Math.floor(t / 12) - 1);
  const tres = nivel >= 2 && azar() < 0.3;
  const pulsos = tres ? 3 : 4, cuantos = nivel >= 4 ? 8 : 4;
  const ritmos: number[][] = tres ? [[1, 1, 1], [2, 1], [1, 1, 1]] : [[1, 1, 1, 1], [2, 2], [1, 1, 2]];
  if (nivel >= 2) ritmos.push(...(tres ? [[1, 2]] : [[2, 1, 1], [3, 1]]));
  if (nivel >= 5) ritmos.push(...(tres ? [[0.5, 0.5, 1, 1], [1, 0.5, 0.5, 1]] : [[0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 2], [1, 1, 0.5, 0.5, 1]]));
  if (nivel >= 8) ritmos.push(...(tres ? [[1.5, 0.5, 1]] : [[1.5, 0.5, 1, 1], [1.5, 0.5, 2]]));
  const [bajo, alto] = nivel >= 5 ? [-1, 7] : [0, 4];
  const saltos = nivel === 1 ? [1, 1, 1, 1, 0] : nivel < 5 ? [1, 1, 1, 2, 2, 0] : [1, 1, 1, 1, 2, 2, 3, 4, 0];
  const canta = nivel === 3 ? 2 : nivel === 5 && azar() < 0.3 ? 2 : 1;
  const lineas = ['', '', ''];
  let grado = de([0, 2, 4]), rumbo = azar() < 0.5 ? 1 : -1;
  for (let k = 0; k < cuantos; k++) {
    const ultimo = k === cuantos - 1;
    const mano = nivel === 4 ? (Math.floor(k / 2) % 2 ? 2 : 1) : canta;
    const ritmo = ultimo ? [pulsos] : de(ritmos);
    let primero = grado;
    const compas = ritmo.map((dur, i) => {
      if (ultimo) grado = grado > 4 ? 7 : 0;
      else if (k || i) {
        // Una melodía suele seguir hacia donde iba.
        if (azar() < 0.35) rumbo = -rumbo;
        const s = de(saltos);
        if (grado + s * rumbo > alto || grado + s * rumbo < bajo) rumbo = -rumbo;
        grado += s * rumbo;
        // La penúltima queda junto a la tónica, para que el final se sienta final.
        if (k === cuantos - 2 && i === ritmo.length - 1) grado = grado > 4 ? 6 : 1;
      }
      if (!i) primero = grado;
      return `${escribe(tono(mano, grado))}:${dur}`;
    });
    lineas[mano] += `${compas.join(' ')} | `;
    const otra = 3 - mano;
    if (nivel === 4) lineas[otra] += `-:${pulsos} | `;
    if (nivel === 6 || nivel >= 7) {
      const g = ((primero % 7) + 7) % 7, base = ultimo || !k || [0, 2, 4].includes(g) ? 0 : [3, 5].includes(g) ? 3 : 4;
      lineas[otra] += nivel >= 8 && !ultimo ? (tres ? `${escribe(tono(2, base))}:1 ${escribe(tono(2, base === 4 ? 1 : base + 2))}:2 | ` : `${escribe(tono(2, base))}:2 ${escribe(tono(2, base === 0 ? 4 : base === 4 ? 1 : 5))}:2 | `) : `${escribe(tono(2, base))}:${pulsos} | `;
    }
  }
  return [`bpm=${nivel >= 5 ? 76 : 70}`, `pulsos=${pulsos}`, `posD=${escribe(raiz[1])}`, `posI=${escribe(raiz[2])}`, ...(lineas[1] ? [`D: ${lineas[1]}`] : []), ...(lineas[2] ? [`I: ${lineas[2]}`] : [])].join('\n');
}
