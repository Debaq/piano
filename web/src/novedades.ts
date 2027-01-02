// Lo que cambió, para contarlo una vez a quien ya usaba la app. Al publicar algo que valga la pena, se cambian `ID` y la lista.
const ID = '2027-01-02';
export const NOVEDADES = [
  'Tu racha ahora es una planta. Está arriba, en Aprender: riégala tocando 1 minuto al día. Si la dejas se marchita, y se recupera cuando vuelves.',
  'Grábate tocando: en cualquier canción toca «Grabarme». Al terminar te escuchas, y puedes guardar o enviar el audio.',
  '¿Ya sabes tocar? «Evaluar mi nivel» te adelanta en las lecciones y te da teclas blancas y negras. Está en Mi piano.',
  'Glosario con 45 dibujos que se mueven y suenan, desde dónde va cada dedo hasta la forma sonata. Crece a medida que avanzas y tiene buscador.',
  'Al terminar te digo qué salió bien y qué practicar, también el ritmo.',
  'Mostrar mi piano: toca la primera tecla y la última, y la app se acomoda a él.',
  'Si dejas una lección a medias, sigues desde el mismo compás.',
  'Pasa tu avance a otro aparato con la cámara, sin internet. Está en Mi piano.',
  '245 canciones. Hay 30 nuevas para empezar, como Los pollitos dicen, Arroz con leche y Campana sobre campana.',
  'Muchas partituras muestran ahora matices, ligaduras y pedal.',
  'Las lecciones de la segunda etapa parten más suave, y si algo cuesta hay «Más fácil».',
  'Cantar es más fácil al comienzo, y te digo si subir o bajar.',
  'Recordatorio para practicar, en Mi piano.',
];
const CLAVE = 'novedades';
export const hayNovedades = () => localStorage.getItem(CLAVE) !== ID;
export const novedadesVistas = () => localStorage.setItem(CLAVE, ID);
