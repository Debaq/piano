//! Motor de práctica: avanza la canción, espera al alumno y evalúa lo que toca.

mod actividades;
mod analisis;
mod cancion;
mod dedos;
mod oido;
mod signos;
mod versiones;
mod silencios;
use cancion::{Cancion, Nota};
use wasm_bindgen::prelude::*;

pub const ESPERA: u8 = 0;
pub const RITMO: u8 = 1;
pub const ESCUCHA: u8 = 2;

const PENDIENTE: u8 = 0;
const ACERTADA: u8 = 1;
const PERDIDA: u8 = 2;
const AUTOMATICA: u8 = 3;

// Ventanas en segundos reales; se escalan por la velocidad.
const ACORDE: f64 = 0.05;
const ANTICIPO_ESPERA: f64 = 1.0;
const VENTANA_RITMO: f64 = 0.2;
const PRECISA: f64 = 0.07;
/// Con micrófono el momento exacto se conoce menos.
const PRECISA_OIDO: f64 = 0.11;
/// Cuánto puede variar un intervalo respecto del pulso propio.
const PAREJO: f64 = 0.35;
/// Con menos intervalos no se puede hablar de pulso.
const INTERVALOS: usize = 6;
const ENTRADA: f64 = 2.0;

#[wasm_bindgen]
pub struct Motor {
    cancion: Cancion,
    /// Digitación que traía la canción; el resto se sugiere.
    dedos_dados: Vec<u8>,
    estados: Vec<u8>,
    errores_compas: Vec<u32>,
    pos: f64,
    velocidad: f64,
    modo: u8,
    manos: u8,
    piano: (u8, u8),
    octava: i8,
    /// Demora de la entrada en segundos reales (el micrófono tarda en reconocer).
    retraso: f64,
    /// Margen para acertar a tiempo, en segundos reales.
    ventana: f64,
    /// Cuenta previa mínima, en segundos de la canción.
    entrada: f64,
    tramo: Option<(usize, usize)>,
    /// El tramo se repite sin fin, en vez de terminar.
    bucle: bool,
    cola_auto: Vec<f64>,
    esperando: bool,
    sucio: bool,
    terminado: bool,
    aciertos: u32,
    limpios: u32,
    precisas: u32,
    perdidas: u32,
    errores: u32,
    /// Segundos reales que lleva andando.
    reloj: f64,
    /// Cuándo se acertó cada nota según `reloj`; NaN si no.
    tocadas: Vec<f64>,
    /// A tiempo: -1 llegó antes, 1 después, 0 justa o sin tocar.
    desfases: Vec<i8>,
}

impl Motor {
    fn nuevo(cancion: Cancion) -> Motor {
        let mut m = Motor {
            dedos_dados: cancion.notas.iter().map(|n| n.dedo).collect(),
            estados: vec![],
            errores_compas: vec![],
            cancion,
            pos: 0.0,
            velocidad: 1.0,
            modo: ESPERA,
            manos: 3,
            piano: (0, 127),
            octava: 0,
            retraso: 0.0,
            ventana: VENTANA_RITMO,
            entrada: 0.0,
            tramo: None,
            bucle: false,
            cola_auto: vec![],
            esperando: false,
            reloj: 0.0,
            tocadas: vec![],
            desfases: vec![],
            sucio: false,
            terminado: false,
            aciertos: 0,
            limpios: 0,
            precisas: 0,
            perdidas: 0,
            errores: 0,
        };
        m.reiniciar();
        m
    }

    fn limites(&self) -> (f64, f64) {
        let c = &self.cancion.compases;
        match self.tramo {
            Some((a, b)) => (c[a], c[b]),
            None => (0.0, f64::INFINITY),
        }
    }

    fn en_tramo(&self, n: &Nota) -> bool {
        let (a, b) = self.limites();
        n.inicio >= a - 1e-6 && n.inicio < b - 1e-6
    }

    fn en_piano(&self, tono: i32) -> bool {
        (self.piano.0 as i32..=self.piano.1 as i32).contains(&tono)
    }

    fn practicada(&self, n: &Nota) -> bool {
        self.modo != ESCUCHA && n.mano & self.manos != 0 && self.en_piano(n.tono as i32) && self.en_tramo(n)
    }

