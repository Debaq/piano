//! Oídos para las actividades sin piano: palmas y voz.

use wasm_bindgen::prelude::*;

const TROZO: usize = 128;

/// Oye golpes secos: palmas, chasquidos o golpes en la mesa.
#[wasm_bindgen]
pub struct Palmas {
    frecuencia: f32,
    previas: [f32; 2],
    /// Brillo de los trozos recientes, del más antiguo al más nuevo.
    brillo: [f32; 6],
    fondo: f32,
    /// Trozos que faltan para aceptar otra palma.
    descanso: u32,
}

#[wasm_bindgen]
impl Palmas {
    #[wasm_bindgen(constructor)]
    pub fn new(frecuencia: f32) -> Palmas {
        Palmas { frecuencia, previas: [0.0; 2], brillo: [0.0; 6], fondo: 0.001, descanso: 0 }
    }

    /// Segundos desde el inicio de `audio` en que cayó cada palma.
    pub fn escuchar(&mut self, audio: &[f32]) -> Vec<f32> {
        let mut salida = Vec::new();
        for (n, trozo) in audio.chunks(TROZO).enumerate() {
            // La segunda diferencia deja pasar lo agudo: ni el metrónomo ni la voz brillan como una palma.
            let mut suma = 0.0;
            for &x in trozo {
                let d = x - 2.0 * self.previas[1] + self.previas[0];
                self.previas = [self.previas[1], x];
                suma += d * d;
            }
            let e = (suma / trozo.len() as f32).sqrt();
            // Una palma sube de golpe; una «s» tarda.
            let antes = self.brillo[0].max(self.brillo[1]);
            if self.descanso == 0 && e > (self.fondo * 6.0).max(0.006) && e > antes * 4.0 {
                salida.push((n * TROZO) as f32 / self.frecuencia);
                self.descanso = (0.11 * self.frecuencia / TROZO as f32) as u32;
            }
            self.descanso = self.descanso.saturating_sub(1);
            self.brillo.rotate_left(1);
            self.brillo[5] = e;
            self.fondo += (e.min(self.fondo * 4.0 + 1e-5) - self.fondo) * 0.01;
        }
        salida
    }
}

const VENTANA: usize = 2048;

/// Oye qué nota se canta, por autocorrelación (YIN).
#[wasm_bindgen]
pub struct Voz {
    frecuencia: f32,
    entrada: Vec<f32>,
}

#[wasm_bindgen]
impl Voz {
    #[wasm_bindgen(constructor)]
    pub fn new(frecuencia: f32) -> Voz {
        Voz { frecuencia, entrada: Vec::new() }
    }

    /// Tono cantado, con decimales (60 es el Do central). 0 si nadie canta.
    pub fn escuchar(&mut self, audio: &[f32]) -> f32 {
        self.entrada.extend_from_slice(audio);
        let sobra = self.entrada.len().saturating_sub(VENTANA);
        self.entrada.drain(..sobra);
        let x = &self.entrada;
        if x.len() < VENTANA || (x.iter().map(|v| v * v).sum::<f32>() / VENTANA as f32).sqrt() < 0.004 {
            return 0.0;
        }
        let (corto, largo) = ((self.frecuencia / 1000.0) as usize, ((self.frecuencia / 75.0) as usize).min(VENTANA / 2));
        let n = VENTANA - largo;
        let mut d = vec![1.0f32; largo + 1];
        let mut suma = 0.0;
        for t in 1..=largo {
            let dif: f32 = x[..n].iter().zip(&x[t..t + n]).map(|(a, b)| (a - b) * (a - b)).sum();
            suma += dif;
            d[t] = dif * t as f32 / suma.max(1e-9);
        }
        // El primer valle hondo es el período; los siguientes son sus múltiplos.
        let Some(mut t) = (corto..largo).find(|t| d[*t] < 0.15) else { return 0.0 };
        while t + 1 < largo && d[t + 1] < d[t] {
            t += 1;
        }
        let curva = d[t - 1] - 2.0 * d[t] + d[t + 1];
        let fino = if curva > 0.0 { (0.5 * (d[t - 1] - d[t + 1]) / curva).clamp(-0.5, 0.5) } else { 0.0 };
        69.0 + 12.0 * (self.frecuencia / (t as f32 + fino) / 440.0).log2()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::TAU;

    const HZ: f32 = 48000.0;

    fn azar(s: &mut u32) -> f32 {
        *s = s.wrapping_mul(1664525).wrapping_add(1013904223);
        *s as f32 / u32::MAX as f32 * 2.0 - 1.0
    }

    #[test]
    fn oye_palmas_y_no_el_metronomo_ni_la_voz() {
        let palmas = [1.0f32, 1.5, 1.75, 2.0, 3.0, 3.2, 4.0];
        let (mut s, mut fase) = (5u32, 0.0f32);
        let x: Vec<f32> = (0..(5.0 * HZ) as usize).map(|i| {
            let t = i as f32 / HZ;
            let mut v = azar(&mut s) * 0.0008;
            for p in palmas {
                if t >= p { v += azar(&mut s) * 0.25 * (-(t - p) * 90.0).exp() }
            }
            // Metrónomo cada medio segundo, corrido, y alguien hablando.
            let m = (t + 0.25) % 0.5;
            v += if m < 0.06 { (TAU * 1175.0 * m).sin() * 0.1 * (-m * 60.0).exp() } else { 0.0 };
            fase += TAU * (180.0 + 30.0 * (t * 7.0).sin()) / HZ;
            v + (1..=8).map(|k| (fase * k as f32).sin() / k as f32).sum::<f32>() * 0.02 * (t * 9.0).sin().max(0.0)
        }).collect();
        let mut p = Palmas::new(HZ);
        let oidas: Vec<f32> = x.chunks(512).enumerate().flat_map(|(n, b)| p.escuchar(b).into_iter().map(move |d| n as f32 * 512.0 / HZ + d)).collect();
        println!("palmas: {oidas:?}");
        assert_eq!(oidas.len(), palmas.len());
        assert!(oidas.iter().zip(palmas).all(|(a, b)| (a - b).abs() < 0.01));
    }

    #[test]
    fn oye_la_nota_que_se_canta() {
        for tono in [45.0f32, 48.3, 55.0, 60.0, 64.4, 72.0, 79.0] {
            let f = 440.0 * 2f32.powf((tono - 69.0) / 12.0);
            // Voz con el fundamental débil, como la de un hombre en un micrófono de tablet.
            let x: Vec<f32> = (0..9600).map(|i| {
                let t = i as f32 / HZ;
                (TAU * f * t).sin() * 0.02 + (TAU * 2.0 * f * t).sin() * 0.05 + (TAU * 3.0 * f * t).sin() * 0.03
            }).collect();
            let mut v = Voz::new(HZ);
            let r = x.chunks(512).map(|b| v.escuchar(b)).last().unwrap();
            println!("canta {tono}: oye {r:.2}");
            assert!((r - tono).abs() < 0.15);
        }
        let mut s = 9;
        let ruido: Vec<f32> = (0..9600).map(|_| azar(&mut s) * 0.05).collect();
        let mut v = Voz::new(HZ);
        assert!(ruido.chunks(512).all(|b| v.escuchar(b) == 0.0));
    }
}
