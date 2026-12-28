// Copia de respaldo, en un archivo o por la cámara (traspaso.ts): personas, avance y canciones propias.
// Al restaurar se junta con lo que haya: queda lo mejor de cada lado y no se borra nada.
import { PRUEBAS } from './nivelacion';
import { claveDe, partes } from './versiones';
import {
  ES_MIA, agregarUsuario, ajustes, clavesDe, guardarAjustes, guardarDeUsuario, hoy, importadas, importar, leerDeUsuario, nombrar, soloEquipo, usuarios,
  type Apunte, type Usuario,
} from './guardado';
import { Motor } from './wasm/motor.js';

declare const VERSION: { hecha: number };
type Datos = Record<string, unknown>;
interface Persona { nombre: string; color: string; datos: Datos }
interface Cancion { id: string; nombre: string; midi: string }
export interface Respaldo { app: 'piano-debaq'; version: 1; fecha: string; /** Cuándo se hizo la app que la creó. */ hecha: number; piano: Datos; personas: Persona[]; canciones: Cancion[] }

const aTexto = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};
const aBytes = (t: string) => Uint8Array.from(atob(t), c => c.charCodeAt(0));

/** Texto plano: es lo que todos los teléfonos dejan mandar por mensaje. */
export async function crearRespaldo(quienes: Usuario[] = usuarios, conCanciones = true): Promise<File> {
  const r: Respaldo = {
    app: 'piano-debaq', version: 1, fecha: hoy(), hecha: VERSION.hecha,
    piano: { grave: ajustes.grave, agudo: ajustes.agudo, pianoElegido: ajustes.pianoElegido },
    personas: quienes.map(u => ({ nombre: u.nombre, color: u.color, datos: Object.fromEntries(clavesDe(u).map(k => [k, leerDeUsuario<unknown>(u, k, null)])) })),
    canciones: (conCanciones ? await importadas() : []).map(c => ({ id: c.id, nombre: c.nombre, midi: aTexto(c.bytes) })),
  };
  return new File([JSON.stringify(r)], `respaldo-piano-${r.fecha}.txt`, { type: 'text/plain' });
}

// ---------- Leer: el archivo pudo dañarse o ser otro ----------

const FECHA = /^\d{4}-\d{1,2}-\d{1,2}$/;
const objeto = (v: unknown): Datos => (v && typeof v === 'object' && !Array.isArray(v) ? v as Datos : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const numero = (v: unknown, tope: number, base = -1) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(tope, v) : base);
const textos = (v: unknown) => lista(v).filter((x): x is string => typeof x === 'string');

export async function leerRespaldo(f: File): Promise<Respaldo> {
  let r: Datos = {};
  try { r = objeto(JSON.parse(await f.text())); } catch { /* se avisa abajo */ }
  if (r.app !== 'piano-debaq') throw new Error('Ese archivo no es una copia de respaldo de esta app.');
  if (r.version !== 1) throw new Error('Esa copia es de una versión más nueva. Actualiza la app y prueba otra vez.');
  const personas = lista(r.personas).map(objeto).map(p => ({
    nombre: typeof p.nombre === 'string' ? p.nombre.slice(0, 20) : '',
    color: typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#d8431f',
    datos: Object.fromEntries(Object.entries(objeto(p.datos)).filter(([k]) => ES_MIA.test(k))),
  }));
  if (!personas.length) throw new Error('La copia está vacía o dañada.');
  const canciones = lista(r.canciones).map(objeto).filter((c): c is Datos & Cancion => typeof c.id === 'string' && /^[\w-]{8,64}$/.test(c.id) && typeof c.nombre === 'string' && typeof c.midi === 'string');
  return { app: 'piano-debaq', version: 1, fecha: typeof r.fecha === 'string' && FECHA.test(r.fecha) ? r.fecha : '', hecha: numero(r.hecha, 1e11, 0), piano: objeto(r.piano), personas, canciones };
}

/** La copia viene de una app más nueva: puede traer cosas que esta no conoce y dejaría fuera. */
export const esMasNueva = (r: Respaldo) => r.hecha > VERSION.hecha;

// ---------- Juntar ----------

const maximos = (a: unknown, b: unknown, tope: number, vale: (k: string) => boolean) => {
  const r: Record<string, number> = {};
  for (const x of [objeto(a), objeto(b)]) for (const [k, v] of Object.entries(x)) if (vale(k) && numero(v, tope) >= 0) r[k] = Math.max(r[k] ?? 0, numero(v, tope));
  return r;
};
const union = (a: unknown, b: unknown) => [...new Set([...textos(a), ...textos(b)])];

const dificiles = (v: unknown) => Object.fromEntries(Object.entries(objeto(v)).flatMap(([id, d]) => {
  const { nombre, compases } = objeto(d);
  const buenos = Object.entries(objeto(compases)).filter(([k, c]) => /^\d{1,5}$/.test(k) && lista(c).length === 2 && lista(c).every(n => numero(n, 9, 0) > 0))
    .map(([k, c]) => [k, [numero(lista(c)[0], 9), numero(lista(c)[1], 3)]]);
  return typeof nombre === 'string' && buenos.length ? [[id, { nombre, compases: Object.fromEntries(buenos) }]] : [];
}));

