// Versiones Fácil y Desafío, y canciones a la venta.
import { CHROMIUM, DEV, SALIDA } from './base.mjs';
import { chromium } from 'playwright-core';

const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function abrir(n, w, h, ls = {}) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', i]]), onstatechange: null });
    window.midi = (...b) => i.onmidimessage({ data: new Uint8Array(b) });
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, { ajustes: { nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false }, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], escenas: ['Tu mano derecha'], ...ls });
  await p.goto(DEV);
  await p.click('#menu [data-s=canciones]');
  await p.waitForSelector('.cancion');
  return p;
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}ve-${n}.png` });
const guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage[k] ?? 'null'), k);
const cabe = async (p, n) => ok(await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; }), `${n} sin desborde`);
/** Toca lo que la app espere, hasta el final. Con `mal`, toca otra tecla varias veces antes de cada nota. */
const tocar = (p, mal = 0) => p.evaluate(async mal => {
  const P = await import('/src/practica.ts');
  for (let k = 0; k < 3000 && !document.querySelector('.final[open]'); k++) {
    const e = [...P.porOir()];
    if (e.length) for (let i = 0; i < mal; i++) { midi(0x90, e[0] + 1, 90); midi(0x80, e[0] + 1, 0); await new Promise(r => setTimeout(r, 30)); }
    for (const t of e) { midi(0x90, t, 90); midi(0x80, t, 0); }
    await new Promise(r => setTimeout(r, 40));
  }
}, mal);
const hoja = async (p, nombre) => { await p.fill('.buscar', nombre); await p.click(`.fila-cancion .abrir:has(b:text-is("${nombre}"))`); await p.waitForSelector('dialog[open] .versiones'); };
const nivel = async (p, v) => Number((await p.textContent(`.versiones button:has-text("${v}")`)).match(/Nivel (\d+)/)[1]);

const casos = {
  async facil() {
    const p = await abrir('facil', 390, 760, { abiertas: ['cumple'] });
    await p.click('#estado-midi');
    await hoja(p, 'Cumpleaños feliz');
    ok(await nivel(p, 'Fácil') < await nivel(p, 'Original') && await nivel(p, 'Original') < await nivel(p, 'Desafío'), 'tres niveles en orden');
    await foto(p, 'hoja'); await cabe(p, 'hoja con versiones');
    await p.click('.versiones button:has-text("Fácil")');
    await p.waitForSelector('.versiones [aria-pressed=true]:has-text("Fácil")');
    await p.click('dialog button:text-is("Paso")');
    await p.waitForSelector('#practica:not([hidden])');
    await tocar(p);
    await p.waitForSelector('.final[open]', { timeout: 40000 }); await pausa(1300);
    ok((await p.textContent('.final')).includes('Cumpleaños feliz, fácil'), 'el final dice qué versión fue');
    ok((await guardado(p, 'ruta:cumple~facil'))?.['todo:espera'] >= 80 && !(await guardado(p, 'ruta:cumple')), 'el avance va aparte');
    await p.click('dialog button:has-text("Otras canciones")');
    await p.waitForSelector('.cancion .logro[aria-label="1 de 3 estrellas"]');
    ok(true, 'la fácil da estrella');
    await hoja(p, 'Cumpleaños feliz');
    ok(await p.isVisible('.versiones [aria-pressed=true]:has-text("Fácil")'), 'vuelve en la versión que tocaba');
  },
  async cuesta() {
    const p = await abrir('cuesta', 1180, 820, { abiertas: ['cumple'] });
    await p.click('#estado-midi');
    await hoja(p, 'Cumpleaños feliz');
    await p.click('dialog button:text-is("Paso")');
    await p.waitForSelector('#practica:not([hidden])');
    await tocar(p, 3);
    await p.waitForSelector('.final[open]', { timeout: 40000 }); await pausa(1300);
    await foto(p, 'cuesta');
    await p.click('dialog button:has-text("Probar la fácil")');
    await p.waitForSelector('#practica:not([hidden])'); await pausa(500);
    ok((await p.textContent('#practica')).includes('Cumpleaños feliz, fácil'), 'si cuesta, ofrece la fácil');
  },
  async desafio() {
    const p = await abrir('desafio', 1180, 820, { abiertas: ['cumple'], 'ruta:cumple~desafio': { 'todo:espera': 100, 'todo:lento': 100, 'todo:ritmo': 90 } });
    ok(await p.isVisible('.cancion:has-text("Cumpleaños") .desafio'), 'la tarjeta muestra el Desafío');
    const negras = await p.evaluate(async () => (await import('/src/tienda.ts')).saldo().negras);
    const sin = await p.evaluate(async () => (await import('/src/premios.ts')).cuantasMedallas());
    ok(negras === sin + 1, `da una tecla negra (${negras} con ${sin} medallas)`);
  },
  async compra() {
    const p = await abrir('compra', 390, 760, { dias: { '2026-01-02': 60 * 300 } });
    await p.click('#menu [data-s=premios]'); await p.click('button:has-text("Tienda")');
    await p.waitForSelector('.estante .articulo'); await foto(p, 'tienda');
    const antes = await p.evaluate(async () => (await import('/src/tienda.ts')).saldo().blancas);
    await p.click('.estante .articulo:has(b:text-is("Kalinka"))');
    await p.waitForSelector('dialog button:has-text("Comprar")'); await pausa(300); await foto(p, 'comprar'); await cabe(p, 'hoja de compra');
    await p.click('dialog button:has-text("Comprar")');
    await p.waitForSelector('.versiones');
    const d = await p.evaluate(async () => { const T = await import('/src/tienda.ts'); return { ahora: T.saldo().blancas, precio: T.precioCancion('kalinka') }; });
    ok(antes - d.ahora === d.precio, `cobra ${d.precio}: de ${antes} a ${d.ahora}`);
    ok((await guardado(p, 'abiertas')).includes('kalinka'), 'queda abierta');
    await p.reload(); await p.waitForSelector('#menu');
    ok(await p.evaluate(async () => (await import('/src/tienda.ts')).saldo().blancas) === d.ahora, 'el saldo sigue igual al volver');
  },
  async pobre() {
    const p = await abrir('pobre', 1180, 820);
    await p.fill('.buscar', 'kalinka'); await p.click('.cancion.cerrada:has-text("Kalinka") .abrir'); await p.waitForSelector('dialog[open]');
    ok(!(await p.isVisible('dialog button:has-text("Comprar")')) && /Por|por \d+ teclas blancas: tienes 0/.test(await p.textContent('dialog')), 'sin teclas dice cuánto cuesta');
  },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
