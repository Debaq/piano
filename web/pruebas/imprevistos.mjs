// Lo que falla fuera de la app: la fuente que no llega, el cable que se suelta, la canción que otro quitó, el que se fue y dejó todo abierto.
import { CHROMIUM, DEV, SALIDA, SITIO, SRC, camino, enPantalla } from './base.mjs';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const { LECCIONES } = await camino();
const base = { nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false }, ana = [{ id: '', nombre: 'Ana', color: '#d8431f' }];
async function abrir(n, datos = {}, { sitio = SITIO, antes, reloj, errores = true } = {}) {
  const p = await (await nav.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, serviceWorkers: 'block' })).newPage(); p.setDefaultTimeout(9000);
  if (errores) p.on('pageerror', e => ok(false, `${n}: ${e}`));
  if (reloj) await p.clock.install();
  await p.addInitScript(v => {
    // Como en Chrome: cada acceso trae sus propias entradas, y todas reciben lo mismo.
    const accesos = []; let hay = false;
    navigator.requestMIDIAccess = async () => { const i = { name: 'Piano USB', state: 'connected', onmidimessage: null }, a = { get inputs() { return new Map(hay ? [['1', i]] : []); }, onstatechange: null }; accesos.push([a, i]); return a; };
    window.enchufa = si => { hay = si; for (const [a] of accesos) a.onstatechange?.(); };
    window.midi = (...b) => accesos.forEach(([, i]) => i.onmidimessage?.({ data: new Uint8Array(b) }));
    window.luces = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { luces++; const l = { onrelease: null, release: async () => { luces--; l.onrelease?.(); } }; return l; } } });
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, { usuarios: ana, ajustes: base, ...datos });
  await antes?.(p);
  await p.goto(sitio); if (reloj) await p.clock.runFor(3000); await p.waitForSelector('.unidad');
  return p;
}
const segundos = p => p.evaluate(() => Object.values(JSON.parse(localStorage.dias ?? '{}'))[0] ?? 0);
const empezarLeccion = async p => { await p.click('.paso.actual'); for (let i = 0; i < 6 && await p.locator('dialog.escena[open]').count(); i++) await p.click('dialog .principal'); await p.click('dialog .principal'); };

