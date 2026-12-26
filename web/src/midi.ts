export interface OyenteMidi {
  presionar(tono: number, fuerza: number): void;
  soltar(tono: number): void;
  estado(texto: string, conectado: boolean): void;
}

export const hayMidi = 'requestMIDIAccess' in navigator;

export async function conectarMidi(o: OyenteMidi) {
  if (!hayMidi) return o.estado('Este navegador no recibe MIDI. Usa Chrome en Android o PC.', false);
  let acceso: MIDIAccess;
  try {
    acceso = await navigator.requestMIDIAccess();
  } catch {
    return o.estado('Falta el permiso MIDI. Actívalo en los ajustes del sitio.', false);
  }
  const alMensaje = (e: MIDIMessageEvent) => {
    if (!e.data || e.data.length < 3) return;
    const [estado, tono, vel] = e.data;
    const tipo = estado & 0xf0;
    if (tipo === 0x90 && vel > 0) o.presionar(tono, vel / 127);
    else if (tipo === 0x80 || tipo === 0x90) o.soltar(tono);
  };
  const revisar = () => {
    // "Midi Through" es un puerto virtual de Linux, no un piano.
    const pianos = [...acceso.inputs.values()].filter(e => e.state === 'connected' && !/midi through/i.test(e.name ?? ''));
    for (const p of pianos) p.onmidimessage = alMensaje;
    o.estado(pianos.length ? `Piano: ${pianos.map(p => p.name).join(', ')}` : 'Conecta el piano por USB', pianos.length > 0);
  };
  acceso.onstatechange = revisar;
  revisar();
}