    fn pendientes(&self) -> impl Iterator<Item = (usize, &Nota)> + '_ {
        self.cancion
            .notas
            .iter()
            .enumerate()
            .filter(|(i, n)| self.estados[*i] == PENDIENTE && self.practicada(n))
    }

    /// Próxima nota o acorde que debe tocar el alumno.
    fn grupo(&self) -> Vec<usize> {
        let Some(t) = self.pendientes().next().map(|(_, n)| n.inicio) else {
            return vec![];
        };
        self.pendientes().take_while(|(_, n)| n.inicio <= t + ACORDE).map(|(i, _)| i).collect()
    }

    /// Ya va en la nota que sigue, porque toca más rápido o cortó una larga. Si es la misma tecla puede ser el eco de la anterior: se espera más.
    fn se_adelanta(&self, tono: u8, grupo: &[usize], falta: f64) -> bool {
        let notas = &self.cancion.notas;
        if !grupo.iter().any(|i| notas[*i].tono == tono) {
            return false;
        }
        // La primera de todas vale apenas la toca.
        let Some(ultima) = (0..notas.len()).rev().find(|i| self.estados[*i] == ACERTADA) else { return true };
        let (antes, t) = (notas[ultima].inicio, notas[grupo[0]].inicio);
        let misma = (0..notas.len()).rev().find(|i| self.estados[*i] == ACERTADA && notas[*i].tono == tono && notas[*i].inicio >= antes - ACORDE);
        match misma {
            // Por cable no hay eco: basta con que no sea el mismo golpe.
            Some(i) if self.retraso == 0.0 => self.reloj - self.tocadas[i] > 0.25,
            Some(i) => falta <= 0.65 * (t - antes) && self.reloj - self.tocadas[i] > 0.6,
            None if self.retraso == 0.0 => true,
            None => falta <= 0.8 * (t - antes),
        }
    }

    fn compas_de(&self, t: f64) -> usize {
        let c = &self.cancion.compases;
        c.partition_point(|x| *x <= t + 1e-6).saturating_sub(1).min(self.errores_compas.len() - 1)
    }

    fn rebobinar(&mut self) {
        self.estados = vec![PENDIENTE; self.cancion.notas.len()];
        self.tocadas = vec![f64::NAN; self.cancion.notas.len()];
        self.desfases = vec![0; self.cancion.notas.len()];
        self.reloj = 0.0;
        self.pos = self.limites().0 - self.entrada.max(ENTRADA * self.velocidad);
        self.esperando = false;
        self.sucio = false;
        self.terminado = false;
        self.cola_auto.clear();
    }

    fn perder_hasta(&mut self, limite: f64) {
        let ids: Vec<usize> =
            self.pendientes().take_while(|(_, n)| n.inicio < limite).map(|(i, _)| i).collect();
        for i in ids {
            self.estados[i] = PERDIDA;
            self.perdidas += 1;
            let c = self.compas_de(self.cancion.notas[i].inicio);
            self.errores_compas[c] += 1;
        }
    }

    fn fallar(&mut self, t: f64) -> u8 {
        self.errores += 1;
        self.sucio = true;
        let c = self.compas_de(t);
        self.errores_compas[c] += 1;
        0
    }
}

#[wasm_bindgen]
impl Motor {
    pub fn desde_texto(texto: &str) -> Result<Motor, String> {
        Cancion::desde_texto(texto).map(Motor::nuevo)
    }

    pub fn desde_midi(bytes: &[u8], anacrusa: f64) -> Result<Motor, String> {
        Cancion::desde_midi(bytes, anacrusa).map(Motor::nuevo)
    }

    /// Otra versión de la canción: 1 fácil, 2 desafío. Con 0, la misma.
    pub fn version(&self, cual: u8) -> Motor {
        Motor::nuevo(match cual {
            1 => versiones::facil(&self.cancion),
            2 => versiones::desafio(&self.cancion),
            _ => self.cancion.clone(),
        })
    }

    /// Plano: [tono, inicio, duración, mano] por nota.
    pub fn notas(&self) -> Vec<f64> {
        self.cancion.notas.iter().flat_map(|n| [n.tono as f64, n.inicio, n.duracion, n.mano as f64]).collect()
    }

    /// Dedo de cada nota, de 1 a 5: el que trae la canción o el sugerido. 0 si no cabe en una mano.
    pub fn dedos(&self) -> Vec<u8> {
        dedos::sugerir(&self.cancion.notas, &self.dedos_dados)
    }

    /// Silencios por dibujar: [inicio, negras, mano] cada uno. Con 0 negras, el compás entero.
    pub fn silencios(&self) -> Vec<f64> {
        silencios::silencios(&self.cancion).iter().flat_map(|s| [s.inicio, s.negras, s.mano as f64]).collect()
    }

    /// Signos de expresión: [clase, inicio, fin, mano] cada uno. Las clases están en `signos.rs`.
    pub fn signos(&self) -> Vec<f64> {
        self.cancion.signos.iter().flat_map(|s| [s.clase as f64, s.inicio, s.fin, s.mano as f64]).collect()
    }

    /// Duración de cada nota en negras.
    pub fn negras(&self) -> Vec<f64> {
        self.cancion.notas.iter().map(|n| n.negras).collect()
    }

    pub fn pulsos(&self) -> Vec<f64> {
        self.cancion.pulsos.clone()
    }

    pub fn bemoles(&self) -> bool {
        self.cancion.bemoles
    }

