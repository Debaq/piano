//! Del micrófono a lo que espera la red: 16 kHz y 229 bandas mel en logaritmo cada 32 ms.

use crate::red::{Lector, MELES};
use std::f32::consts::{PI, TAU};

const VENTANA: usize = 2048;
pub const SALTO: usize = 512;

/// Cambia la frecuencia de muestreo con un filtro sinc por fases.
struct Remuestreo {
    baja: usize,
    sube: usize,
    fases: Vec<Vec<f32>>,
    cola: Vec<f32>,
    /// Fase de la próxima muestra de salida.
    fase: usize,
}

impl Remuestreo {
    fn new(frecuencia: usize) -> Remuestreo {
        let mcd = |mut a: usize, mut b: usize| { while b > 0 { (a, b) = (b, a % b); } a };
        let g = mcd(frecuencia, 16000);
        let (baja, sube) = (frecuencia / g, 16000 / g);
        let corte = (7600.0 / frecuencia as f32).min(0.475);
        let n = ((16.0 / corte) as usize).next_multiple_of(2);
        let fases = (0..sube).map(|f| {
            let mut h: Vec<f32> = (0..n).map(|i| {
                let x = i as f32 - (n / 2 - 1) as f32 - f as f32 / sube as f32;
                let s = if x.abs() < 1e-6 { 1.0 } else { (TAU * corte * x).sin() / (TAU * corte * x) };
                s * (0.5 + 0.5 * (PI * (x / (n / 2) as f32).clamp(-1.0, 1.0)).cos())
            }).collect();
            let suma: f32 = h.iter().sum();
            h.iter_mut().for_each(|v| *v /= suma);
            h
        }).collect();
        Remuestreo { baja, sube, fases, cola: Vec::new(), fase: 0 }
    }
    fn pasar(&mut self, x: &[f32], y: &mut Vec<f32>) {
        self.cola.extend_from_slice(x);
        let n = self.fases[0].len();
        let mut i = 0;
        while i + n + self.baja / self.sube < self.cola.len() {
            y.push(self.fases[self.fase].iter().zip(&self.cola[i..]).map(|(a, b)| a * b).sum());
            self.fase += self.baja;
            i += self.fase / self.sube;
            self.fase %= self.sube;
        }
        self.cola.drain(..i);
    }
}

pub struct Audio {
    remuestreo: Option<Remuestreo>,
    muestras: Vec<f32>,
    ventana: Vec<f32>,
    /// Desde qué banda y con qué pesos se suma cada mel.
    meles: Vec<(usize, Vec<f32>)>,
    /// Lo más fuerte que ha sonado, con caída lenta.
    tope: f32,
    pub nivel: f32,
}

impl Audio {
    pub fn leer(l: &mut Lector, frecuencia: usize) -> Option<Audio> {
        let mut meles = Vec::new();
        for _ in 0..MELES {
            let (a, n) = (l.u16()?, l.u16()?);
            meles.push((a, l.f32s(n)?));
        }
        Some(Audio {
            remuestreo: (frecuencia != 16000).then(|| Remuestreo::new(frecuencia)),
            muestras: vec![0.0; VENTANA - SALTO],
            ventana: (0..VENTANA).map(|i| 0.5 - 0.5 * (TAU * i as f32 / VENTANA as f32).cos()).collect(),
            meles, tope: 0.0, nivel: 0.0,
        })
    }

    pub fn recibir(&mut self, x: &[f32]) {
        match &mut self.remuestreo {
            Some(r) => r.pasar(x, &mut self.muestras),
            None => self.muestras.extend_from_slice(x),
        }
    }

    /// El próximo cuadro, si ya hay audio para él. `realce` es cuánto se permite subir un micrófono bajo.
    pub fn cuadro(&mut self, realce: f32) -> Option<Vec<f32>> {
        if self.muestras.len() < VENTANA {
            return None;
        }
        let pico = self.muestras[VENTANA - SALTO..VENTANA].iter().fold(0.0f32, |m, v| m.max(v.abs()));
        self.nivel = pico.max(self.nivel * 0.8);
        self.tope = pico.max(self.tope * 0.997);
        let sube = (0.3 / self.tope.max(1e-6)).clamp(1.0, realce.max(1.0));
        let mut re: Vec<f32> = self.muestras.iter().zip(&self.ventana).map(|(a, b)| a * b * sube).collect();
        let mut im = vec![0.0; VENTANA];
        fft(&mut re, &mut im);
        let e: Vec<f32> = (0..=VENTANA / 2).map(|i| (re[i] * re[i] + im[i] * im[i]).sqrt()).collect();
        self.muestras.drain(..SALTO);
        Some(self.meles.iter().map(|(a, w)| w.iter().zip(&e[*a..]).map(|(w, e)| w * e).sum::<f32>().max(1e-5).ln()).collect())
    }
}

/// FFT de base 2 en el lugar.
fn fft(re: &mut [f32], im: &mut [f32]) {
    let n = re.len();
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j |= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut largo = 2;
    while largo <= n {
        let giros: Vec<(f32, f32)> = (0..largo / 2).map(|k| (-TAU * k as f32 / largo as f32).sin_cos()).collect();
        for i in (0..n).step_by(largo) {
            for (k, (s, c)) in giros.iter().enumerate() {
                let (a, b) = (i + k, i + k + largo / 2);
                let (x, y) = (re[b] * c - im[b] * s, re[b] * s + im[b] * c);
                (re[b], im[b]) = (re[a] - x, im[a] - y);
                re[a] += x;
                im[a] += y;
            }
        }
        largo *= 2;
    }
}
