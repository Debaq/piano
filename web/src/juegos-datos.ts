// Marcas de los juegos, las teclas que dan y las sorpresas. Todo suma: no hay nada que perder por no entrar.
import { clavesDe, guardar, hoy, leer, usuario } from './guardado';
import { QUIENES, type Quien } from './elenco';

export type Juego = 'concierto' | 'atrapa' | 'eco' | 'memorice' | 'cuerda';
export const LISTA: Juego[] = ['concierto', 'atrapa', 'eco', 'memorice', 'cuerda'];
export type Sorpresa = { de: Quien; juego: Juego } | { de: Quien; blancas: number; negras: number; regalo?: string };

interface Datos {
  /** Lo mejor de cada juego; en Concierto, por canción. El Memorice guarda los turnos en negativo: menos es mejor. */
  marcas: Record<string, number>;
  veces: Record<string, number>;
  /** Teclas ganadas cada día, en juegos y regalos. */
  blancas: Record<string, number>; negras: Record<string, number>;
  dia: { fecha: string; hechos: string[]; sorpresas: number; invitado?: Juego };
  vueltas: number;
  pendiente?: Sorpresa;
  /** Regalos de una sola vez que ya recibió. */
  regalos: string[];
}
const d: Datos = { marcas: {}, veces: {}, blancas: {}, negras: {}, dia: { fecha: '', hechos: [], sorpresas: 0 }, vueltas: 0, regalos: [], ...leer<Partial<Datos>>('juegos', {}) };
const guarda = () => guardar('juegos', d);
const deHoy = () => (d.dia.fecha === hoy() ? d.dia : (d.dia = { fecha: hoy(), hechos: [], sorpresas: 0 }));
const suma = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0);

export const POR_JUEGO = 5;
export const teclasDeJuegos = () => ({ blancas: suma(d.blancas), negras: suma(d.negras) });
export const marca = (clave: string): number | undefined => d.marcas[clave];
export const vecesJugado = () => suma(d.veces);
export const conciertos = () => Object.keys(d.marcas).filter(k => k.startsWith('concierto:')).length;
export const yaDio = (j: Juego) => deHoy().hechos.includes(j);
export const da = (j: Juego) => (yaDio(j) ? 0 : deHoy().invitado === j ? 2 * POR_JUEGO : POR_JUEGO);
const pagar = (blancas: number, negras = 0) => {
  if (blancas) d.blancas[hoy()] = (d.blancas[hoy()] ?? 0) + blancas;
  if (negras) d.negras[hoy()] = (d.negras[hoy()] ?? 0) + negras;
};

/** La primera lectura del día, en la Sala de lectura, también da. */
export const leyoHoy = () => deHoy().hechos.includes('lectura');
export function pagarLectura() {
  if (leyoHoy()) return;
  deHoy().hechos.push('lectura');
  pagar(POR_JUEGO);
  guarda();
}

/** Anota una partida. Devuelve si superó una marca que ya tenía. */
export function anotarJuego(j: Juego, clave: string, valor: number) {
  const antes = d.marcas[clave];
  if (antes === undefined || valor > antes) d.marcas[clave] = valor;
  d.veces[j] = (d.veces[j] ?? 0) + 1;
  pagar(da(j));
  if (!yaDio(j)) deHoy().hechos.push(j);
  guarda();
  return antes !== undefined && valor > antes;
}

// ---------- Sorpresas ----------

const AL_DIA = 2;
export const pendiente = () => d.pendiente;
/** Al terminar algo de música: a veces alguien deja una sorpresa, y a la tercera vuelta sin nada, seguro. */
export function quizasSorpresa(azar = Math.random) {
  d.vueltas++;
  if (!d.pendiente && deHoy().sorpresas < AL_DIA && (azar() < 0.35 || d.vueltas >= 3)) {
    const de = QUIENES[Math.floor(azar() * QUIENES.length)];
    const libres = LISTA.filter(j => !yaDio(j)).sort((a, b) => (d.veces[a] ?? 0) - (d.veces[b] ?? 0));
    const negra = azar() < 0.12;
    d.pendiente = libres.length && azar() < 0.45 ? { de, juego: libres[0] } : { de, blancas: negra ? 0 : 10 + 5 * Math.floor(azar() * 4), negras: negra ? 1 : 0 };
    deHoy().sorpresas++;
    d.vueltas = 0;
  }
  guarda();
}
const REGALO = 'diciembre-2026';
/** 200 teclas, una vez, para quien ya usaba la app. Si hay otra caja esperando, llega después. */
export function dejarRegalo() {
  if (d.regalos.includes(REGALO)) return;
  if (!clavesDe(usuario).some(k => /^(dias|leccion:|ruta:|mejor:|juegos$|lectura$|gramola$)/.test(k))) d.regalos.push(REGALO);
  else if (!d.pendiente) d.pendiente = { de: 'cola', blancas: 200, negras: 0, regalo: REGALO };
  else return;
  guarda();
}
export function abrirSorpresa() {
  const s = d.pendiente;
  if (!s) return;
  d.pendiente = undefined;
  if ('juego' in s) deHoy().invitado = s.juego;
  else {
    pagar(s.blancas, s.negras);
    if (s.regalo) d.regalos.push(s.regalo);
  }
  guarda();
  dejarRegalo();
  return s;
}