    /// Ajusta la canción a las teclas del piano: la mueve por octavas si así caben más notas.
    /// Las que queden fuera las toca la app. Devuelve cuántas quedaron fuera.
    pub fn ajustar_piano(&mut self, grave: u8, agudo: u8) -> usize {
        self.piano = (grave, agudo);
        let original = |n: &Nota, m: &Motor| n.tono as i32 - 12 * m.octava as i32;
        let fuera = |o: i32, m: &Motor| m.cancion.notas.iter().filter(|n| !m.en_piano(original(n, m) + 12 * o)).count();
        let mejor = [0, 1, -1, 2, -2]
            .into_iter()
            .filter(|o| self.cancion.notas.iter().all(|n| (0..128).contains(&(original(n, self) + 12 * o))))
            .min_by_key(|o| fuera(*o, self))
            .unwrap_or(0);
        let sobran = fuera(mejor, self);
        let cambio = 12 * (mejor - self.octava as i32);
        for n in &mut self.cancion.notas {
            n.tono = (n.tono as i32 + cambio) as u8;
        }
        self.octava = mejor as i8;
        self.reiniciar();
        sobran
    }

    /// Octavas que se movió la canción para caber en el piano.
    pub fn octava(&self) -> i8 {
        self.octava
    }

    pub fn compases(&self) -> Vec<f64> {
        self.cancion.compases.clone()
    }

    pub fn estados(&self) -> Vec<u8> {
        self.estados.clone()
    }

    pub fn errores_por_compas(&self) -> Vec<u32> {
        self.errores_compas.clone()
    }

    /// modo: 0 espera, 1 ritmo, 2 escucha. manos: 1 derecha, 2 izquierda, 3 ambas.
    pub fn configurar(&mut self, modo: u8, manos: u8) {
        self.modo = modo;
        self.manos = manos;
        self.reiniciar();
    }

    pub fn poner_velocidad(&mut self, v: f64) {
        self.velocidad = v.clamp(0.1, 2.0);
    }

    /// Leer sin detenerse: un compás entero de cuenta y más margen para acertar.
    pub fn sin_parar(&mut self) {
        let c = &self.cancion.compases;
        self.entrada = c[1] - c[0] + 0.3;
        self.ventana = 0.28;
        self.reiniciar();
    }

    /// Por compás con notas del alumno: [compás, notas, acertadas].
    pub fn compases_seguidos(&self) -> Vec<u32> {
        let mut v = vec![[0u32; 2]; self.errores_compas.len()];
        for (n, e) in self.cancion.notas.iter().zip(&self.estados) {
            if self.practicada(n) {
                let c = &mut v[self.compas_de(n.inicio)];
                c[0] += 1;
                c[1] += (*e == ACERTADA) as u32;
            }
        }
        v.iter().enumerate().filter(|(_, c)| c[0] > 0).flat_map(|(i, c)| [i as u32, c[0], c[1]]).collect()
    }

    /// Repite los compases [desde, hasta), contados desde 0.
    pub fn repetir(&mut self, desde: usize, hasta: usize) {
        let max = self.cancion.compases.len() - 1;
        let desde = desde.min(max - 1);
        self.tramo = Some((desde, hasta.clamp(desde + 1, max)));
        self.bucle = true;
        self.reiniciar();
    }

    /// Toca solo los compases [desde, hasta) y termina.
    pub fn tramo(&mut self, desde: usize, hasta: usize) {
        self.repetir(desde, hasta);
        self.bucle = false;
    }

    /// Pasa una nota a la otra mano.
    pub fn cambiar_mano(&mut self, i: usize) {
        if let Some(n) = self.cancion.notas.get_mut(i) {
            n.mano = 3 - n.mano;
            self.dedos_dados[i] = 0;
            self.estados[i] = PENDIENTE;
        }
    }

    /// Dificultad de 1 a 10 con esas manos.
    pub fn dificultad(&self, manos: u8) -> f64 {
        analisis::dificultad(&self.cancion, manos)
    }

    /// Parte de la canción (0 a 1) que se puede tocar con dos manos.
    pub fn tocable(&self) -> f64 {
        analisis::tocable(&self.cancion)
    }

    /// Compases donde empieza cada trozo de estudio, más el final.
    pub fn trozos(&self) -> Vec<u32> {
        analisis::trozos(&self.cancion)
    }

    pub fn quitar_repeticion(&mut self) {
        self.tramo = None;
        self.reiniciar();
    }

    pub fn reiniciar(&mut self) {
        self.errores_compas = vec![0; self.cancion.compases.len() - 1];
        (self.aciertos, self.limpios, self.precisas, self.perdidas, self.errores) = (0, 0, 0, 0, 0);
        self.rebobinar();
    }

