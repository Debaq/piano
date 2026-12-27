// Un texto largo repartido en cuadros que caben en un QR cada uno, y cómo se vuelve a armar.
// Cada cuadro: «PQ», versión, suma del total (4 bytes), cuántos son (2), cuál es (2) y su pedazo.
const CABEZA = 11, VERSION = 1;
/** Con esto el QR queda de 69 puntos por lado: se lee bien en la pantalla de un teléfono, aun con ruido. */
const PEDAZO = 400;
const CUADROS_MAX = 400;

export const puedeCuadros = 'CompressionStream' in window && 'DecompressionStream' in window;

const pasarPor = async (b: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());

function suma(b: Uint8Array) {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); }
  return ~c >>> 0;
}

export async function repartir(texto: string): Promise<Uint8Array[]> {
  const todo = await pasarPor(new TextEncoder().encode(texto), new CompressionStream('deflate-raw'));
  const n = Math.ceil(todo.length / PEDAZO), id = suma(todo);
  if (n > CUADROS_MAX) throw new Error('Es demasiado para pasarlo con la cámara. Usa «Guardar copia».');
  const largo = Math.ceil(todo.length / n);
  return Array.from({ length: n }, (_, i) => {
    const pedazo = todo.subarray(i * largo, (i + 1) * largo), c = new Uint8Array(CABEZA + pedazo.length), v = new DataView(c.buffer);
    c.set([0x50, 0x51, VERSION]);
    v.setUint32(3, id); v.setUint16(7, n); v.setUint16(9, i);
    c.set(pedazo, CABEZA);
    return c;
  });
}

/** Junta los cuadros en el orden en que se vean. */
export class Junta {
  total = 0;
  private id = -1;
  private pedazos = new Map<number, Uint8Array>();
  get van() { return this.pedazos.size; }
  get completo() { return this.total > 0 && this.van === this.total; }

  /** `ajeno`: ese QR no es de la app. */
  ver(c: Uint8Array): 'nuevo' | 'repetido' | 'ajeno' {
    if (c.length <= CABEZA || c[0] !== 0x50 || c[1] !== 0x51) return 'ajeno';
    if (c[2] !== VERSION) throw new Error('El otro aparato tiene otra versión de la app. Actualiza los dos y prueba otra vez.');
    const v = new DataView(c.buffer, c.byteOffset), id = v.getUint32(3), n = v.getUint16(7), i = v.getUint16(9);
    if (!n || n > CUADROS_MAX || i >= n) return 'ajeno';
    // En el otro aparato partieron de nuevo, con otra persona.
    if (id !== this.id || n !== this.total) { this.id = id; this.total = n; this.pedazos.clear(); }
    if (this.pedazos.has(i)) return 'repetido';
    this.pedazos.set(i, c.slice(CABEZA));
    return 'nuevo';
  }

  /** El texto, o nada si algo se leyó mal: ahí se parte de cero. */
  async texto(): Promise<string | undefined> {
    const todo = new Uint8Array([...this.pedazos.values()].reduce((s, p) => s + p.length, 0));
    let en = 0;
    for (let i = 0; i < this.total; i++) { const p = this.pedazos.get(i)!; todo.set(p, en); en += p.length; }
    if (suma(todo) === this.id) return new TextDecoder().decode(await pasarPor(todo, new DecompressionStream('deflate-raw')));
    this.total = 0;
    this.pedazos.clear();
    return undefined;
  }
}
