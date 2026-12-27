// Que la app suene desde el primer toque, que se recupere si el audio se traba, y que el Oído siga las dos manos.
import { CHROMIUM, SALIDA, SITIO, SRC } from './base.mjs';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const lanzar = args => chromium.launch({ executablePath: CHROMIUM, args });
// Sin permiso especial para sonar, como en el aparato de una persona.
const estricto = await lanzar(['--autoplay-policy=user-gesture-required']), libre = await lanzar(['--autoplay-policy=no-user-gesture-required']);

async function abrir(nav, n, antes, equipo = {}, ls = {}) {
  const p = await (await nav.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(([equipo, ls]) => {
    if (localStorage.length) return;
    const todo = { ajustes: { nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false }, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], equipo: { grave: 36, agudo: 96, pianoElegido: true, avisoSilencio: false, ...equipo }, ...ls };
    for (const k in todo) localStorage[k] = JSON.stringify(todo[k]);
  }, [equipo, ls]);
  // Cierra solas las conversaciones de los personajes.
  await p.addInitScript(() => new MutationObserver(() => { const d = document.querySelector('dialog.escena[open]'); if (d) [...d.querySelectorAll('.acciones button')].at(d.textContent.includes('Saltar') ? 0 : -1).click(); }).observe(document, { subtree: true, childList: true, attributes: true }));
  await p.addInitScript(() => { const A = AudioContext; window.audios = []; window.AudioContext = class extends A { constructor(...a) { super(...a); audios.push(this); window.alCrear?.(this); } }; });
  if (antes) await p.addInitScript(antes);
  await p.goto(SITIO);
  await p.waitForSelector('.unidad');
  return p;
}
const estados = p => p.evaluate(() => audios.map(a => a.state));

/** Los acordes de una lección, en orden. */
function acordes(id) {
  const G = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, notas = [], va = { D: 0, I: 0 };
  for (const l of readFileSync(`${SRC}lecciones/${id}.txt`, 'utf8').split('\n')) {
    const m = /^([DI]): (.*)/.exec(l); if (!m) continue;
    for (const x of m[2].split(/\s+/)) { const n = /^([A-G])(\d)(?::(\d+))?$/.exec(x); if (n) { notas.push([va[m[1]], 12 * (Number(n[2]) + 1) + G[n[1]]]); va[m[1]] += Number(n[3] ?? 1); } }
  }
  const t = [...new Set(notas.map(n => n[0]))].sort((a, b) => a - b);
  return t.map(t => notas.filter(n => n[0] === t).map(n => n[1]));
}
const M = Object.fromEntries([45, 51, 57, 63, 69].map(m => [m, readFileSync(`${SALIDA}crudo/${m}.f32`).subarray(0, 48000 * 4 * 2).toString('base64')]));

const casos = {
  async primero() {
    const p = await abrir(estricto, 'primero');
    await p.mouse.click(4, 400); await pausa(500);
    ok((await estados(p)).at(-1) === 'running', `el primer toque, en cualquier parte, despierta el sonido: ${await estados(p)}`);
  },
  /** El avanzado se prepara al abrir: no debe crear el audio antes de que alguien toque. */
  async temprano() {
    const p = await abrir(estricto, 'temprano', undefined, { entrada: 'microfono', oido: 'avanzado' });
    await pausa(3200); ok(!(await estados(p)).length, `nadie ha tocado: sin audio a medias: ${await estados(p)}`);
  },
  /** El primer audio dice que suena, pero su reloj no avanza. */
  async trabado() {
    const p = await abrir(estricto, 'trabado', () => { window.alCrear = c => { if (audios.length === 1) Object.defineProperty(c, 'currentTime', { get: () => 0 }); }; });
    await p.click('#menu [data-s=canciones]'); await pausa(2600);
    const e = await estados(p); ok(e.length === 2 && e[0] === 'closed' && e[1] === 'running', `se rehace solo: ${e}`);
    await pausa(500); await p.click('#menu [data-s=premios]'); await pausa(2200); ok((await estados(p)).length === 2, 'y el sano se queda');
  },
  async dormido() {
    const p = await abrir(estricto, 'dormido'); await p.click('#menu [data-s=canciones]'); await pausa(400);
    await p.evaluate(() => audios[0].suspend()); await pausa(600);
    ok((await estados(p)).at(-1) === 'running', 'si el aparato lo duerme, despierta sin que nadie toque');
  },
  async manos() {
    const p = await abrir(libre, 'manos', () => {
      let c, d; const listo = () => { c ??= new AudioContext(); d ??= c.createMediaStreamDestination(); return d; };
      navigator.mediaDevices.getUserMedia = async () => listo().stream.clone();
      window.piano = (b64, rate, vol, mas) => {
        listo(); const f = new Float32Array(Uint8Array.from(atob(b64), x => x.charCodeAt(0)).buffer), b = c.createBuffer(1, f.length, 48000), s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.05 + mas;
        b.getChannelData(0).set(f); s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + 0.7, 0.06); s.connect(g).connect(d); s.start(t);
      };
    }, { entrada: 'microfono' }, Object.fromEntries(['do-central', 'cinco-dedos', 'pulgar'].map(l => [`leccion:${l}`, 100])));
    while (await p.locator('.etapa:not(.abierta)').count()) await p.locator('.etapa:not(.abierta) .etapa-cabeza').first().click();
    while (await p.locator('.fila-unidad').count()) await p.locator('.fila-unidad').first().click();
    await p.locator('.paso', { hasText: 'A la vez' }).first().click(); await p.click('dialog:not(.escena) .principal');
    await p.waitForSelector('#practica:not([hidden])'); await pausa(2600);
    const grupos = acordes('a-la-vez'), bien = async () => Number((await p.textContent('#cuenta')).split(' ')[0]);
    let hechas = 0, repetidos = 0, pegado = 0;
    for (const [i, g] of grupos.entries()) {
      hechas += g.length;
      let k = 0;
      for (; k < 4 && await bien() < hechas; k++) {
        // La izquierda más suave, y a veces una mano llega un poco después.
        for (const t of g) { const m = Object.keys(M).map(Number).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0]; await p.evaluate(a => piano(...a), [M[m], 2 ** ((t - m) / 12), t < 60 ? 0.2 : 0.3, t < 60 ? 0 : [0, 0.04, 0.1][i % 3]]); }
        await pausa(1000);
      }
      if (await bien() < hechas) { pegado = i + 1; break; }
      repetidos += k > 1;
    }
    const c = await p.textContent('#cuenta');
    ok(!pegado, pegado ? `pegado en el acorde ${pegado} de ${grupos.length}: ${c}` : `lección a dos manos completa por micrófono: ${c}; acordes repetidos: ${repetidos}`);
  },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await Promise.all([estricto.close(), libre.close()]);