    /// Avanza `dt` segundos reales.
    pub fn avanzar(&mut self, dt: f64) {
        if self.terminado {
            return;
        }
        self.reloj += dt;
        let mut sig = self.pos + dt * self.velocidad;
        self.esperando = false;
        if self.modo == ESPERA {
            // Quien toca más rápido lleva la música: si se quedara atrás, dejaría de oírle las notas.
            let ultima = self.cancion.notas.iter().zip(&self.estados).rev().find(|(_, e)| **e == ACERTADA);
            if let Some((n, _)) = ultima {
                sig += (n.inicio - sig).max(0.0) * (dt * 8.0).min(1.0);
            }
            let proxima = self.pendientes().next().map(|(_, n)| n.inicio);
            if let Some(t) = proxima {
                if sig >= t {
                    sig = t;
                    self.esperando = true;
                }
            }
        }
        for i in 0..self.cancion.notas.len() {
            let n = &self.cancion.notas[i];
            if n.inicio >= sig {
                break;
            }
            if self.estados[i] == PENDIENTE && self.en_tramo(n) && !self.practicada(n) {
                self.estados[i] = AUTOMATICA;
                let (dura, fuerza) = signos::sonido(&self.cancion.signos, n, self.modo == ESCUCHA);
                self.cola_auto.extend([n.tono as f64, dura / self.velocidad, fuerza]);
            }
        }
        self.pos = sig;
        if self.modo == RITMO {
            self.perder_hasta(self.pos - (self.ventana + self.retraso) * self.velocidad);
        }
        if self.tramo.is_some() {
            let fin = self.limites().1;
            if self.pos >= fin {
                self.perder_hasta(fin);
                if !self.bucle {
                    self.terminado = true;
                    return;
                }
                self.rebobinar();
            }
        } else if self.pos > self.cancion.notas.iter().map(|n| n.inicio + n.duracion).fold(0.0, f64::max) + 0.5 {
            self.terminado = true;
        }
    }

    /// Tecla presionada. 0 error, 1 acierto, 2 acierto preciso, 3 no se evalúa.
    pub fn tocar(&mut self, tono: u8) -> u8 {
        if self.terminado || self.modo == ESCUCHA {
            return 3;
        }
        if self.modo == ESPERA {
            let grupo = self.grupo();
            let Some(&primera) = grupo.first() else { return 3 };
            let t = self.cancion.notas[primera].inicio;
            let falta = t - self.pos;
            if falta > ANTICIPO_ESPERA * self.velocidad && !self.se_adelanta(tono, &grupo, falta) {
                return 3;
            }
            let Some(&i) = grupo.iter().find(|i| self.cancion.notas[**i].tono == tono) else {
                return self.fallar(t);
            };
            self.estados[i] = ACERTADA;
            self.tocadas[i] = self.reloj;
            self.aciertos += 1;
            self.limpios += !self.sucio as u32;
            if grupo.len() == 1 {
                self.sucio = false;
            }
            return 1;
        }
        let ventana = self.ventana * self.velocidad;
        let pos = self.pos - self.retraso * self.velocidad;
        let mejor = self
            .pendientes()
            .filter(|(_, n)| n.tono == tono)
            .map(|(i, n)| (i, (n.inicio - pos).abs()))
            .filter(|(_, d)| *d <= ventana)
            .min_by(|a, b| a.1.total_cmp(&b.1));
        if let Some((i, d)) = mejor {
            self.estados[i] = ACERTADA;
            self.aciertos += 1;
            let precisa = if self.retraso > 0.0 { PRECISA_OIDO } else { PRECISA };
            if d <= precisa * self.velocidad {
                self.precisas += 1;
                return 2;
            }
            self.desfases[i] = if pos < self.cancion.notas[i].inicio { -1 } else { 1 };
            return 1;
        }
        if pos < self.limites().0 - ventana {
            return 3; // compás de entrada
        }
        self.fallar(pos)
    }

    /// Tonos que el alumno debe tocar ahora.
    pub fn esperadas(&self) -> Vec<u8> {
        self.grupo().into_iter().map(|i| self.cancion.notas[i].tono).collect()
    }

    pub fn poner_retraso(&mut self, segundos: f64) {
        self.retraso = segundos;
    }

    /// Tonos que podrían sonar ahora, para el oído del micrófono.
    pub fn cercanas(&self) -> Vec<u8> {
        if self.modo == ESPERA {
            return self.esperadas();
        }
        let pos = self.pos - self.retraso * self.velocidad;
        let mut v: Vec<u8> =
            self.pendientes().filter(|(_, n)| (n.inicio - pos).abs() < 0.3 * self.velocidad).map(|(_, n)| n.tono).collect();
        v.dedup();
        v
    }

    /// Tonos ya acertados que se tocan junto a los de `cercanas`: al repetir un acorde vuelven a sonar.
    pub fn acertadas_cerca(&self) -> Vec<u8> {
        let (desde, hasta) = if self.modo == ESPERA {
            let Some(&i) = self.grupo().first() else { return vec![] };
            let t = self.cancion.notas[i].inicio;
            (t - ACORDE, t + ACORDE)
        } else {
            let pos = self.pos - self.retraso * self.velocidad;
            (pos - 0.6 * self.velocidad, pos + 0.3 * self.velocidad)
        };
        let mut v: Vec<u8> = self.cancion.notas.iter().zip(&self.estados)
            .filter(|(n, e)| **e == ACERTADA && n.inicio >= desde && n.inicio <= hasta)
            .map(|(n, _)| n.tono).collect();
        v.dedup();
        v
    }

    /// Notas que debe hacer sonar la app: [tono, duración real, volumen respecto de lo normal] por nota.
    pub fn sacar_automaticas(&mut self) -> Vec<f64> {
        std::mem::take(&mut self.cola_auto)
    }

