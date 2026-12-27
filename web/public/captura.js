// Pasa el audio del micrófono a la app en bloques de 512 muestras.

// Un aparato apurado pierde pedacitos de sonido (10 ms en Chrome), que llegan como ceros exactos.
// El chasquido confunde al Oído, así que se quitan y se unen los bordes. Un silencio más largo pasa tal cual.
const [CORTE, SILENCIO] = [0.001 * sampleRate, 0.05 * sampleRate];

class Captura extends AudioWorkletProcessor {
  bloque = new Float32Array(512);
  n = 0;
  ceros = SILENCIO;
  ultima = 0;
  /** Lo que falta para que el borde calce; se apaga en un par de milisegundos. */
  borde = 0;
  poner(x) {
    this.bloque[this.n++] = x;
    if (this.n === 512) {
      this.port.postMessage(this.bloque.slice());
      this.n = 0;
    }
  }
  process([entrada]) {
    for (const x of entrada[0] ?? []) {
      if (x === 0) {
        // Se guardan hasta saber si es un corte o un silencio.
        if (++this.ceros > SILENCIO) this.poner(0);
        else if (this.ceros + 1 > SILENCIO) for (let k = 0; k < this.ceros; k++) this.poner(0);
        continue;
      }
      if (this.ceros + 1 > SILENCIO) this.borde = 0;
      else if (this.ceros >= CORTE) this.borde = this.ultima - x;
      else for (let k = 0; k < this.ceros; k++) this.poner(0);
      this.ceros = 0;
      this.ultima = x + this.borde;
      this.borde *= 0.98;
      this.poner(this.ultima);
    }
    return true;
  }
}
registerProcessor('captura', Captura);