const casos = {
  /** La portada con una actividad debe verse igual llegue como llegue la fuente. */
  async fuentes() {
    const i = LECCIONES.findIndex(l => l.actividad?.tipo === 'palmas'), datos = Object.fromEntries(LECCIONES.slice(0, i).map(l => [`leccion:${l.id}`, 97]));
    const ver = p => p.evaluate(() => document.querySelector('.hoja-muestra').toDataURL());
    let pedidos = 0;
    const con = f => p => p.route(/signos-.*woff2/, f);
    const [bien, lenta, cae] = await Promise.all([abrir('fuente', datos), abrir('fuente lenta', datos, { antes: con(async r => { await pausa(3000); await r.continue(); }) }), abrir('fuente caída', datos, { antes: con(r => (pedidos++ < 2 ? r.abort() : r.continue())) })]);
    await pausa(5000);
    const [a, b, c] = await Promise.all([bien, lenta, cae].map(ver));
    await bien.click('#menu [data-s=premios]'); await bien.click('#menu [data-s=aprender]'); await pausa(500);
    ok(await ver(bien) === a, 'fuente: la portada sale bien a la primera'); ok(b === a, 'fuente lenta: se repinta al llegar'); ok(c === a && pedidos === 3, `fuente caída: reintenta (${pedidos}) y se repinta`);
    await bien.locator('.hoja-muestra').screenshot({ path: SALIDA + 'signos.png' });
    const nunca = await abrir('sin fuente', {}, { antes: con(r => r.abort()) }); await enPantalla(nunca); await empezarLeccion(nunca); await nunca.click('dialog .como-oigo button:has-text("pantalla")'); await pausa(1500);
    ok(await nunca.evaluate(() => document.querySelector('#avance i').style.transform !== ''), 'sin fuente, la práctica anda igual');
  },
  async aviso() {
    const llega = async (hora, h, m) => {
      const oyen = {}; let guardado = JSON.stringify({ hora }), salio = 0;
      class Reloj extends Date { constructor() { super(2026, 11, 27, h, m); } }
      vm.runInNewContext(readFileSync(SRC + '../public/aviso.js', 'utf8'), { Date: Reloj, Response: class { constructor(t) { this.t = t; } }, caches: { open: async () => ({ match: async () => ({ json: async () => JSON.parse(guardado) }), put: async (_, r) => { guardado = r.t; } }) }, self: { addEventListener: (n, f) => { oyen[n] = f; }, registration: { showNotification: async () => { salio++; } } } });
      let fin; oyen.periodicsync({ tag: 'practica', waitUntil: x => { fin = x; } }); await fin; return salio;
    };
    ok(await llega('19:30', 19, 5) === 0 && await llega('19:30', 19, 30) === 1 && await llega('19:30', 20, 0) === 1 && await llega('', 20, 0) === 0, 'recordatorio: respeta los minutos');
  },
  async reto() {
    const p = await abrir('reto', Object.fromEntries(LECCIONES.slice(0, 17).map(l => [`leccion:${l.id}`, 97])), { sitio: DEV });
    const r = await p.evaluate(async id => { const [R, G] = await Promise.all([import('/src/retos.ts'), import('/src/guardado.ts')]), a = JSON.stringify(R.retosDe(G.hoy())); G.anotarLeccion(id, 97); return [a === JSON.stringify(R.retosDe(G.hoy())), JSON.parse(localStorage.retos).nivel[0]]; }, LECCIONES[17].id);
    ok(r[0] && r[1] === 0, 'reto: pasar la lección 18 no lo cambia a mitad del día');
  },
  async repaso() {
    const hoy = (d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`)(new Date()), nada = 'ffffffff-0000-4000-8000-000000000000', dificil = { nombre: 'Mi tema', compases: { 3: [6, 3] } };
    const p = await abrir('repaso', { repaso: { [nada]: dificil, [nada + '~facil']: dificil }, retos: { fecha: hoy, hechos: [true, true, true], completos: 4, repaso: { id: nada, nombre: 'Mi tema', desde: 2, hasta: 4, manos: 3 } } });
    const r = await p.evaluate(() => [localStorage.repaso, JSON.parse(localStorage.retos).completos]);
    ok(r[0] === '{}' && await p.locator('.reto-pasos button').count() === 3, 'repaso: se olvida la canción que ya no está'); ok(r[1] === 5 && /Completo/.test(await p.textContent('.reto')), 'repaso: y el día queda completo');
    const q = await abrir('repaso bueno', { repaso: { 'elisa~facil': { nombre: 'Para Elisa', compases: { 4: [6, 3] } } } }); ok(await q.locator('.reto-pasos button').count() === 4, 'repaso: las de la app se quedan');
    const s = await abrir('no abre', { abiertas: ['elisa'] }, { errores: false, antes: x => x.route(/elisa.*\.mid/, r => r.abort()) }); await s.click('#menu [data-s=canciones]'); await s.waitForSelector('.recado'); ok(/no se pudo abrir/.test(await s.textContent('.recado')), 'si algo no abre, lo dice');
  },
  async cable() {
    const p = await abrir('cable', { abiertas: ['puente'] }, { sitio: DEV }); await p.click('#estado-midi'); await pausa(200); await p.click('#estado-midi'); await p.evaluate(() => enchufa(true));
    await p.click('#menu [data-s=canciones]'); await p.click('.cancion .abrir'); await p.click('dialog button:has-text("Libre")'); await p.click('dialog button:has-text("Empezar")'); await p.waitForSelector('#practica:not([hidden])');
    await p.evaluate(async () => { const P = await import('/src/practica.ts'), z = ms => new Promise(r => setTimeout(r, ms)); await z(1500); for (let k = 0; k < 8; k++) { for (const t of P.porOir()) { midi(0x90, t, 90); midi(0x80, t, 0); } await z(700); } });
    const c = await p.textContent('#cuenta'); ok(/^[4-9]\d* bien, 0 mal$/.test(c), 'dos conexiones: cada tecla cuenta una vez: ' + c); ok(await p.evaluate(() => luces) === 1, 'tocando, la pantalla queda encendida');
    const tocando = () => p.evaluate(() => document.querySelector('#practica').classList.contains('tocando'));
    await p.evaluate(() => enchufa(false)); ok(/Se desconectó/.test(await p.textContent('.recado')) && !await tocando(), 'cable suelto: avisa y se detiene'); await p.screenshot({ path: SALIDA + 'cable.png' });
    await p.evaluate(() => enchufa(true)); ok(/conectado de nuevo/.test(await p.textContent('.recado')), 'al enchufarlo, lo dice'); await p.click('#tocar'); ok(await tocando(), 'y sigue');
  },
  /** No halla la tecla: se le dice dónde está, y se calla apenas la toca. */
  async pegado() {
    const p = await abrir('pegado', {}, { sitio: DEV }), dice = async () => (await p.locator('.comenta').count() ? p.textContent('.comenta span') : ''); await p.setViewportSize({ width: 412, height: 860 });
    await empezarLeccion(p); await p.click('dialog .como-oigo button:has-text("pantalla")'); await p.waitForSelector('#practica:not([hidden])');
    await pausa(6000); ok(await dice() === '', 'pegado: antes de tiempo no interrumpe'); await p.waitForSelector('.comenta', { timeout: 9000 }); ok(/Es el Do: justo a la izquierda/.test(await dice()), 'pegado: dice dónde está: ' + await dice()); await p.screenshot({ path: SALIDA + 'pegado.png' });
    await p.click('.comenta button'); ok(await p.evaluate(async () => (await import('/src/audio.ts')).sonoHace(60)) < 1, 'pegado: y se puede oír'); await pausa(3200); ok(await dice() !== '', 'pegado: se queda hasta que la encuentre');
    await p.keyboard.press('a'); await pausa(200); ok(await dice() === '' && /^1 bien/.test(await p.textContent('#cuenta')), 'pegado: al tocarla se va');
    await pausa(1500); for (let i = 0; i < 4; i++) { await p.keyboard.press('s'); await pausa(120); } ok(/Es el Do/.test(await dice()), 'cuatro malas paso a paso: dice la tecla, no la velocidad');
    await p.click('#pausa-flotante'); ok(await dice() === '', 'pausa: se calla'); const c = await p.locator('#lento').boundingBox(); ok(c.x + c.width < 412, 'teléfono: el botón de más lento se ve en pausa'); await p.screenshot({ path: SALIDA + 'pausa-telefono.png' });
    const d = await p.evaluate(async () => { const { dondeEsta: f } = await import('/src/teclado.ts'); return [f([66]), f([67, 60, 64])]; }); ok(d[0] === 'Es la negra entre Fa y Sol' && d[1] === 'Van juntas: Do, Mi y Sol', 'negras y acordes: ' + d.join(' / '));
  },
  /** A tiempo hay cinco segundos para poner las manos, al partir y al seguir tras una pausa. */
  async acomoda() {
    const p = await abrir('acomoda', { abiertas: ['puente'] }); await p.setViewportSize({ width: 412, height: 860 }); await p.click('#menu [data-s=canciones]'); await p.click('.cancion .abrir'); await p.click('dialog button:has-text("Libre")'); await p.click('dialog button:has-text("A tiempo"):visible'); await p.click('dialog button:has-text("Empezar")');
    await p.evaluate(() => { const c = document.querySelector('#conteo'); window.vio = []; new MutationObserver(() => window.vio.push([c.textContent, performance.now(), document.querySelector('#avance i').style.transform])).observe(c, { childList: true }); });
    const cuenta = async (n, hace) => {
      await p.waitForSelector('#conteo:has-text("4")'); await p.keyboard.press('w'); await p.keyboard.press('w'); await p.screenshot({ path: `${SALIDA}acomoda-${n}.png` }); await p.waitForFunction(() => !document.querySelector('#conteo').textContent);
      const v = (await p.evaluate(() => window.vio.splice(0))).filter(x => x[0] || hace), s = (v.at(-1)[1] - v.find(x => x[0] === '5')[1]) / 1000;
      ok(v.map(x => x[0]).filter(Boolean).join() === '5,4,3,2,1', `${n}: cuenta ${v.map(x => x[0]).join(' ')}`); ok(Math.abs(s - 5) < 0.8, `${n}: dura ${s.toFixed(1)} s`); ok(new Set(v.map(x => x[2])).size === 1, `${n}: la música no avanza`);
    };
    await p.click('dialog .como-oigo button:has-text("pantalla")'); await cuenta('parte', true); ok(/^0 bien, 0 mal$/.test(await p.textContent('#cuenta')), 'pisar teclas al acomodarse no es error: ' + await p.textContent('#cuenta'));
    await pausa(1500); await p.click('#pausa-flotante'); await p.evaluate(() => { window.vio = []; }); const antes = await p.evaluate(() => document.querySelector('#avance i').style.transform), dice = await p.textContent('#cuenta'); await p.click('#tocar'); await p.waitForSelector('#conteo:has-text("2")'); await p.screenshot({ path: SALIDA + 'acomoda-sigue.png' });
    ok(await p.evaluate(() => document.querySelector('#avance i').style.transform) === antes, 'tras la pausa espera en el mismo lugar'); await p.waitForFunction(() => !document.querySelector('#conteo').textContent); const v = (await p.evaluate(() => window.vio.map(x => x[0]))).join(' ').trim(); ok(v === '5 4 3 2 1', 'y cuenta de nuevo: ' + v + ' · ' + dice);
    await p.click('#pausa-flotante'); await p.click('#reiniciar'); await p.waitForSelector('#conteo:has-text("5")'); await p.click('#pausa-flotante'); ok(await p.textContent('#conteo') === '', 'desde el principio también cuenta, y la pausa la quita');
  },
  async enredo() {
    const p = await abrir('enredo', { abiertas: ['puente'] }); await p.setViewportSize({ width: 412, height: 860 }); await p.click('#menu [data-s=canciones]'); await p.click('.cancion .abrir'); await p.click('dialog button:has-text("Libre")'); await p.click('dialog button:has-text("A tiempo"):visible'); await p.click('dialog button:has-text("Empezar")'); await p.click('dialog .como-oigo button:has-text("pantalla")');
    await p.waitForSelector('#conteo:has-text("5")'); await p.waitForFunction(() => !document.querySelector('#conteo').textContent); await pausa(300); for (let i = 0; i < 6 && !await p.locator('.comenta button').count(); i++) { await p.keyboard.press('w'); await pausa(120); } await p.screenshot({ path: SALIDA + 'enredo.png' }); await p.click('.comenta button:has-text("Más lento")'); ok(await p.textContent('#velocidad') === '90%', 'a tiempo: «Más lento» baja la velocidad ahí mismo');
  },
  async vuelve() {
    const f = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
    const p = await abrir('vuelve', { 'leccion:do-central': 97, dias: { [f(9)]: 700 } }); ok(await p.evaluate(() => /Qué bueno verte/.test(document.querySelector('#app section').textContent)) && await p.locator('.visita').count() === 1, 'quien vuelve ve primero la bienvenida'); await p.screenshot({ path: SALIDA + 'vuelve.png' });
  },
  async arranque() {
    const p = await abrir('arranque', {}, { antes: x => x.addInitScript(() => { const de = JSON.parse; window.vacios = 0; JSON.parse = (...a) => { if (!a[0]) vacios++; return de(...a); }; }) }); const n = await p.evaluate(() => vacios); ok(n < 50, `al abrir, sin errores escondidos por lo que no existe: ${n}`);
  },
  /** Con el reloj adelantado: cuatro minutos sin tocar nada. El primero y algo más, cuadro a cuadro; el resto, de un salto. */
  async quieto() {
    const p = await abrir('quieto', {}, { reloj: true });
    await empezarLeccion(p); await p.click('dialog .como-oigo button:has-text("pantalla")'); await p.waitForSelector('#practica:not([hidden])');
    await p.clock.runFor(20000); ok(await p.evaluate(() => luces) === 1, 'práctica: luz encendida'); await p.clock.runFor(50000); ok(await p.textContent('#tocar') === 'Pausa', 'práctica: al minuto todavía no se detiene');
    await p.clock.fastForward(170000); await p.clock.runFor(500); ok(await p.evaluate(() => luces) === 0 && await p.textContent('#tocar') === 'Seguir', 'práctica abandonada: se detiene y suelta la pantalla');
    await p.click('#volver'); const a = await segundos(p); ok(a > 50 && a < 65, `práctica abandonada: suma ${a.toFixed(0)} s y no 240`);
  },
  async quietoActividad() {
    const p = await abrir('quieto actividad', { retos: { fecha: '', hechos: [], completos: 1 } }, { reloj: true });
    await p.locator('.reto-pasos button').first().click(); await p.waitForSelector('#actividad:not([hidden])'); await p.clock.runFor(70000); ok(await p.evaluate(() => luces) === 1, 'actividad: luz encendida');
    await p.clock.fastForward(170000); await p.clock.runFor(2000); ok(await p.evaluate(() => luces) === 0, 'actividad abandonada: suelta la pantalla'); await p.click('#act-volver'); const b = await segundos(p); ok(b > 50 && b < 65, `actividad abandonada: suma ${b.toFixed(0)} s y no 240`);
  },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