    pub fn posicion(&self) -> f64 {
        self.pos
    }
    pub fn esperando(&self) -> bool {
        self.esperando
    }
    pub fn terminado(&self) -> bool {
        self.terminado
    }
    pub fn aciertos(&self) -> u32 {
        self.aciertos
    }
    pub fn precisas(&self) -> u32 {
        self.precisas
    }
    pub fn perdidas(&self) -> u32 {
        self.perdidas
    }
    pub fn errores(&self) -> u32 {
        self.errores
    }

    /// A tiempo, por nota: -1 llegó antes, 1 después, 0 justa o sin tocar.
    pub fn desfases(&self) -> Vec<i8> {
        self.desfases.clone()
    }

    /// Paso a paso: qué tan parejo fue el ritmo respecto del pulso del propio alumno, a la velocidad que sea.
    /// [porcentaje de intervalos parejos, compases donde cambió (desde 0), del peor al menor]. Vacío si hay muy pocas notas.
    pub fn pulso(&self) -> Vec<f64> {
        // Un acorde cuenta desde su primera nota.
        let mut golpes: Vec<(f64, f64)> = vec![];
        for (n, &t) in self.cancion.notas.iter().zip(&self.tocadas) {
            if t.is_nan() {
                continue;
            }
            match golpes.last_mut() {
                Some(g) if n.inicio <= g.0 + ACORDE => g.1 = g.1.min(t),
                _ => golpes.push((n.inicio, t)),
            }
        }
        if golpes.len() <= INTERVALOS {
            return vec![];
        }
        let mut razones: Vec<f64> = golpes.windows(2).map(|g| (g[1].1 - g[0].1) / (g[1].0 - g[0].0)).collect();
        razones.sort_by(f64::total_cmp);
        let propio = razones[razones.len() / 2];
        // Las notas muy cortas se miden con un margen fijo.
        let minimo = if self.retraso > 0.0 { 0.15 } else { 0.08 };
        let (mut parejos, mut fuera) = (0, vec![0.0; self.errores_compas.len()]);
        for g in golpes.windows(2) {
            let debia = (g[1].0 - g[0].0) * propio;
            let sobra = g[1].1 - g[0].1 - debia;
            if sobra.abs() <= (debia * PAREJO).max(minimo) {
                parejos += 1;
            } else {
                // Si se demoró, fue buscando la que venía; si se apuró, cortó la que sonaba.
                fuera[self.compas_de(if sobra > 0.0 { g[1].0 } else { g[0].0 })] += sobra.abs();
            }
        }
        let mut malos: Vec<usize> = (0..fuera.len()).filter(|i| fuera[*i] > 0.0).collect();
        malos.sort_by(|a, b| fuera[*b].total_cmp(&fuera[*a]));
        let mut v = vec![100.0 * parejos as f64 / (golpes.len() - 1) as f64];
        v.extend(malos.iter().map(|i| *i as f64));
        v
    }

    /// Porcentaje 0–100. En espera: notas acertadas al primer intento.
    pub fn puntaje(&self) -> f64 {
        let (bien, total) = if self.modo == ESPERA {
            (self.limpios, self.aciertos)
        } else {
            (self.aciertos, self.aciertos + self.perdidas + self.errores)
        };
        if total == 0 { 0.0 } else { 100.0 * bien as f64 / total as f64 }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SIMPLE: &str = "bpm=60\nD: C4 D4 E4 F4 | G4:4 |\nI: C3+E3:4 | G3:4 |";

    fn correr(m: &mut Motor, seg: f64) {
        for _ in 0..(seg * 100.0) as usize {
            m.avanzar(0.01);
        }
    }

    #[test]
    fn midi_sin_duracion_tiene_un_compas() {
        let b = [b"MThd\0\0\0\x06\0\0\0\x01\x01\xe0MTrk\0\0\0\x0c".as_slice(), &[0, 0x90, 60, 80, 0, 0x80, 60, 0, 0, 0xff, 0x2f, 0]].concat();
        let m = Motor::desde_midi(&b, 0.0).unwrap();
        assert_eq!(m.compases().len(), 2);
        m.silencios();
        m.version(1).trozos();
    }

    #[test]
    fn notacion() {
        let c = Cancion::desde_texto(SIMPLE).unwrap();
        assert_eq!(c.notas.len(), 8);
        assert_eq!(c.compases, vec![0.0, 4.0, 8.0]);
        assert_eq!(c.notas.iter().map(|n| n.tono).collect::<Vec<_>>()[..3], [48, 52, 60]);
        assert!(Cancion::desde_texto("D: C4 D4 |").is_err());
        assert!(Cancion::desde_texto("D: H4").is_err());
    }

    #[test]
    fn canciones_incluidas_cuadran() {
        let mut n = 0;
        let dir = |d| std::fs::read_dir(format!("{}/../web/src/{d}", env!("CARGO_MANIFEST_DIR"))).unwrap();
        for f in dir("canciones").chain(dir("lecciones")) {
            let ruta = f.unwrap().path();
            let bytes = std::fs::read(&ruta).unwrap();
            let c = if ruta.extension().unwrap() == "mid" {
                Cancion::desde_midi(&bytes, 0.0)
            } else {
                Cancion::desde_texto(std::str::from_utf8(&bytes).unwrap())
            }
            .unwrap_or_else(|e| panic!("{ruta:?}: {e}"));
            let cuenta = |m| c.notas.iter().filter(|n| n.mano == m).count();
            let d = |m| analisis::dificultad(&c, m);
            println!("D {:.1} toc {:.2} (d {:.1} i {:.1}) {:?} der={} izq={} dur={:.0}s trozos={:?}", d(3), analisis::tocable(&c), d(1), d(2), ruta.file_name().unwrap(), cuenta(1), cuenta(2), c.compases.last().unwrap(), analisis::trozos(&c));
            n += 1;
        }
        assert!(n > 0);
    }

    #[test]
    fn digitacion() {
        let c = Cancion::desde_texto("posD=C4\nposI=C3\nD: C4 G4 A4 F#4@3\nI: C3 G3 -:2").unwrap();
        let dedo = |t| c.notas.iter().find(|n| n.tono == t).unwrap().dedo;
        assert_eq!([60, 67, 69, 66, 48, 55].map(dedo), [1, 5, 0, 3, 5, 1]);
        assert!(!c.bemoles && Cancion::desde_texto("D: Bb4:4").unwrap().bemoles);
        assert_eq!(c.pulsos.len(), 5);
    }

    #[test]
    fn se_ajusta_al_piano() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap(); // de Do3 (48) a Sol4 (67)
        assert_eq!((m.ajustar_piano(48, 72), m.octava()), (0, 0));
        assert_eq!((m.ajustar_piano(60, 84), m.octava()), (0, 1));
        assert_eq!(m.notas()[0], 60.0);
        assert_eq!((m.ajustar_piano(60, 67), m.octava()), (3, 0));
        correr(&mut m, 3.0);
        assert_eq!(m.esperadas(), vec![60]);
        assert_eq!((m.ajustar_piano(21, 108), m.octava(), m.notas()[0]), (0, 0, 48.0));
    }

