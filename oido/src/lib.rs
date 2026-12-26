//! Oído avanzado: transcribe piano en vivo con una red neuronal, sin mandar audio a ningún lado.

mod audio;
mod red;

use audio::Audio;
use red::{Lector, Red, TECLAS};
use wasm_bindgen::prelude::*;

const GRAVE: usize = 21;

/// Una nota esperada necesita menos certeza que una equivocada.
const ESPERADA: f32 = 0.35;
const CLARA: f32 = 0.6;
/// Una tecla vuelve a contar cuando su comienzo ya pasó.
const LIBRE: f32 = 0.08;
/// Cuántos cuadros después de una nota se desconfía de sus armónicos.
const ARMONICOS: u8 = 6;
/// Cuánto se permite subir un micrófono bajo.
const REALCE: f32 = 4.0;

#[wasm_bindgen]
pub struct OidoAvanzado {
    audio: Audio,
    red: Red,
    /// Teclas cuyo comienzo ya se avisó.
    avisada: [bool; TECLAS],
    /// Cuadros que quedan de desconfianza por cada tecla recién tocada.
    reciente: [u8; TECLAS],
}

#[wasm_bindgen]
impl OidoAvanzado {
    #[wasm_bindgen(constructor)]
    pub fn new(frecuencia: f32, pesos: &[u8]) -> Result<OidoAvanzado, String> {
        let mut l = Lector(pesos);
        let leer = |l: &mut Lector| {
            (l.bytes(8)? == b"OIDO0001").then_some(())?;
            let audio = Audio::leer(l, frecuencia.round().max(8000.0) as usize)?;
            Some((audio, Red::leer(l)?))
        };
        let (audio, red) = leer(&mut l).filter(|_| l.0.is_empty()).ok_or("El archivo del Oído avanzado está dañado")?;
        Ok(OidoAvanzado { audio, red, avisada: [false; TECLAS], reciente: [0; TECLAS] })
    }

    /// Volumen de entrada, de 0 a 1.
    pub fn nivel(&self) -> f32 {
        (self.audio.nivel * 3.0).min(1.0)
    }

    /// Recibe audio y las notas que podrían sonar. Devuelve las que acaban de tocarse; las que no se esperaban, con 128 sumado.
    pub fn escuchar(&mut self, audio: &[f32], esperadas: &[u8]) -> Vec<u8> {
        self.audio.recibir(audio);
        let mut salida = Vec::new();
        while let Some(mel) = self.audio.cuadro(REALCE) {
            let Some((estado, tocada)) = self.red.paso(&mel) else { continue };
            let espera = |t: usize| esperadas.contains(&((t + GRAVE) as u8));
            self.reciente.iter_mut().for_each(|r| *r = r.saturating_sub(1));
            // Primero las esperadas: sus armónicos no son errores.
            for quiere in [true, false] {
                for t in (0..TECLAS).filter(|t| espera(*t) == quiere) {
                    if tocada[t] < LIBRE {
                        self.avisada[t] = false;
                    }
                    let suena = if quiere { tocada[t] > ESPERADA } else { estado[t] >= 3 && tocada[t] > CLARA && !self.es_armonico(t) };
                    if suena && !self.avisada[t] {
                        self.avisada[t] = true;
                        self.reciente[t] = ARMONICOS;
                        salida.push((t + GRAVE) as u8 + if quiere { 0 } else { 128 });
                    }
                }
            }
        }
        salida
    }
}

impl OidoAvanzado {
    fn es_armonico(&self, t: usize) -> bool {
        [12, 19, 24, 28].iter().any(|d| {
            t.checked_sub(*d).is_some_and(|a| self.reciente[a] > 0) || self.reciente.get(t + d).is_some_and(|r| *r > 0)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pesos() -> Vec<u8> {
        std::fs::read("../web/public/oido-avanzado.bin").unwrap()
    }
    fn leer(f: &str) -> Vec<f32> {
        std::fs::read(f).unwrap().chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect()
    }

    /// Cuadro por cuadro contra el modelo original en PyTorch: OIDO_REFERENCIA=carpeta con .16 y .ref.
    #[test]
    fn igual_al_original() {
        let Ok(dir) = std::env::var("OIDO_REFERENCIA") else { return };
        for n in ["sueltas-sala", "acordes-sala"] {
            let mut o = OidoAvanzado::new(16000.0, &pesos()).unwrap();
            let refe = std::fs::read(format!("{dir}/{n}.ref")).unwrap();
            o.audio.recibir(&leer(&format!("{dir}/{n}.16")));
            let (mut k, mut mal) = (0, 0);
            while let Some(mel) = o.audio.cuadro(1.0) {
                if let Some((e, _)) = o.red.paso(&mel) {
                    mal += (0..TECLAS).filter(|t| e[*t] != refe[k * TECLAS + t]).count();
                    k += 1;
                }
            }
            println!("{n}: {k} cuadros, {mal} estados distintos de {}", k * TECLAS);
            // La compresión a 8 bits por sí sola ya cambia hasta un 3,5 %.
            assert!(mal * 25 < k * TECLAS);
        }
    }

    /// Cuerdas inventadas, con armónicos que se apagan: oye las tres y nada más antes de la primera.
    #[test]
    fn oye_notas() {
        for hz in [44100.0f32, 48000.0] {
            let mut x = vec![0.0f32; (hz * 3.4) as usize];
            for (i, t) in [60, 64, 67].into_iter().enumerate() {
                let (f, desde) = (440.0 * 2f32.powf((t as f32 - 69.0) / 12.0), (hz * (0.6 + 0.8 * i as f32)) as usize);
                for k in 0..(hz * 0.75) as usize {
                    let s = k as f32 / hz;
                    x[desde + k] += (1..=8).map(|a| (std::f32::consts::TAU * f * a as f32 * s).sin() * 0.12 / a as f32 * (-s * (1.5 + a as f32)).exp()).sum::<f32>();
                }
            }
            let mut o = OidoAvanzado::new(hz, &pesos()).unwrap();
            let oidas: Vec<u8> = x.chunks(512).flat_map(|b| o.escuchar(b, &[60, 64, 67])).collect();
            println!("{hz}: {oidas:?}");
            assert!([60, 64, 67].iter().all(|t| oidas.contains(t)));
            // Si se esperaban otras, las tres son errores.
            let mut o = OidoAvanzado::new(hz, &pesos()).unwrap();
            let oidas: Vec<u8> = x.chunks(512).flat_map(|b| o.escuchar(b, &[62])).collect();
            assert!(!oidas.contains(&62) && oidas.contains(&(64 + 128)), "{oidas:?}");
        }
    }

    #[test]
    fn rechaza_archivos_danados() {
        let p = pesos();
        assert!(OidoAvanzado::new(48000.0, &p[..p.len() - 1]).is_err());
        assert!(OidoAvanzado::new(48000.0, b"hola").is_err());
    }
}
