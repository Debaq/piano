// El Oído avanzado corre aparte para que la pantalla no se trabe.
import iniciar, { OidoAvanzado } from './wasm/oido.js';

export type Pedido = { pesos: ArrayBuffer; frecuencia: number } | { audio: Float32Array; esperadas: Uint8Array };
export type Respuesta = { listo: true; uso: number } | { error: string } | { notas: Uint8Array; nivel: number };

const hilo = self as unknown as { postMessage(r: Respuesta): void; onmessage: (e: MessageEvent<Pedido>) => void };
let oido: OidoAvanzado | undefined;

hilo.onmessage = async ({ data }) => {
  if ('audio' in data) {
    // Siempre contesta: la app cuenta las respuestas para saber si voy atrasado.
    hilo.postMessage(oido ? { notas: oido.escuchar(data.audio, data.esperadas), nivel: oido.nivel() } : { notas: new Uint8Array(), nivel: 0 });
    return;
  }
  try {
    await iniciar();
    const pesos = new Uint8Array(data.pesos);
    // Dos segundos de ruido para saber qué parte del tiempo ocupa en este aparato. El primero solo entra en calor.
    const prueba = new OidoAvanzado(data.frecuencia, pesos);
    const segundo = Float32Array.from({ length: data.frecuencia }, () => Math.random() * 0.02 - 0.01);
    prueba.escuchar(segundo, new Uint8Array());
    const t = performance.now();
    prueba.escuchar(segundo, new Uint8Array());
    const uso = (performance.now() - t) / 1000;
    prueba.free();
    oido = new OidoAvanzado(data.frecuencia, pesos);
    hilo.postMessage({ listo: true, uso });
  } catch (e) {
    hilo.postMessage({ error: String(e) });
  }
};