    #[test]
    fn signos_de_expresion() {
        let m = Motor::desde_texto("bpm=60\nD: p ( C4 D4 ) E4' F4^ | < G4:2 A4:2 | f C5:4 |\nI: Ped C3:4 * | Ped F2:4 * | C3:4 |").unwrap();
        let s = m.signos();
        let de = |c: u8| s.chunks(4).filter(|x| x[0] == c as f64).map(|x| (x[1], x[2], x[3])).collect::<Vec<_>>();
        assert_eq!(de(signos::LIGADURA), [(0.0, 1.0, 1.0)]);
        assert_eq!(de(signos::STACCATO), [(2.0, 2.0, 1.0)]);
        assert_eq!(de(signos::ACENTO), [(3.0, 3.0, 1.0)]);
        assert_eq!(de(signos::CRESCENDO), [(4.0, 8.0, 1.0)]);
        assert_eq!(de(signos::PEDAL), [(0.0, 4.0, 2.0), (4.0, 8.0, 2.0)]);
        assert_eq!((de(11), de(13)), (vec![(0.0, 0.0, 1.0)], vec![(8.0, 8.0, 1.0)]));
        // Al escuchar: el staccato es corto salvo bajo el pedal, y el volumen crece hasta el forte.
        let suena = |t: f64, pedal| signos::sonido(&m.cancion.signos, m.cancion.notas.iter().find(|n| n.inicio == t && n.mano == 1).unwrap(), pedal);
        assert_eq!((suena(2.0, false).0, suena(2.0, true).0), (0.45, 2.0));
        assert!((suena(3.0, false).1 - 0.845).abs() < 1e-9);
        assert!((suena(6.0, false).1 - 0.95).abs() < 1e-9 && suena(8.0, false).1 == 1.25);
        for malo in ["D: ( C4", "D: C4 )", "D: < C4", "D: * C4", "D: Ped C4", "D: Ped *", "D: ! C4"] {
            assert!(Cancion::desde_texto(malo).is_err(), "{malo}");
        }
    }

    #[test]
    fn une_voces_duplicadas() {
        let c = Cancion::desde_texto("bpm=60\nD: C4 D4\nI: C4:2").unwrap();
        assert_eq!(c.notas.len(), 2);
        assert_eq!(c.notas[0].duracion, 2.0);
    }

