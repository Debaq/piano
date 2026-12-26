// Animaciones de una sola vez con anime.js, y los personajes. Lo que se repite sin fin va en CSS.
import { animate, createTimeline, stagger } from 'animejs';
import { ELENCO, type Animo, type Quien } from './elenco';

export const calma = matchMedia('(prefers-reduced-motion: reduce)');

/** Un personaje del elenco, de cuerpo entero. */
export function mascota(quien: Quien = 'tempo', animo: Animo = 'hola') {
  const e = document.createElement('div');
  e.className = `mascota ${animo}`;
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<svg viewBox="0 0 120 146"><ellipse cx="60" cy="139" rx="42" ry="5" fill="#2a1a3e22"/><g class="cuerpo">${ELENCO[quien].dibujo(animo)}</g></svg>`;
  if (!calma.matches) {
    const cuerpo = e.querySelector('.cuerpo')!;
    if (animo === 'feliz') {
      createTimeline({ delay: 250 })
        .add(cuerpo, { scaleY: [1, 0.86], duration: 130, ease: 'outQuad' })
        .add(cuerpo, { translateY: [0, -20, 0], scaleY: [0.86, 1.06, 1], duration: 460, ease: 'inOutQuad', loop: 2 });
    } else animate(cuerpo, { translateY: [30, 0], scale: [0.7, 1], duration: 700, ease: 'outElastic(1, .6)' });
    const brazo = e.querySelector('.der');
    if (animo === 'hola' && brazo?.getAttribute('d')) animate(brazo, { rotate: [0, -16, 10, -16, 0], delay: 500, duration: 1100, ease: 'inOutSine' });
  }
  return e;
}

/** Entrada del final: estrellas, puntaje que sube y premios uno tras otro. */
export function animarFinal(hoja: HTMLElement, puntaje: number) {
  if (calma.matches) return;
  const numero = [...hoja.querySelectorAll<HTMLElement>('.puntaje')].find(e => e.textContent!.endsWith('%'));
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
