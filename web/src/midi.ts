export interface OyenteMidi {
  presionar(tono: number, fuerza: number): void;
  soltar(tono: number): void;
  /** Pedal derecho. */
  pedal(bajo: boolean): void;
  estado(texto: string, conectado: boolean): void;
}

/** Si hay un piano por cable ahora. */
export const cable = { conectado: false };
export const hayMidi = 'requestMIDIAccess' in navigator;

/** Una sola conexión: con dos, cada tecla llegaría dos veces. */
let pedido: Promise<MIDIAccess> | undefined;

export async function conectarMidi(o: OyenteMidi) {
  if (!hayMidi) return o.estado('Este navegador no recibe MIDI', false);
  let acceso: MIDIAccess;
  try {
    acceso = await (pedido ??= navigator.requestMIDIAccess());
  } catch {
    pedido = undefined;
    return o.estado('Falta el permiso MIDI', false);
  }
  const alMensaje = (e: MIDIMessageEvent) => {
    if (!e.data || e.data.length < 3) return;
    const [estado, tono, vel] = e.data;
    const tipo = estado & 0xf0;
    if (tipo === 0x90 && vel > 0) o.presionar(tono, vel / 127);
    else if (tipo === 0x80 || tipo === 0x90) o.soltar(tono);
    else if (tipo === 0xb0 && tono === 64) o.pedal(vel >= 64);
  };
  const revisar = () => {
    // "Midi Through" es un puerto virtual de Linux, no un piano.
    const pianos = [...acceso.inputs.values()].filter(e => e.state === 'connected' && !/midi through/i.test(e.name ?? ''));
    for (const p of pianos) p.onmidimessage = alMensaje;
    o.estado(pianos.length ? pianos.map(p => p.name).join(', ') : 'Sin piano conectado', pianos.length > 0);
  };
  acceso.onstatechange = revisar;
  revisar();
}