    #[test]
    fn espera_hasta_la_nota_correcta() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(ESPERA, 1);
        correr(&mut m, 5.0);
        assert!(m.esperando());
        assert_eq!(m.posicion(), 0.0);
        assert_eq!(m.esperadas(), vec![60]);
        assert_eq!(m.tocar(61), 0);
        assert_eq!(m.tocar(60), 1);
        correr(&mut m, 5.0);
        assert_eq!(m.posicion(), 1.0);
        assert_eq!(m.sacar_automaticas(), vec![48.0, 4.0, 1.0, 52.0, 4.0, 1.0]);
        for t in [62, 64, 65, 67] {
            assert_eq!(m.tocar(t), 1);
            correr(&mut m, 5.0);
        }
        assert!(m.terminado());
        assert_eq!(m.puntaje(), 80.0);
        assert_eq!(m.errores_por_compas(), vec![1, 0]);
    }

    #[test]
    fn acorde_pide_todas_las_notas() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        correr(&mut m, 3.0);
        assert_eq!(m.esperadas(), vec![48, 52, 60]);
        m.tocar(60);
        m.tocar(48);
        correr(&mut m, 1.0);
        assert_eq!(m.posicion(), 0.0);
        m.tocar(52);
        correr(&mut m, 0.5);
        assert!(m.posicion() > 0.4);
    }

    #[test]
    fn sin_parar_cuenta_un_compas_y_deja_volver_a_entrar() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(RITMO, 1);
        m.sin_parar();
        assert!((m.posicion() + 4.3).abs() < 1e-9);
        // Se pierde el primer compás entero y entra en el segundo, un cuarto de segundo tarde.
        correr(&mut m, 4.3 + 4.25);
        assert_eq!(m.tocar(67), 1);
        correr(&mut m, 6.0);
        assert!(m.terminado());
        assert_eq!(m.compases_seguidos(), vec![0, 4, 0, 1, 1, 1]);
    }

    const ESCALA: &str = "bpm=60\nD: C4 D4 E4 F4 | G4:2 F4 E4 | D4 E4 F4 D4 | C4:4 |";

    /// Toca la escala paso a paso; `segundos` dice cuánto pasa entre una nota y la que sigue.
    fn al_pulso(segundos: impl Fn(usize, f64) -> f64) -> Motor {
        let mut m = Motor::desde_texto(ESCALA).unwrap();
        m.configurar(ESPERA, 1);
        correr(&mut m, 2.5);
        let n = m.cancion.notas.clone();
        for i in 0..n.len() {
            assert_eq!(m.tocar(n[i].tono), 1, "nota {i}");
            if i + 1 < n.len() {
                correr(&mut m, segundos(i, n[i + 1].inicio - n[i].inicio));
            }
        }
        m
    }

    #[test]
    fn el_pulso_propio_vale_a_cualquier_velocidad() {
        for paso in [0.4, 1.0, 2.5] {
            assert_eq!(al_pulso(|_, s| s * paso).pulso(), vec![100.0], "a {paso}");
        }
    }

    #[test]
    fn el_ritmo_irregular_dice_donde() {
        // Se demora buscando la primera del tercer compás.
        let v = al_pulso(|i, s| if i == 6 { 3.0 } else { s }).pulso();
        assert_eq!((v[0] as i32, v[1]), (90, 2.0));
        // Toca la blanca del segundo compás como negra.
        let v = al_pulso(|i, s| if i == 4 { 1.0 } else { s }).pulso();
        assert_eq!((v[0] as i32, v[1]), (90, 1.0));
        // Sin ritmo alguno no pasa por parejo.
        assert!(al_pulso(|i, _| [0.5, 1.4, 0.9, 2.2][i % 4]).pulso()[0] < 60.0);
    }

    #[test]
    fn quien_toca_mas_rapido_no_pierde_notas() {
        let mut m = Motor::desde_texto("bpm=60\nD: C4:4 | C4:2 C4:2 | D4:4 | D4:4 |").unwrap();
        m.configurar(ESPERA, 1);
        m.poner_velocidad(0.7);
        // La primera vale aunque la cuenta no termine.
        for (tono, espera) in [(60, 2.9), (60, 1.5), (60, 1.5), (62, 2.9), (62, 0.0)] {
            assert_eq!(m.tocar(tono), 1);
            correr(&mut m, espera);
        }
        // Con micrófono, el eco de la misma tecla, recién tocada, no cuenta.
        let mut m = Motor::desde_texto("bpm=60\nD: C4:4 | C4:4 |").unwrap();
        m.configurar(ESPERA, 1);
        m.poner_retraso(0.1);
        assert_eq!(m.tocar(60), 1);
        correr(&mut m, 0.5);
        assert_eq!(m.tocar(60), 3);
    }

    #[test]
    fn dice_si_llega_antes_o_despues() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(RITMO, 1);
        correr(&mut m, 2.0);
        m.tocar(60);
        correr(&mut m, 0.85);
        m.tocar(62);
        correr(&mut m, 1.3);
        m.tocar(64);
        assert_eq!(m.aciertos(), 3);
        let d = m.desfases();
        let de = |t: u8| d[m.cancion.notas.iter().position(|n| n.tono == t).unwrap()];
        assert_eq!([de(60), de(62), de(64), de(65)], [0, -1, 1, 0]);
    }

    #[test]
    fn ritmo_no_espera() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(RITMO, 1);
        correr(&mut m, 2.0);
        assert_eq!(m.tocar(60), 2);
        correr(&mut m, 1.15);
        assert_eq!(m.tocar(62), 1);
        correr(&mut m, 9.0);
        assert!(m.terminado());
        assert_eq!((m.aciertos(), m.perdidas()), (2, 3));
        assert_eq!(m.puntaje(), 40.0);
    }

    #[test]
    fn compensa_la_demora_del_microfono() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(RITMO, 1);
        m.poner_retraso(0.1);
        correr(&mut m, 2.1);
        assert_eq!(m.cercanas(), vec![60]);
        assert_eq!(m.tocar(60), 2);
        correr(&mut m, 1.15); // llega 0,25 s tarde, pero 0,1 es del micrófono
        assert_eq!(m.tocar(62), 1);
    }

    #[test]
    fn corrige_la_mano() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.cambiar_mano(2); // el Do4 pasa a la izquierda
        m.configurar(ESPERA, 1);
        assert_eq!(m.esperadas(), vec![62]);
        m.configurar(ESPERA, 2);
        assert_eq!(m.esperadas(), vec![48, 52, 60]);
    }

    #[test]
    fn un_tramo_termina() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(ESPERA, 1);
        m.tramo(0, 1);
        for t in [60, 62, 64, 65] {
            correr(&mut m, 3.0);
            assert_eq!(m.tocar(t), 1);
        }
        correr(&mut m, 2.0);
        assert!(m.terminado());
        assert_eq!(m.puntaje(), 100.0);
    }

    /// Junta las manos de piezas que ya las traen separadas y mide si las recupera.
    #[test]
    fn separa_las_manos() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../web/src/canciones");
        let mut suma = 0.0;
        let piezas = ["minueto", "elisa", "gimnopedia", "candor", "mozart", "entertainer", "claro"];
        for f in piezas {
            let c = Cancion::desde_midi(&std::fs::read(format!("{dir}/{f}.mid")).unwrap(), 0.0).unwrap();
            let mut mezcla = c.notas.clone();
            analisis::separar_manos(&mut mezcla);
            suma += mezcla.iter().zip(&c.notas).filter(|(a, b)| a.mano == b.mano).count() as f64 / c.notas.len() as f64;
        }
        println!("manos: {:.2}", suma / piezas.len() as f64);
        assert!(suma / piezas.len() as f64 > 0.85);
    }

    #[test]
    #[ignore]
    fn afinar_separador() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../web/src/canciones");
        let piezas: Vec<Cancion> = std::fs::read_dir(dir).unwrap().filter_map(|f| {
            let p = f.unwrap().path();
            (p.extension().unwrap() == "mid").then(|| Cancion::desde_midi(&std::fs::read(p).unwrap(), 0.0).unwrap())
        }).collect();
        for a in [0.1, 0.2, 0.35, 0.5, 0.8, 1.2] {
            for b in [0.03, 0.08, 0.15, 0.3, 0.6] {
                let r: Vec<f64> = piezas.iter().map(|c| {
                    let mut m = c.notas.clone();
                    analisis::separar_con(&mut m, [a, b]);
                    m.iter().zip(&c.notas).filter(|(x, y)| x.mano == y.mano).count() as f64 / m.len() as f64
                }).collect();
                println!("AF {:.3} min {:.2} pesos {a} {b}", r.iter().sum::<f64>() / r.len() as f64, r.iter().cloned().fold(1.0, f64::min));
            }
        }
        let corte: f64 = piezas.iter().map(|c| c.notas.iter().filter(|n| (n.tono >= 60) == (n.mano == 1)).count() as f64 / c.notas.len() as f64).sum::<f64>() / piezas.len() as f64;
        println!("AF {corte:.3} cortando en Do central");
    }

    #[test]
    fn repite_el_tramo() {
        let mut m = Motor::desde_texto(SIMPLE).unwrap();
        m.configurar(ESPERA, 1);
        m.repetir(1, 2);
        for _ in 0..3 {
            correr(&mut m, 3.0);
            assert_eq!(m.esperadas(), vec![67]);
            assert_eq!(m.tocar(67), 1);
            correr(&mut m, 4.1);
        }
        assert!(!m.terminado());
        assert_eq!(m.aciertos(), 3);
    }

    #[test]
    fn lee_midi_con_cambio_de_tempo() {
        // 480 ticks por negra; 120 bpm, luego 60 bpm desde la segunda negra.
        let pista: &[u8] = &[
            0, 0x90, 60, 80, 0x83, 0x60, 0x80, 60, 0, // Do, una negra
            0, 0xFF, 0x51, 3, 0x0F, 0x42, 0x40, // 60 bpm
            0, 0x90, 40, 80, 0x83, 0x60, 0x90, 40, 0, // Mi grave
            0, 0xFF, 0x2F, 0,
        ];
        let mut b = b"MThd\0\0\0\x06\0\0\0\x01\x01\xE0MTrk".to_vec();
        b.extend((pista.len() as u32).to_be_bytes());
        b.extend(pista);
        let c = Cancion::desde_midi(&b, 0.0).unwrap();
        assert_eq!(c.notas[0], Nota { tono: 60, inicio: 0.0, duracion: 0.5, mano: 1, dedo: 0, negras: 1.0 });
        assert_eq!(c.notas[1], Nota { tono: 40, inicio: 0.5, duracion: 1.0, mano: 2, dedo: 0, negras: 1.0 });
        assert_eq!(c.compases, vec![0.0, 3.5]);
        assert_eq!(Cancion::desde_midi(&b, 1.0).unwrap().compases, vec![0.0, 0.5, 4.5]);
        assert!(Cancion::desde_midi(b"basura", 0.0).is_err());
    }
}
