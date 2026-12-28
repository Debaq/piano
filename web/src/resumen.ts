// Resumen de los últimos siete días de una persona: cuánto practicó, qué logró y qué le cuesta.
import { LECCIONES, siguienteDe } from './camino';
import { estrellas, fechaHace, leerDeUsuario, type Apunte, type Usuario } from './guardado';
import { pasada } from './nivelacion';
import type { Dificil } from './repaso';
import { conCifra } from './teclado';


export interface Resumen {
  dias: { letra: string; minutos: number; meta: boolean }[];
  meta: number; minutos: number; practicados: number;
  /** Minutos de los siete días previos. */
  antes: number;
  logros: string[];
  cuesta: string[];
  sigue?: string;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const listar = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} y ${x.at(-1)}`);
/** «A, B, C y 4 más». */
const algunos = (x: string[], n = 3) => listar(x.length > n ? [...x.slice(0, n), `${x.length - n} más`] : x);

export function resumenDe(u: Usuario): Resumen {
  const leer = <T>(clave: string, base: T) => leerDeUsuario(u, clave, base);
  const segundos = leer<Record<string, number>>('dias', {});
  const metas = leer<string[]>('metas', []);
  const fechas = Array.from({ length: 7 }, (_, i) => fechaHace(6 - i));
  const suma = (desde: number) => Math.round(Array.from({ length: 7 }, (_, i) => segundos[fechaHace(desde + i)] ?? 0).reduce((a, b) => a + b) / 60);
  const semana = leer<Apunte[]>('diario', []).filter(a => fechas.includes(a.fecha));

  // Varios días con lo mismo: vale desde donde partió hasta lo mejor que llegó.
  const juntos = new Map<string, Apunte>();
  for (const a of semana) {
    const k = `${a.tipo}:${a.id}`;
    const j = juntos.get(k);
    juntos.set(k, j ? { ...j, antes: Math.min(j.antes, a.antes), ahora: Math.max(j.ahora, a.ahora) } : a);
  }
  const de = (tipo: Apunte['tipo']) => [...juntos.values()].filter(a => a.tipo === tipo);
  const nombreDe = (a: Apunte) => { const l = LECCIONES.find(x => x.id === a.id); return l ? (l.cancion ? l.nombre : conCifra(l.nombre)) : a.nombre; };

  const nuevas = de('leccion').filter(a => a.antes < 50 && a.ahora >= 50);
  const mejoradas = de('leccion').filter(a => a.antes >= 50 && estrellas(a.ahora) > estrellas(a.antes));
  const conEstrella = de('cancion').filter(a => a.ahora > a.antes);
  const tocadas = de('cancion').filter(a => a.ahora <= a.antes);
  const superados = semana.filter(a => a.tipo === 'repaso').reduce((n, a) => n + a.ahora, 0);
  const retos = semana.filter(a => a.tipo === 'reto').length;
  const logros = [
    nuevas.length && `${plural(nuevas.length, 'lección nueva', 'lecciones nuevas')}: ${algunos(nuevas.map(nombreDe))}`,
    mejoradas.length && `Más estrellas en ${algunos(mejoradas.map(nombreDe))}`,
    ...conEstrella.slice(0, 3).map(a => `${a.nombre}: ${a.antes ? `de ${a.antes} a ${a.ahora} ★` : `${a.ahora} ★`}`),
    conEstrella.length > 3 && `Estrellas en ${plural(conEstrella.length - 3, 'canción más', 'canciones más')}`,
    tocadas.length && `Practicó ${algunos(tocadas.map(a => a.nombre))}`,
    superados && `${plural(superados, 'compás difícil superado', 'compases difíciles superados')}`,
    retos && `${plural(retos, 'reto del día completo', 'retos del día completos')}`,
  ].filter((x): x is string => !!x);

  const cuesta = Object.values(leer<Record<string, Dificil>>('repaso', {}))
    .map(d => ({ nombre: d.nombre, peso: Math.max(...Object.values(d.compases).map(c => c[0])), en: Object.entries(d.compases).filter(([, c]) => c[0] > 1).map(([k]) => Number(k) + 1).sort((a, b) => a - b) }))
    .filter(d => d.en.length).sort((a, b) => b.peso - a.peso).slice(0, 3)
    .map(d => `${d.nombre}: ${d.en.length === 1 ? 'compás' : 'compases'} ${algunos(d.en.map(String), 4)}`);
  const sabida = leer<{ etapa?: number }>('nivelacion', {}).etapa ?? 0;
  const l = siguienteDe(x => pasada(x, sabida, leer(`leccion:${x.id}`, -1)), leer<{ nivel?: string }>('ajustes', {}).nivel);

  return {
    dias: fechas.map((f, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return { letra: i === 6 ? 'Hoy' : 'DLMMJVS'[d.getDay()], minutos: (segundos[f] ?? 0) / 60, meta: metas.includes(f) };
    }),
    meta: leer<{ meta?: number }>('ajustes', {}).meta ?? 10,
    minutos: suma(0), antes: suma(7),
    practicados: fechas.filter(f => (segundos[f] ?? 0) >= 60).length,
    logros, cuesta, sigue: l && (l.cancion ? l.nombre : conCifra(l.nombre)),
  };
}

export const titular = (r: Resumen) => (r.minutos ? `${plural(r.minutos, 'minuto', 'minutos')} en ${plural(Math.max(1, r.practicados), 'día', 'días')}` : 'Todavía sin práctica');
export function comparar(r: Resumen) {
  if (!r.antes || !r.minutos) return '';
  const d = r.minutos - r.antes;
  return d ? `${plural(Math.abs(d), 'minuto', 'minutos')} ${d > 0 ? 'más' : 'menos'} que los siete días anteriores.` : 'Lo mismo que los siete días anteriores.';
}

/** Para mandarlo por mensaje. */
export function enTexto(nombre: string, r: Resumen) {
  const parte = (t: string, x: string[]) => (x.length ? ['', t, ...x.map(l => `• ${l}`)] : []);
  return [`Semana de piano${nombre ? ` de ${nombre}` : ''}: ${titular(r).toLowerCase()}.`, comparar(r), ...parte('Logros', r.logros), ...parte('Por repasar', r.cuesta), ...(r.sigue ? ['', `Lo que sigue: ${r.sigue}`] : [])]
    .filter((l, i) => l || i > 1).join('\n');
}
