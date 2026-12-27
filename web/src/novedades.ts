// Lo que cambió, para contarlo una vez a quien ya usaba la app. Al publicar algo que valga la pena, se cambian `ID` y la lista.
const ID = '2026-12-27b';
export const NOVEDADES = [
  '215 canciones. Entre las nuevas: Monkeys Spinning Monkeys, La primavera y la Marcha Radetzky.',
  'Muchas partituras muestran ahora matices, ligaduras y pedal.',
  'Las lecciones de la segunda etapa parten más suave, y si algo cuesta hay «Más fácil».',
  'Cantar es más fácil al comienzo, y te digo si subir o bajar.',
  'Recordatorio para practicar, en Mi piano.',
];
const CLAVE = 'novedades';
export const hayNovedades = () => localStorage.getItem(CLAVE) !== ID;
export const novedadesVistas = () => localStorage.setItem(CLAVE, ID);