function diario(a: unknown, b: unknown) {
  const r = new Map<string, Apunte>();
  for (const x of [...lista(a), ...lista(b)].map(objeto) as unknown as Apunte[]) {
    if (!FECHA.test(x.fecha) || !['leccion', 'cancion', 'repaso', 'reto'].includes(x.tipo) || typeof x.id !== 'string' || typeof x.nombre !== 'string') continue;
    const [antes, ahora] = [numero(x.antes, 100), numero(x.ahora, 1000)];
    const k = `${x.fecha} ${x.tipo} ${x.id}`;
    const y = r.get(k);
    r.set(k, { fecha: x.fecha, tipo: x.tipo, id: x.id, nombre: x.nombre, antes: Math.min(antes, y?.antes ?? antes), ahora: Math.max(ahora, y?.ahora ?? ahora) });
  }
  return [...r.values()];
}

function retos(a: unknown, b: unknown) {
  const [x, y] = [a, b].map(objeto).map(o => ({
    fecha: typeof o.fecha === 'string' && FECHA.test(o.fecha) ? o.fecha : '', hechos: lista(o.hechos).map(Boolean), completos: Math.max(0, Math.floor(numero(o.completos, 1e5, 0))),
  }));
  const orden = (f: string) => f.split('-').reduce((n, p) => n * 100 + Number(p), 0);
  const { fecha, hechos } = orden(y.fecha) > orden(x.fecha) || (y.fecha === x.fecha && y.hechos.filter(Boolean).length > x.hechos.filter(Boolean).length) ? y : x;
  return { fecha, hechos, completos: Math.max(x.completos, y.completos) };
}

/** Lo de aquí (`a`) con lo del archivo (`b`). */
function juntar(clave: string, a: unknown, b: unknown): unknown {
  switch (clave.split(':')[0]) {
    case 'leccion': case 'mejor': return Math.max(numero(a, 100), numero(b, 100));
    case 'marca': return Math.max(numero(a, 2000, 0), numero(b, 2000, 0));
    case 'ruta': return maximos(a, b, 100, () => true);
    case 'dias': return maximos(a, b, 86_400, k => FECHA.test(k));
    case 'medias': return a ?? maximos(undefined, b, 1e4, k => /^[a-z0-9-]{2,60}$/.test(k));
    case 'nivelacion': {
      const [x, y] = [objeto(a), objeto(b)], mayor = (k: string, tope: number) => Math.max(0, Math.floor(Math.max(numero(x[k], tope), numero(y[k], tope))));
      return { etapa: mayor('etapa', PRUEBAS.length), blancas: mayor('blancas', PRUEBAS.reduce((n, p) => n + p.blancas, 0)), negras: mayor('negras', PRUEBAS.reduce((n, p) => n + p.negras, 0)) };
    }
    case 'metas': return union(a, b).filter(f => FECHA.test(f));
    case 'medallas': case 'abiertas': case 'escenas': case 'laminas': case 'glosario': case 'compras': case 'saltadas': return union(a, b);
    case 'manos': return a ?? lista(b).filter(n => Number.isInteger(n) && (n as number) >= 0);
    case 'diario': return diario(a, b);
    case 'repaso': return { ...dificiles(b), ...dificiles(a) };
    case 'retos': return retos(a, b);
    case 'lectura': {
      const [x, y] = [objeto(a), objeto(b)];
      const notas: Record<string, [number, number]> = {};
      // De cada nota vale lo de quien la haya visto más.
      for (const o of [y, x]) for (const [k, v] of Object.entries(objeto(o.notas))) {
        const [p, n] = lista(v).map(z => numero(z, 1e6));
        if (/^(sol|fa):\d{2,3}$/.test(k) && p >= 0 && p <= 1 && n > 0 && n >= (notas[k]?.[1] ?? 0)) notas[k] = [p, n];
      }
      const mayor = (k: string, tope: number) => Math.max(0, Math.floor(Math.max(numero(x[k], tope), numero(y[k], tope))));
      return { notas, nivel: mayor('nivel', 8), tapa: mayor('tapa', 2), hechas: mayor('hechas', 1e5), bien: 0, paso: Math.min(1.1, Math.max(0.5, numero(x.paso, 1.1, 0), numero(y.paso, 1.1, 0)) || 0.7) };
    }
    case 'juegos': {
      const [x, y] = [objeto(a), objeto(b)];
      const marcas: Record<string, number> = {};
      for (const o of [x, y]) for (const [k, v] of Object.entries(objeto(o.marcas))) if (/^[a-z0-9:-]{2,60}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7) marcas[k] = Math.max(marcas[k] ?? -Infinity, v);
      const deFecha = (k: 'blancas' | 'negras', tope: number) => maximos(x[k], y[k], tope, f => FECHA.test(f));
      return { marcas, veces: maximos(x.veces, y.veces, 1e5, k => /^[a-z]{2,20}$/.test(k)), regalos: union(x.regalos, y.regalos), blancas: deFecha('blancas', 500), negras: deFecha('negras', 2), ...(x.dia ? { dia: x.dia, vueltas: x.vueltas, pendiente: x.pendiente } : {}) };
    }
    case 'gramola': {
      const [x, y] = [objeto(a), objeto(b)];
      const sacadas = union(x.sacadas, y.sacadas);
      return { sacadas, negros: Math.min(sacadas.length, Math.max(0, numero(x.negros, 999, 0), numero(y.negros, 999, 0))), seguidas: Math.max(0, numero(x.seguidas, 9, 0), numero(y.seguidas, 9, 0)) };
    }
    case 'puesto': return a ?? Object.fromEntries(Object.entries(objeto(b)).filter(([k, v]) => ['avatar', 'marco', 'teclas', 'confeti', 'piel', 'efecto', 'fondo', 'sonido', 'metronomo', 'color', 'titulo', 'companero'].includes(k) && typeof v === 'string' && /^[a-z0-9-]{3,40}$/.test(v)));
    // Lo elegido en este aparato manda; en una persona nueva, lo que traía.
    case 'ajustes': return a ?? Object.fromEntries(Object.entries(objeto(b)).filter(([k, v]) => k in ajustes && !(k in soloEquipo(ajustes)) && typeof v === typeof ajustes[k as keyof typeof ajustes]
      && (k !== 'nivel' || ['', 'cero', 'algo', 'lee'].includes(v as string)) && (k !== 'meta' || (numero(v, 1e4) >= 5 && numero(v, 1e4) <= 30)) && (k !== 'vista' || v === 'partitura' || v === 'cascada')));
  }
}

