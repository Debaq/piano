// Pasar el avance con la cámara: se filma el código de un aparato y se le muestra a otro como si fuera su cámara.
import { CHROMIUM, SALIDA, SITIO, SRC } from './base.mjs';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const navegadores = [];
/** `camara`: archivo de video, 'ninguna' o nada. */
async function pagina(n, w, h, previo, camara) {
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (camara && camara !== 'ninguna') args.push('--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${camara}`);
  const nav = await chromium.launch({ executablePath: CHROMIUM, args }); navegadores.push(nav);
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => { if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]); }, previo);
  await p.goto(SITIO); await p.waitForSelector('.unidad');
  return p;
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}tr-${n}.png` });
const cabe = async (p, n) => ok(await p.evaluate(() => { const d = document.querySelector('#hoja'); return d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1; }), `${n}: cabe sin deslizar`);
const datos = p => p.evaluate(() => Object.fromEntries(Object.entries(localStorage).map(([k, v]) => { try { return [k, JSON.parse(v)]; } catch { return [k, v]; } })));
const base = { nivel: 'algo', pianoElegido: true, avisoFuerza: false, avisoSilencio: false };
/** Unos meses de práctica. */
function meses(n = 90) {
  const r = { ajustes: { ...base, meta: 20 }, equipo: { grave: 36, agudo: 84, pianoElegido: true }, dias: {}, diario: [], 'otra-pagina': 'secreto' };
  for (let i = 0; i < n; i++) { const d = new Date(2026, 11, 20 - i); r.dias[`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`] = 61 + (i * 7919) % 1700; r['leccion:prueba-' + ((i * 7717) % 9973).toString(36)] = 50 + (i * 31) % 51; }
  return { ...r, 'leccion:do-central': 97 };
}
const enviar = async (p, quien) => { await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Pasar a otro aparato")'); if (quien) await p.click(`#hoja .persona:has-text("${quien}")`); await p.waitForSelector('canvas.atril-hoja'); await pausa(400); };
/** Filma el código como lo vería una cámara: inclinado, algo borroso, con ruido y con otra luz. */
async function filmar(p, n, segundos = 8) {
  const dir = `${SALIDA}tr-${n}/`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  const vistos = await p.evaluate(async s => { const l = document.querySelector('canvas.atril-hoja'), r = []; for (const fin = performance.now() + s * 1000; performance.now() < fin;) { const u = l.toDataURL(); if (r.at(-1) !== u) r.push(u); await new Promise(x => setTimeout(x, 40)); } return r; }, segundos);
  vistos.forEach((u, i) => writeFileSync(`${dir}${String(i).padStart(3, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
  const f = `${SALIDA}tr-${n}.mjpeg`;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '5', '-i', `${dir}%03d.png`, '-vf',
    'scale=620:620,pad=1280:960:330:170:0x3b2756,rotate=0.07:fillcolor=0x3b2756,perspective=20:10:1255:0:0:950:1280:960:sense=destination,gblur=0.8,eq=contrast=0.75:brightness=0.06,noise=alls=14:allf=t,fps=15', '-pix_fmt', 'yuvj420p', '-q:v', '4', f]);
  if (r.status) throw new Error(String(r.stderr));
  rmSync(dir, { recursive: true });
  return [f, new Set(vistos).size];
}
const recibir = async (p, n) => { const t = Date.now(); await p.click('button:has-text("Recibir de otro aparato")'); await p.waitForSelector('video.atril-hoja'); await pausa(700); await foto(p, n); await p.waitForSelector('#hoja :text("¡Llegó todo!")', { timeout: 20000 }); return ((Date.now() - t) / 1000).toFixed(1); };
const guardar = async p => { await Promise.all([p.waitForEvent('load'), p.click('#hoja button:has-text("Guardar aquí")')]); await p.waitForSelector('.unidad'); await pausa(300); };

const casos = {
  async pasa() {
    const a = await pagina('envía', 1180, 820, { usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ...meses() });
    await enviar(a); await foto(a, 'envia'); ok(/también sigue aquí/.test(await a.textContent('#hoja')), 'dice que la cuenta sigue en los dos'); await cabe(a, 'envía en tablet');
    const [f, n] = await filmar(a, 'pasa'); ok(n > 1, `tres meses: ${n} códigos`);
    for (const [q, w, h] of [['telefono', 390, 760], ['acostado', 740, 360], ['chico', 360, 640]]) { await a.setViewportSize({ width: w, height: h }); await pausa(500); await foto(a, 'envia-' + q); await cabe(a, 'envía ' + q); }
    await a.click('#hoja button:has-text("Listo")'); ok(!(await a.isVisible('#hoja')), 'Listo cierra');
    const b = await pagina('recibe', 390, 760, {}, f); await foto(b, 'bienvenida');
    ok(true, `recibe en ${await recibir(b, 'recibe')} s, con la cámara inclinada y borrosa`); await foto(b, 'llego'); ok(/cada aparato guarda lo suyo/.test(await b.textContent('#hoja')), 'dice que cada uno sigue por su lado');
    ok(await b.evaluate(() => !document.querySelector('video')), 'la cámara se apaga'); await guardar(b);
    const [x, y] = [await datos(a), await datos(b)], suyas = Object.keys(x).filter(k => /^(leccion:|dias$)/.test(k));
    ok(suyas.length > 80 && suyas.every(k => JSON.stringify(x[k]) === JSON.stringify(y[k])), `llegan iguales ${suyas.length} datos`); ok(y.usuarios[0].nombre === 'Ana' && y.ajustes.meta === 20 && y.equipo.agudo === 84, 'nombre, meta y piano'); ok(y['otra-pagina'] === undefined, 'no lleva datos de otras páginas');
  },
  async junta() {
    const a = await pagina('envía a uno', 1180, 820, { usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }, { id: 'u9', nombre: 'Leo', color: '#4f49cf' }], usuario: '', ...meses(5), 'u9|leccion:do-central': 82, 'u9|ajustes': base });
    if (await a.isVisible('#hoja')) await a.locator('.persona[aria-current]').click();
    await a.click('#menu [data-s=ajustes]'); await a.click('button:has-text("Pasar a otro aparato")'); await foto(a, 'quien'); await a.click('#hoja .persona:has-text("Leo")'); await a.waitForSelector('canvas.atril-hoja'); await pausa(400);
    const [f] = await filmar(a, 'junta', 3);
    const b = await pagina('junta', 1180, 820, { usuarios: [{ id: '', nombre: 'leo', color: '#0b7f6d' }], ajustes: base, equipo: { pianoElegido: true }, 'leccion:do-central': 70, 'leccion:cinco-dedos': 90 }, f);
    await b.click('#menu [data-s=ajustes]'); await recibir(b, 'recibe-tablet'); ok(/^leo.*se junta/i.test((await b.textContent('#hoja .trae')).trim()) && !/Ana/.test(await b.textContent('#hoja .trae')), 'viene solo Leo y se junta'); await guardar(b);
    const y = await datos(b); ok(y['leccion:do-central'] === 82 && y['leccion:cinco-dedos'] === 90 && y.usuarios.length === 1, 'queda lo mejor de cada lado');
  },
  async canciones() {
    const poner = async (p, fs) => { await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await p.setInputFiles('#archivo', fs.map(x => `${SRC}canciones/${x}.mid`)); await p.waitForFunction(n => document.querySelectorAll('.quitar').length === n, fs.length); };
    const a = await pagina('con canción', 1180, 820, { usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ...meses(3) }); await poner(a, ['elisa']); await enviar(a); ok(!/pesan mucho/.test(await a.textContent('#hoja')), 'una canción propia cabe');
    const [f] = await filmar(a, 'cancion', 6), b = await pagina('recibe canción', 390, 760, {}, f); await recibir(b, 'recibe-cancion'); ok(/1 canción propia/.test(await b.textContent('#hoja .trae')), 'llega la canción propia'); await guardar(b); await b.click('#menu [data-s=canciones]'); await b.waitForSelector('.quitar'); ok(await b.locator('.quitar').count() === 1, 'y se puede tocar');
    const { readdirSync, statSync } = await import('node:fs'); const grandes = readdirSync(SRC + 'canciones').filter(x => x.endsWith('.mid')).sort((x, y) => statSync(SRC + 'canciones/' + y).size - statSync(SRC + 'canciones/' + x).size).slice(0, 12).map(x => x.slice(0, -4));
    const c = await pagina('muchas canciones', 390, 760, { usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ...meses(3) }); await poner(c, grandes); await enviar(c); ok(/pesan mucho/.test(await c.textContent('#hoja')), 'muchas canciones: avisa y manda el avance'); await foto(c, 'muchas'); await cabe(c, 'el aviso');
  },
  async cierra() {
    const otro = SALIDA + 'tr-nada.mjpeg'; spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x480:d=2:r=10', '-pix_fmt', 'yuvj420p', otro]);
    const p = await pagina('cierra', 740, 360, {}, otro); await p.evaluate(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async c => (window.flujo = await g(c)); });
    await p.click('button:has-text("Recibir de otro aparato")'); await p.waitForFunction(() => window.flujo && /Busco/.test(document.querySelector('.pasar-estado')?.textContent)); await foto(p, 'recibe-acostado'); await cabe(p, 'recibe acostado');
    await p.waitForSelector('.pasar-estado:has-text("Todavía no lo veo")', { timeout: 15000 }); ok(true, 'si no lo ve, da una pista'); await p.click('#hoja button:has-text("Cancelar")'); await pausa(400); ok(await p.evaluate(() => window.flujo.getTracks().every(t => t.readyState === 'ended')), 'cancelar apaga la cámara');
  },
  async sinCamara() {
    const p = await pagina('sin cámara', 390, 760, {}, 'ninguna'); await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotAllowedError'); }; });
    await p.click('button:has-text("Recibir de otro aparato")'); await p.waitForSelector('#hoja :text("No se pudo leer")'); ok(/permiso/.test(await p.textContent('#hoja')), 'sin permiso lo explica');
  },
};
const pide = process.argv[2]?.split(','); if (pide) for (const k in casos) if (!pide.includes(k)) delete casos[k];
for (const [k, f] of Object.entries(casos)) await f().catch(e => ok(false, `${k}: ${e}`));
await Promise.all(navegadores.map(n => n.close()));
