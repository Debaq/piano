// Descarga y uso del Oído avanzado. El archivo queda guardado en el aparato y solo se baja si alguien lo activa.
import type { Pedido, Respuesta } from './oido-avanzado.worker';

const ARCHIVO = './oido-avanzado.bin';
const HUELLA = '42342236e00d1033f1ab1cc336974dc186e9fbaf657703377bc9afb23982a9a7';
const TAMANO = 13466488;
const CAJA = 'oido-avanzado';
/** Cada versión del archivo tiene su propia clave. */
const CLAVE = `${ARCHIVO}?${HUELLA.slice(0, 8)}`;
export const MEGAS = Math.round(TAMANO / 1e6);
/** Parte del tiempo que puede ocupar sin atrasarse. */
export const USO_MAXIMO = 0.8;

export const descargado = async () => !!(await caches.match(CLAVE, { cacheName: CAJA }).catch(() => undefined));
export const borrar = () => caches.delete(CAJA);

export async function descargar(avance: (parte: number) => void, senal: AbortSignal) {
  const r = await fetch(CLAVE, { signal: senal });
  if (!r.ok || !r.body) throw new Error(`Descarga: ${r.status}`);
  const datos = new Uint8Array(TAMANO);
  let n = 0;
  const lector = r.body.getReader();
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    if (n + value.length > TAMANO) throw new Error('Descarga: tamaño inesperado');
    datos.set(value, n);
    n += value.length;
    avance(n / TAMANO);
  }
  const huella = [...new Uint8Array(await crypto.subtle.digest('SHA-256', datos))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (huella !== HUELLA) throw new Error('Descarga: archivo incompleto');
  await borrar();
  await (await caches.open(CAJA)).put(CLAVE, new Response(datos));
  void navigator.storage?.persist?.().catch(() => false);
}

export interface Avanzado {
  /** Parte del tiempo que ocupa en este aparato: 1 es que apenas alcanza. */
  uso: number;
  nivel(): number;
  escuchar(audio: Float32Array, esperadas: Uint8Array): void;
  /** Segundos de audio que todavía no revisa. */
  atraso(): number;
  cerrar(): void;
}

/** Lo prepara, o falla si no está descargado o este navegador no puede. */
export async function preparar(frecuencia: number, oye: (notas: Uint8Array) => void): Promise<Avanzado> {
  const guardado = await caches.match(CLAVE, { cacheName: CAJA });
  if (!guardado) throw new Error('El Oído avanzado no está descargado');
  const pesos = await guardado.arrayBuffer();
  const hilo = new Worker(new URL('./oido-avanzado.worker.ts', import.meta.url), { type: 'module' });
  let nivel = 0, enviados = 0, revisados = 0;
  const pedir = (p: Pedido, pasa: Transferable[]) => hilo.postMessage(p, pasa);
  try {
    const uso = await new Promise<number>((listo, falla) => {
      const tope = setTimeout(() => falla(new Error('El Oído avanzado no respondió')), 20_000);
      hilo.onerror = () => falla(new Error('El Oído avanzado no pudo partir'));
      hilo.onmessage = ({ data }: MessageEvent<Respuesta>) => {
        clearTimeout(tope);
        if ('listo' in data) listo(data.uso); else falla(new Error('error' in data ? data.error : 'Respuesta inesperada'));
      };
      pedir({ pesos, frecuencia }, [pesos]);
    });
    hilo.onmessage = ({ data }: MessageEvent<Respuesta>) => {
      if (!('notas' in data)) return;
      revisados++;
      nivel = data.nivel;
      if (data.notas.length) oye(data.notas);
    };
    return {
      uso, nivel: () => nivel, atraso: () => ((enviados - revisados) * 512) / frecuencia, cerrar: () => hilo.terminate(),
      escuchar(audio, esperadas) { enviados++; pedir({ audio, esperadas }, [audio.buffer]); },
    };
  } catch (e) {
    hilo.terminate();
    throw e;
  }
}