const igual = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
/** Aparato recién estrenado: una sola persona, sin nombre ni práctica. */
const sinEstrenar = () => usuarios.length === 1 && !usuarios[0].nombre && !clavesDe(usuarios[0]).some(k => /^(dias|leccion:|ruta:|mejor:)/.test(k));

/** Con quién de aquí se junta cada persona del archivo; `undefined` si se agrega. */
export function parejas(r: Respaldo): (Usuario | undefined)[] {
  const libres = [...usuarios];
  const nueva = sinEstrenar();
  return r.personas.map((p, i) => {
    const k = nueva && i === 0 ? 0 : libres.findIndex(u => igual(u.nombre, p.nombre));
    return k < 0 ? undefined : libres.splice(k, 1)[0];
  });
}

/** Devuelve las canciones que no se pudieron abrir. Después hay que recargar la página. */
export async function restaurar(r: Respaldo): Promise<string[]> {
  const malas: string[] = [];
  const aqui = (await importadas()).map(c => ({ id: c.id, midi: aTexto(c.bytes) }));
  /** La misma canción cargada por separado en dos aparatos tiene dos nombres internos. */
  const otroId = new Map<string, string>();
  for (const c of r.canciones) {
    const misma = aqui.find(x => x.midi === c.midi);
    if (misma) { otroId.set(c.id, misma.id); continue; }
    if (aqui.some(x => x.id === c.id)) continue;
    let bytes: Uint8Array;
    try { bytes = aBytes(c.midi); Motor.desde_midi(bytes, 0).free(); } catch { malas.push(c.nombre); continue; }
    await importar({ id: c.id, nombre: c.nombre, bytes });
    aqui.push({ id: c.id, midi: c.midi });
  }
  /** Con su versión, si trae: «id~facil». */
  const id = (x: string) => { const [base, v] = partes(x); return claveDe(otroId.get(base) ?? base, v); };
  const conMisIds = (clave: string, v: unknown) => {
    if (clave === 'repaso') return Object.fromEntries(Object.entries(objeto(v)).map(([k, d]) => [id(k), d]));
    if (clave === 'diario') return lista(v).map(objeto).map(a => (typeof a.id === 'string' ? { ...a, id: id(a.id) } : a));
    return v;
  };

  if (!ajustes.pianoElegido && r.piano.pianoElegido === true) {
    const [grave, agudo] = [numero(r.piano.grave, 108), numero(r.piano.agudo, 108)];
    if (grave >= 21 && agudo - grave >= 12) { Object.assign(ajustes, { grave, agudo, pianoElegido: true }); guardarAjustes(); }
  }
  const destino = parejas(r);
  const estrena = sinEstrenar();
  r.personas.forEach((p, i) => {
    const u = destino[i] ?? agregarUsuario(p.nombre, p.color);
    if (estrena && i === 0) { u.color = p.color; nombrar(u, p.nombre); }
    const suya = !destino[i] || (estrena && i === 0);
    for (const [clave, v] of Object.entries(p.datos)) {
      const k = clave.replace(/^(ruta|manos|mejor):([^:]+)/, (_, t: string, x: string) => `${t}:${id(x)}`);
      const a = k === 'ajustes' && suya ? undefined : leerDeUsuario<unknown>(u, k, undefined);
      const junto = juntar(k, a, conMisIds(k, v));
      if (junto !== undefined) guardarDeUsuario(u, k, junto);
    }
  });
  return malas;
}
