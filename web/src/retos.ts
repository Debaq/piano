// Reto del día: tres actividades cortas, iguales durante todo el día y distintas mañana.
import type { Actividad } from './actividades';
import { LECCIONES } from './camino';
import { masDificil, type Repaso } from './repaso';
import { aMedida } from './lectura';
import { ajustes, apuntar, guardar, hoy, leer, mejorLeccion } from './guardado';

export interface Reto { nombre: string; act: Actividad }

/** De más simple a más exigente; cada nivel suma lo anterior. */
const DEDOS = [
  ['1 2 3 4 5 4 3 2 1', '1 3 2 4 3 5 4 2 1', '1 5 2 4 3 3 4 2 5 1', '5 4 3 2 1 2 3 4 5', '2 4 3 5 4 2 3 1', '1 2 1 3 1 4 1 5'],
  ['1= 2 3 4 5 4 3 2', '5= 1 2 3 4 3 2 1', '3 4 3 5 4 5 3 4', '1 4 2 5 3 5 2 4 1'],
  ['3= 1 2 4 5 4 2 1', '2= 3 4 5 4 3 4 5', '1= 4 5 4 3 4 5 3 5', '4 5 4 5 3 4 3 4 2 3'],
];
const COMPASES = [['nnnn', 'nnns', 'nsnn', 'nnb', 'bnn', 'nsns', 'bb'], ['nccnn', 'ccnccn', 'ccccnn', 'nnccs', 'bccn', 'snccn'], ['pcnn', 'cncnn', 'nddddnn', 'ccddddnn', 'pcb', 'nccpc']];
const LECTURA = [[60, 62, 64, 65, 67], [48, 50, 52, 53, 55, 60, 62, 64, 65, 67, 69, 71, 72], [43, 45, 47, 48, 50, 52, 53, 55, 57, 60, 62, 64, 65, 66, 67, 69, 71, 72, 74, 76, 77, 79]];
const DICTADO = [{ teclas: [60, 62, 64, 65, 67], largo: 2, salto: 2 }, { teclas: [60, 62, 64, 65, 67], largo: 3, salto: 2 }, { teclas: [60, 62, 64, 65, 67, 69, 71], largo: 4, salto: 3 }];
const TEMPOS: [string, number][] = [['Andante', 76], ['Moderato', 100], ['Adagio', 60], ['Allegro', 126], ['Allegretto', 112]];

/** Azar que depende solo de la fecha. */
function azarDe(texto: string) {
  let s = [...texto].reduce((a, x) => Math.imul(a ^ x.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return (n: number) => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0; return ((s ^ (s >>> 13)) >>> 0) % n; };
}

export function retosDe(fecha: string): Reto[] {
  const azar = azarDe(fecha);
  const pasadas = LECCIONES.filter(l => mejorLeccion(l.id) >= 50).length;
  const nivel = Math.max(ajustes.nivel === 'lee' ? 2 : ajustes.nivel === 'algo' ? 1 : 0, Math.min(2, Math.floor(pasadas / 18)));
  const sacar = <T>(de: T[], n: number) => { const quedan = [...de]; return Array.from({ length: n }, () => quedan.splice(azar(quedan.length), 1)[0]); };
  const hasta = <T>(grupos: T[][]) => grupos.slice(0, nivel + 1).flat();
  const mano = azar(2) ? 1 : 2;
  const canta = () => {
    const escala = [60, 62, 64, 65, 67];
    let i = 0;
    return Array.from({ length: 5 }, (_, k) => { if (k) { const d = (azar(2) + 1) * (azar(2) ? 1 : -1); i = i + d < 0 || i + d > 4 ? i - d : i + d; } return escala[Math.max(0, Math.min(4, i))]; });
  };
  return [
    { nombre: mano === 1 ? 'Dedos, derecha' : 'Dedos, izquierda', act: { tipo: 'dedos', mano, series: sacar(hasta(DEDOS), 3) } },
    azar(3) ? { nombre: 'Ritmo', act: { tipo: 'palmas', ritmo: sacar(hasta(COMPASES), 4).join(' '), compas: 4, bpm: 72 + 4 * azar(4) } }
      : { nombre: 'Tempo', act: { tipo: 'tempo', tempos: sacar(TEMPOS.slice(0, 3 + nivel), 1) } },
    [{ nombre: 'Canta', act: { tipo: 'voz', notas: canta(), ayuda: nivel < 2, exige: nivel as 0 | 1 | 2 } } as const, { nombre: 'Oído', act: { tipo: 'dictado', ...DICTADO[nivel], cuantas: 5 } } as const][azar(3)] ?? [{ nombre: 'Distancias', act: aMedida('distancia') }, { nombre: 'Escribe', act: aMedida('escribir') }][azar(4)] ?? { nombre: 'Lee', act: { tipo: 'leer', notas: LECTURA[nivel], cuantas: 8 } },
  ];
}

// ---------- Avance ----------

interface Avance { fecha: string; hechos: boolean[]; completos: number; repaso?: Repaso }
const avance = leer<Avance>('retos', { fecha: '', hechos: [], completos: 0 });
const completo = () => avance.hechos.length > 0 && Array.from({ length: avance.repaso ? 4 : 3 }, (_, i) => avance.hechos[i]).every(Boolean);
/** El cuarto paso: lo que más cuesta. Se elige una vez al día, para que no cambie mientras se practica. */
export function repasoDeHoy() {
  if (avance.fecha !== hoy()) Object.assign(avance, { fecha: hoy(), hechos: [], repaso: undefined });
  if (!avance.repaso && !completo()) {
    avance.repaso = masDificil();
    if (avance.repaso) guardar('retos', avance);
  }
  return avance.repaso;
}
export function quitarRepaso(id: string) {
  if (avance.repaso?.id !== id) return;
  avance.repaso = undefined;
  guardar('retos', avance);
}
export const retoHecho = (i: number) => avance.fecha === hoy() && !!avance.hechos[i];
/** Días con el reto completo. Cada uno vale una estrella. */
export const retosCompletos = () => avance.completos;
/** `fecha` es la del reto que se abrió: pudo pasar la medianoche mientras lo hacía. */
export function anotarReto(i: number, puntaje: number, fecha: string) {
  if (puntaje < 50 || fecha !== hoy()) return;
  if (avance.fecha !== fecha) Object.assign(avance, { fecha, hechos: [], repaso: undefined });
  const antes = completo();
  avance.hechos[i] = true;
  if (!antes && completo()) { avance.completos++; apuntar('reto', 'reto', 'Reto del día', 0, 1); }
  guardar('retos', avance);
}
