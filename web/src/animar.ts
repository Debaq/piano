// Animaciones de una sola vez con anime.js, y la mascota. Lo que se repite sin fin va en CSS.
import { animate, createTimeline, stagger } from 'animejs';

const calma = matchMedia('(prefers-reduced-motion: reduce)');

/** Tempo, el metrónomo que acompaña. */
export function mascota(animo: 'hola' | 'feliz' | 'sigue' = 'hola') {
  const e = document.createElement('div');
  e.className = `mascota ${animo}`;
  e.setAttribute('aria-hidden', 'true');
  const boca = animo === 'feliz' ? '<path d="M50 103h20a10 10 0 0 1-20 0z" fill="#2a1a3e"/>' : `<path d="M52 104q8 ${animo === 'hola' ? 8 : 5} 16 0" class="trazo"/>`;
  e.innerHTML = `<svg viewBox="0 0 120 146">
    <ellipse cx="60" cy="139" rx="42" ry="5" fill="#2a1a3e22"/>
    <g class="cuerpo">
      <path class="brazo izq" d="M24 92Q8 ${animo === 'feliz' ? '80 6 62' : '100 10 114'}"/><path class="brazo der" d="M96 92Q112 ${animo === 'sigue' ? '100 110 114' : '80 114 62'}"/>
      <path d="M36 128v8M84 128v8" stroke="#2a1a3e" stroke-width="9" stroke-linecap="round"/>
      <path d="M39 18Q41 8 51 8h18q10 0 12 10l20 100q2 12-10 12H29q-12 0-10-12z" fill="#e8502f"/>
      <path d="M19 118q-2 12 10 12h62q12 0 10-12l-1-6q0 8-10 8H30q-10 0-10-8z" fill="#a52e10"/>
      <path d="M45 24q1-6 7-6h16q6 0 7 6l9 48H36z" fill="#2a1a3e"/>
      <g class="pendulo"><path d="M60 72V26" stroke="#f3eff9" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="40" r="7" fill="#ffb800"/></g>
      <g class="ojos"><circle cx="46" cy="90" r="8" fill="#fff"/><circle cx="74" cy="90" r="8" fill="#fff"/><circle cx="47.5" cy="91" r="4" fill="#2a1a3e"/><circle cx="72.5" cy="91" r="4" fill="#2a1a3e"/></g>
      ${boca}
    </g></svg>`;
  if (!calma.matches) {
    const cuerpo = e.querySelector('.cuerpo')!;
    if (animo === 'feliz') {
      createTimeline({ delay: 250 })
        .add(cuerpo, { scaleY: [1, 0.86], duration: 130, ease: 'outQuad' })
        .add(cuerpo, { translateY: [0, -20, 0], scaleY: [0.86, 1.06, 1], duration: 460, ease: 'inOutQuad', loop: 2 });
    } else animate(cuerpo, { translateY: [30, 0], scale: [0.7, 1], duration: 700, ease: 'outElastic(1, .6)' });
    if (animo === 'hola') animate(e.querySelector('.der')!, { rotate: [0, -16, 10, -16, 0], delay: 500, duration: 1100, ease: 'inOutSine' });
  }
  return e;
}

/** Entrada del final: estrellas, puntaje que sube y premios uno tras otro. */
export function animarFinal(hoja: HTMLElement, puntaje: number) {
  if (calma.matches) return;
  const numero = hoja.querySelector<HTMLElement>('.puntaje');
  if (numero) {
    const v = { n: 0 };
    const pinta = () => { numero.textContent = `${Math.round(v.n)}%`; };
    animate(v, { n: puntaje, duration: 800, ease: 'outCubic', onUpdate: pinta, onComplete: () => { v.n = puntaje; pinta(); } });
  }
  const llenas = hoja.querySelectorAll('.premio .llena');
  if (llenas.length) animate(llenas, { scale: [0, 1], rotate: [-120, 0], opacity: [0, 1], delay: stagger(170, { start: 250 }), duration: 900, ease: 'outElastic(1, .5)' });
  const premios = hoja.querySelectorAll('.ganado > *');
  if (premios.length) animate(premios, { translateY: [24, 0], opacity: [0, 1], delay: stagger(140, { start: 750 }), duration: 450, ease: 'outBack' });
  hoja.querySelectorAll('.se-abre').forEach((x, i) => {
    createTimeline({ delay: 1250 + i * 300 })
      .add(x.querySelector('.candado')!, { rotate: [0, -12, 12, -8, 0], duration: 380, ease: 'inOutSine' })
      .add(x.querySelector('.candado path')!, { translateY: [0, -5], rotate: [0, 24], duration: 220, ease: 'outBack' })
      .add(x.querySelector('canvas')!, { filter: ['grayscale(1) opacity(.4)', 'grayscale(0) opacity(1)'], duration: 450, ease: 'outQuad' })
      .add(x.querySelector('.candado')!, { scale: [1, 1.5], opacity: [1, 0], duration: 300, ease: 'inQuad' }, '-=400');
  });
}

/** Los pasos del camino aparecen en orden. */
export function animarCamino(donde: ParentNode) {
  const pasos = donde.querySelectorAll('.paso span');
  if (pasos.length && !calma.matches) animate(pasos, { scale: [0, 1], delay: stagger(70, { start: 120 }), duration: 650, ease: 'outElastic(1, .7)' });
}
