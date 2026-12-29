// Isla, muesca, barra de inicio y esquinas redondas: nada que se lea o se toque puede quedar debajo.
import { CHROMIUM, SALIDA, SITIO } from './base.mjs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
/** Medidas en puntos: ancho, alto, bordes (arriba, derecha, abajo, izquierda) y radio de la esquina. */
const APARATOS = {
  isla: [393, 852, [59, 0, 34, 0], 55], islaAcostado: [852, 393, [0, 59, 21, 59], 55],
  muesca: [375, 812, [50, 0, 34, 0], 40], muescaAcostado: [812, 375, [0, 50, 21, 50], 40],
  // Android con esquinas redondas: el navegador no las avisa.
  android: [412, 892, [0, 0, 0, 0], 30], androidAcostado: [892, 412, [0, 0, 0, 0], 30],
};
/** Lo que queda bajo un borde o cortado por una esquina. Lo que se desplaza se mira en su comienzo. */
const tapados = ([[ar, de, ab, iz], radio]) => {
  const W = innerWidth, H = innerHeight, malos = [], hoja = document.querySelector('dialog[open]');
  const esquina = (x, y) => { const cx = x < radio ? radio : x > W - radio ? W - radio : x, cy = y < radio ? radio : y > H - radio ? H - radio : y; return cx !== x && cy !== y && Math.hypot(x - cx, y - cy) > radio; };
  for (const e of (hoja ?? document.body).querySelectorAll('*')) {
    const toca = e.matches('button, input, select, a, #lienzo, .act-lienzo, #grabar canvas'), lee = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (!toca && !lee || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.confeti, .solo-lector, svg')) continue;
    let r = e.getBoundingClientRect();
    if (!toca) { const g = document.createRange(); g.selectNodeContents(e); r = g.getBoundingClientRect(); }
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= W) continue;
    let caja = e.parentElement; while (caja && !(/auto|scroll/.test(getComputedStyle(caja).overflowY) && caja.scrollHeight > caja.clientHeight + 1)) caja = caja.parentElement;
    let fila = e.parentElement; while (fila && !(/auto|scroll/.test(getComputedStyle(fila).overflowX) && fila.scrollWidth > fila.clientWidth + 1)) fila = fila.parentElement;
    const fuera = [];
    if (r.top < ar - 1) fuera.push('arriba'); if (r.bottom > H - ab + 1 && !caja) fuera.push('abajo');
    if (r.left < iz - 1 && !fila) fuera.push('izquierda'); if (r.right > W - de + 1 && !fila) fuera.push('derecha');
    // Las teclas pueden llegar a la esquina; un botón o un texto, no. El botón ya es redondeado.
    const m = toca ? 5 : 1;
    if (!e.matches('canvas') && [[r.left + m, r.top + m], [r.right - m, r.top + m], [r.left + m, r.bottom - m], [r.right - m, r.bottom - m]].some(([x, y]) => (!caja || y < H / 2) && !(fila && x > W / 2) && esquina(x, y))) fuera.push('esquina');
    if (fuera.length) malos.push(`${e.id ? '#' + e.id : e.className || e.tagName} «${(e.textContent || '').trim().slice(0, 18)}» ${fuera.join('+')} [${[r.left, r.top, r.right, r.bottom].map(Math.round)}]`);
  }
  return [...new Set(malos)];
};
async function recorre(nombre) {
  const [w, h, bordes, radio] = APARATOS[nombre], ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${nombre}: ${e}`));
  await (await ctx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: bordes[0], right: bordes[1], bottom: bordes[2], left: bordes[3] } });
  await p.addInitScript(() => { localStorage.juegos ??= JSON.stringify({ veces: { eco: 1 } }); localStorage.usuarios ??= JSON.stringify([{ id: '', nombre: 'Ana', color: '#d8431f' }]); localStorage.ajustes ??= JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false, entrada: 'microfono' }); });
  let malas = 0;
  const mira = async que => {
    await pausa(450); await p.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.scrollTop = 0; }); const m = await p.evaluate(tapados, [bordes, radio]); if (m.length) malas++;
    if (m.length) ok(false, `${nombre}, ${que}: ${m.slice(0, 6).join(' | ')}`);
    // Dibuja encima lo que taparía el aparato, para mirarlo.
    await p.evaluate(([[ar, , ab, iz], radio]) => { const d = document.createElement('div'); d.id = 'tapa'; d.popover = 'manual'; d.style.cssText = `position:fixed;inset:0;width:100vw;height:100dvh;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:hidden`; d.innerHTML = `<div style="position:absolute;inset:0;border-radius:${radio}px;box-shadow:0 0 0 99px #000"></div>` + (ar ? '<div style="position:absolute;top:11px;left:50%;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000"></div>' : iz ? '<div style="position:absolute;left:11px;top:50%;height:126px;width:37px;margin-top:-63px;border-radius:20px;background:#000"></div>' : '') + (ab ? '<div style="position:absolute;bottom:8px;left:50%;width:140px;height:5px;margin-left:-70px;border-radius:9px;background:#000"></div>' : ''); document.body.append(d); d.showPopover(); }, [bordes, radio]);
    await p.screenshot({ path: `${SALIDA}bordes-${nombre}-${que}.png` }); await p.evaluate(() => document.querySelector('#tapa').remove());
  };
  const cierra = async () => { while (await p.isVisible('dialog[open]')) { await p.evaluate(() => document.querySelector('dialog').close()); await pausa(120); } };
  await p.goto(SITIO); await p.waitForSelector('.unidad'); await cierra(); await mira('aprender');
  for (const s of ['canciones', 'premios', 'ajustes']) { await p.click(`#menu [data-s=${s}]`); await p.waitForSelector(s === 'canciones' ? '.cancion' : s === 'premios' ? '.medallas' : '#abrir-grabar'); await mira(s); }
  await p.click('button:has-text("Evaluar cómo te oigo")'); await p.waitForSelector('dialog.final'); await mira('evaluar'); await cierra(); await pausa(300);
  await p.click('#abrir-grabar'); await p.waitForSelector('#grabar:not([hidden])'); await mira('grabar'); await p.click('#gra-volver'); await p.waitForSelector('#abrir-grabar');
  await p.click('#menu [data-s=aprender]'); await p.waitForSelector('#abrir-glosario'); await p.click('#abrir-glosario'); await mira('glosario'); await p.locator('.fichas-glosario button').first().click(); await mira('lamina'); await cierra();
  await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await p.click('.abrir:has-text("El puente")'); await p.waitForSelector('dialog[open]'); await mira('ruta');
  ok(await p.evaluate(() => { const b = [...document.querySelectorAll('dialog .principal')].find(x => x.offsetParent).getBoundingClientRect(), d = document.querySelector('dialog').getBoundingClientRect(); return b.bottom <= d.bottom; }), `${nombre}: el botón principal de la canción se ve sin desplazar`);
  await p.click('dialog button:has-text("Libre")'); await p.click('dialog button:has-text("Escuchar")'); await p.click('dialog .principal:visible'); await pausa(2600); await mira('tocando'); await p.click('#pausa-flotante'); await mira('pausa');
  if (await p.isVisible('#volver')) await p.click('#volver'); await cierra(); await p.click('#menu [data-s=aprender]'); await p.waitForSelector('.reto-pasos button'); await p.locator('.reto-pasos button').first().click(); await p.waitForSelector('#actividad:not([hidden])'); await mira('actividad');
  if (!malas) ok(true, `${nombre}: 13 pantallas sin nada tapado`);
}
const pide = process.argv[2]?.split(',') ?? Object.keys(APARATOS);
for (const n of pide) await recorre(n).catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`));
await nav.close();
