// «Evaluar cómo te oigo»: con un piano de mentira que toca lo que se le pide, uno muy lejano y uno por cable.
import { CHROMIUM, DEV, SALIDA } from './base.mjs';
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function abrir(n, entrada, fuerza = 1) {
  const p = await (await nav.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true })).newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(({ entrada, fuerza }) => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map(entrada === 'midi' ? [['1', i]] : []), onstatechange: null });
    let c, sale; const sonidos = {};
    navigator.mediaDevices.getUserMedia = async () => {
      c ??= new AudioContext(); sale = c.createMediaStreamDestination();
      const r = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate, c.sampleRate); b.getChannelData(0).forEach((_, k, d) => { d[k] = (Math.random() - 0.5) * 2e-4; }); r.buffer = b; r.loop = true; r.connect(sale); r.start();
      for (const [t, a] of [[45, 'A2'], [57, 'A3'], [63, 'Ds4'], [69, 'A4'], [75, 'Ds5'], [81, 'A5'], [87, 'Ds6']]) sonidos[t] ??= await c.decodeAudioData(await (await fetch(`/src/sonidos/${a}.mp3`)).arrayBuffer());
      return sale.stream;
    };
    window.toca = tonos => tonos.forEach(t => {
      if (entrada === 'midi') { i.onmidimessage({ data: new Uint8Array([0x90, t, 90]) }); return i.onmidimessage({ data: new Uint8Array([0x80, t, 0]) }); }
      const de = Object.keys(sonidos).map(Number).reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)), s = c.createBufferSource(), g = c.createGain();
      s.buffer = sonidos[de]; s.playbackRate.value = 2 ** ((t - de) / 12); g.gain.value = fuerza; g.gain.setTargetAtTime(0, c.currentTime + 0.7, 0.08); s.connect(g).connect(sale); s.start(); s.stop(c.currentTime + 1.2);
    });
    localStorage.usuarios = JSON.stringify([{ id: '', nombre: 'Ana', color: '#d8431f' }]); localStorage.ajustes = JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false, entrada });
  }, { entrada, fuerza });
  await p.goto(DEV); await p.waitForSelector('.unidad'); if (entrada === 'midi') { await p.click('#estado-midi'); await pausa(200); }
  await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Evaluar cómo te oigo")'); return p;
}
const NOTAS = { Do: 0, Mi: 4, Sol: 7 };
async function tocarTodo(p, foto) {
  let antes = '';
  for (let k = 0; k < 900; k++) {
    if (await p.locator('.medidas').count()) return;
    const t = await p.locator('dialog .pide').textContent().catch(() => '');
    if (t !== antes && t.startsWith('Toca')) { if (foto && t.includes('+')) await p.screenshot({ path: SALIDA + foto }); await pausa(250); await p.evaluate(x => toca(x), [...t.matchAll(/(Do|Mi|Sol)(\d)/g)].map(m => NOTAS[m[1]] + 12 * (Number(m[2]) + 1))); }
    antes = t; await pausa(80);
  }
  throw new Error('no terminó');
}
async function archivo(p, n) { const [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Guardar archivo")')]); await d.saveAs(SALIDA + n); return d.suggestedFilename(); }
const casos = {
  async cerca() {
    const p = await abrir('cerca', 'microfono'); await tocarTodo(p, 'evaluacion-pide.png'); await p.screenshot({ path: SALIDA + 'evaluacion.png' });
    const t = await p.textContent('dialog'); ok(/Reconocí [67] de 7/.test(t), 'cerca: ' + (await p.textContent('dialog h2')) + ' · ' + (await p.locator('dialog .texto').allTextContents()).join(' '));
    ok(/^piano-evaluacion-.*\.wav$/.test(await archivo(p, 'evaluacion.wav')), 'cerca: entrega un WAV');
    const lee = execFileSync(process.execPath, ['pruebas/leer-evaluacion.mjs', SALIDA + 'evaluacion.wav'], { encoding: 'utf8' }); console.log(lee);
    const filas = lee.split('\n').filter(l => /^\d/.test(l)).map(l => l.split('\t')); ok(filas.length === 7 && filas.filter(f => f[0].split(',').every(x => f[2].split(',').includes(x))).length >= 6, 'el archivo se lee y el Oído lo reconoce también aquí');
    ok(/"navegador"/.test(lee) && /"frecuencia": \d+/.test(lee) && /"perdido"/.test(lee), 'trae aparato, audio y marcha');
    await p.click('dialog button:has-text("Cerrar")'); await p.click('button:has-text("Evaluar cómo te oigo")'); await pausa(1500); await p.click('dialog button:has-text("Cancelar")'); await pausa(4000); ok(!await p.isVisible('#hoja'), 'se puede cancelar');
  },
  async lejos() { const p = await abrir('lejos', 'microfono', 0.004); await tocarTodo(p); ok(/Casi no llega sonido/.test(await p.textContent('dialog')), 'lejos: dice que casi no llega sonido'); },
  async cable() { const p = await abrir('cable', 'midi'); await tocarTodo(p); ok(/Reconocí 7 de 7/.test(await p.textContent('dialog')) && /Todo bien/.test(await p.textContent('dialog')), 'cable: las siete'); ok(/\.txt$/.test(await archivo(p, 'evaluacion.txt')), 'cable: entrega un texto'); },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
