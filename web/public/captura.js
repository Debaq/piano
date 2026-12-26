// Pasa el audio del micrófono a la app en bloques de 512 muestras.
class Captura extends AudioWorkletProcessor {
  bloque = new Float32Array(512);
  n = 0;
  process([entrada]) {
    for (const x of entrada[0] ?? []) {
      this.bloque[this.n++] = x;
      if (this.n === 512) {
        this.port.postMessage(this.bloque.slice());
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('captura', Captura);
