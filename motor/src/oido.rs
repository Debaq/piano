//! Oído: reconoce por micrófono si sonaron las notas esperadas.
//!
//! No transcribe cualquier música. En cada ataque compara el espectro con el de justo antes
//! y mira qué notas esperadas ganaron energía en sus armónicos.

use wasm_bindgen::prelude::*;

const VENTANA: usize = 4096;
const SALTO: usize = 512;
/// Saltos entre el espectro de referencia y el actual.
const ATRAS: usize = 6;
const MIN_TONO: usize = 28;
const MAX_TONO: usize = 100;

#[wasm_bindgen]
pub struct Oido {
    hz_por_banda: f32,
    entrada: Vec<f32>,
    ventana: Vec<f32>,
    historia: Vec<Vec<f32>>,
    ruido: f32,
    nivel: f32,
    energia_previa: f32,
    /// Volumen reciente, con caída lenta: un apagador no cuenta como ataque.
    reciente: f32,
    /// Saltos que faltan para cerrar el ataque en curso.
    ataque: usize,
    descanso: [u8; 128],
    dichas: [bool; 128],
    base: Vec<f32>,
    /// Cuánto se aparta el piano de La 440, en centésimas de semitono.
    afinacion: f32,
    /// Fuerza habitual de cada tecla con este piano y este micrófono.
    referencia: [f32; 128],
    /// Volumen de la tecla más débil del entrenamiento.
    piso: f32,
    /// (tono, desviación, fuerza, volumen) de cada tecla entrenada.
    ensayo: Vec<(u8, f32, f32, f32)>,
    entrenando: bool,
}

#[wasm_bindgen]
impl Oido {
    #[wasm_bindgen(constructor)]
    pub fn new(frecuencia: f32) -> Oido {
        let ventana = (0..VENTANA)
            .map(|i| 0.5 - 0.5 * (std::f32::consts::TAU * i as f32 / VENTANA as f32).cos())
            .collect();
        Oido {
            hz_por_banda: frecuencia / VENTANA as f32,
            entrada: Vec::new(),
            ventana,
            historia: Vec::new(),
            ruido: 1e-4,
            nivel: 0.0,
            energia_previa: 0.0,
            reciente: 0.0,
            ataque: 0,
            descanso: [0; 128],
            dichas: [false; 128],
            base: Vec::new(),
            afinacion: 0.0,
            referencia: [1.0; 128],
            piso: 0.0,
            ensayo: Vec::new(),
            entrenando: false,
        }
    }

    /// Volumen de entrada, de 0 a 1.
    pub fn nivel(&self) -> f32 {
        (self.nivel * 8.0).min(1.0)
    }

    /// Recibe audio y las notas esperadas. Devuelve tonos recién tocados;
    /// los que no se esperaban vienen sumados a 128.
    pub fn escuchar(&mut self, audio: &[f32], esperadas: &[u8]) -> Vec<u8> {
        self.entrada.extend_from_slice(audio);
        let mut salida = Vec::new();
        while self.entrada.len() >= VENTANA {
            self.paso(esperadas, &mut salida);
            self.entrada.drain(..SALTO);
        }
        salida
    }

    /// Empieza un entrenamiento desde cero.
    pub fn entrenar(&mut self) {
        (self.afinacion, self.piso, self.referencia) = (0.0, 0.0, [1.0; 128]);
        self.ensayo.clear();
        self.entrenando = true;
    }

    /// Cierra el entrenamiento y devuelve el perfil para guardarlo.
    pub fn terminar_entrenamiento(&mut self) -> Vec<f32> {
        self.entrenando = false;
        let mut perfil = vec![mediana(self.ensayo.iter().map(|e| e.1).collect())];
        perfil.push(self.ensayo.iter().map(|e| e.3).fold(f32::INFINITY, f32::min));
        let mut puntos = self.ensayo.clone();
        puntos.sort_by_key(|e| e.0);
        puntos.dedup_by_key(|e| e.0);
        perfil.extend(puntos.iter().flat_map(|e| [e.0 as f32, e.2]));
        self.cargar_perfil(&perfil);
        perfil
    }

    /// Perfil: [afinación, piso, tono, fuerza, tono, fuerza, ...].
    pub fn cargar_perfil(&mut self, perfil: &[f32]) {
        if perfil.len() < 4 || perfil.iter().any(|x| !x.is_finite()) {
            return;
        }
        (self.afinacion, self.piso) = (perfil[0].clamp(-60.0, 60.0), perfil[1]);
        let puntos: Vec<(f32, f32)> = perfil[2..].chunks_exact(2).map(|p| (p[0], p[1].max(1e-6).ln())).collect();
        for (t, r) in self.referencia.iter_mut().enumerate() {
            let t = t as f32;
            let k = puntos.partition_point(|p| p.0 <= t);
            *r = match (k.checked_sub(1).map(|i| puntos[i]), puntos.get(k)) {
                (Some(a), Some(b)) => a.1 + (b.1 - a.1) * (t - a.0) / (b.0 - a.0),
                (Some(a), None) => a.1,
                (None, Some(b)) => b.1,
                _ => 0.0,
            }
            .exp();
        }
    }
}

fn mediana(mut v: Vec<f32>) -> f32 {
    v.sort_by(f32::total_cmp);
    v.get(v.len() / 2).copied().unwrap_or(0.0)
}

impl Oido {
    fn paso(&mut self, esperadas: &[u8], salida: &mut Vec<u8>) {
        // Energía del tramo más nuevo: marca el ataque sin esperar a la ventana completa.
        let nuevo = &self.entrada[VENTANA - SALTO..VENTANA];
        let energia = (nuevo.iter().map(|x| x * x).sum::<f32>() / SALTO as f32).sqrt();
        self.nivel = energia.max(self.nivel * 0.9);
        if energia < self.ruido * 2.0 {
            self.ruido = (self.ruido * 0.98 + energia * 0.02).max(1e-5);
        }

        let espectro = self.espectro();
        if self.historia.len() > ATRAS {
            self.historia.remove(0);
        }
        self.historia.push(espectro);
        for d in &mut self.descanso {
            *d = d.saturating_sub(1);
        }

        let suena = energia > (self.ruido * 4.0).max(self.piso * 0.06).max(self.reciente * 0.12).max(0.0012);
        self.reciente = energia.max(self.reciente * 0.993);
        if suena && energia > self.energia_previa * 1.35 && self.ataque < 6 && self.historia.len() > ATRAS {
            if self.ataque == 0 {
                self.base = self.historia[self.historia.len() - 3].clone();
                self.dichas = [false; 128];
            }
            self.ataque = 11;
        }
        self.energia_previa = energia.max(self.energia_previa * 0.93);

        if self.ataque == 0 {
            return;
        }
        self.ataque -= 1;
        // Con la ventana medio llena de la nota nueva ya se distinguen los tonos.
        if self.ataque > 6 {
            return;
        }
        let cruda = self.ganancias();
        let mut fuerza = cruda;
        for (f, r) in fuerza.iter_mut().zip(&self.referencia) {
            *f /= r;
        }
        let maxima = fuerza.iter().cloned().fold(0.0, f32::max);
        if maxima <= 0.0 {
            return;
        }
        for &t in esperadas {
            let i = t as usize;
            if i < 128 && !self.dichas[i] && self.descanso[i] == 0 && fuerza[i] > maxima * 0.47 {
                let desvio = self.desvio(t);
                if (desvio - self.afinacion).abs() > if self.entrenando { 65.0 } else { 42.0 } {
                    continue;
                }
                if self.entrenando {
                    self.ensayo.push((t, desvio, cruda[i], energia));
                }
                self.dichas[i] = true;
                self.descanso[i] = 10;
                salida.push(t);
            }
        }
        // Al cerrar el ataque, si nada esperado sonó, informa la nota más clara.
        if self.ataque == 0 && !self.dichas.iter().any(|d| *d) {
            let i = (0..128).max_by(|a, b| fuerza[*a].total_cmp(&fuerza[*b])).unwrap();
            let pariente = esperadas.iter().any(|e| (*e as i32 - i as i32) % 12 == 0);
            if !pariente && self.descanso[i] == 0 {
                self.descanso[i] = 10;
                salida.push(i as u8 + 128);
            }
        }
    }

    /// Desviación de lo que suena respecto de `tono`, en centésimas de semitono.
    fn desvio(&self, tono: u8) -> f32 {
        let actual = self.historia.last().unwrap();
        let f0 = 440.0 * 2f32.powf((tono as f32 - 69.0) / 12.0);
        let (mut suma, mut peso) = (0.0, 0.0);
        for k in 1..=4 {
            let c = f0 * k as f32 / self.hz_por_banda;
            let ancho = (c * 0.05).max(1.0);
            let (a, b) = ((c - ancho).round() as usize, (c + ancho).round() as usize);
            if a < 1 || b + 1 >= actual.len() {
                continue;
            }
            let gana = |i: usize| (actual[i] - self.base[i]).max(0.0);
            let i = (a..=b).max_by(|x, y| gana(*x).total_cmp(&gana(*y))).unwrap();
            let (x, y, z) = (actual[i - 1].max(1e-9).ln(), actual[i].max(1e-9).ln(), actual[i + 1].max(1e-9).ln());
            let curva = x - 2.0 * y + z;
            let fino = if curva < 0.0 { (0.5 * (x - z) / curva).clamp(-0.5, 0.5) } else { 0.0 };
            // Los armónicos altos miden mejor, pero solo si tienen energía.
            let w = gana(i).sqrt() * (k as f32).min(3.0);
            suma += 1200.0 * ((i as f32 + fino) / c).log2() * w;
            peso += w;
        }
        if peso > 0.0 { suma / peso } else { 0.0 }
    }

    /// Cuánto creció cada nota desde antes del ataque, sumando armónicos.
    fn ganancias(&self) -> [f32; 128] {
        let actual = self.historia.last().unwrap();
        let sube: Vec<f32> = actual.iter().zip(&self.base).map(|(a, b)| (a - b * 1.1).max(0.0).sqrt()).collect();
        let pico = |hz: f32| -> f32 {
            let c = hz / self.hz_por_banda;
            let ancho = (c * 0.015).max(0.6);
            let (a, b) = ((c - ancho).round() as usize, (c + ancho).round() as usize);
            sube.get(a..=b.min(sube.len() - 1)).map_or(0.0, |v| v.iter().cloned().fold(0.0, f32::max))
        };
        let mut crudo = [0.0f32; 128];
        let mut altos = [0.0f32; 128];
        for (t, v) in crudo.iter_mut().enumerate().take(MAX_TONO + 1).skip(MIN_TONO) {
            let f0 = 440.0 * 2f32.powf((t as f32 - 69.0 + self.afinacion / 100.0) / 12.0);
            let arm: Vec<f32> = (1..=5).map(|k| pico(f0 * k as f32)).collect();
            // El fundamental o el segundo armónico deben estar: evita octavas y quintas fantasma.
            let raiz = if t < 48 { arm[0].max(arm[1] * 0.8) } else { arm[0] };
            // Energía en la mitad de un semitono hacia los lados: es de la nota vecina, no de esta.
            let vecina = pico(f0 * 0.944).max(pico(f0 * 1.059));
            let suma = raiz + 0.6 * arm[1] + 0.4 * arm[2] + 0.25 * arm[3] + 0.15 * arm[4];
            altos[t] = arm[1] + arm[2] + arm[3] + arm[4];
            *v = suma.min(raiz * 3.0) * if vecina > raiz * 1.3 { 0.2 } else { 1.0 };
        }
        // En los graves un semitono mide apenas una banda: ahí deciden los armónicos altos.
        let previo = crudo;
        for t in MIN_TONO + 1..66 {
            if altos[t - 1].max(altos[t + 1]) > altos[t] * 1.12 {
                crudo[t] = previo[t] * 0.2;
            }
        }
        crudo
    }

    fn espectro(&self) -> Vec<f32> {
        let mut re: Vec<f32> = self.entrada[..VENTANA].iter().zip(&self.ventana).map(|(a, b)| a * b).collect();
        let mut im = vec![0.0; VENTANA];
        fft(&mut re, &mut im);
        (0..VENTANA / 2).map(|i| (re[i] * re[i] + im[i] * im[i]).sqrt()).collect()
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
        let (ps, pc) = (-std::f32::consts::TAU / largo as f32).sin_cos();
        for base in (0..n).step_by(largo) {
            let (mut c, mut s) = (1.0f32, 0.0f32);
            for k in 0..largo / 2 {
                let (a, b) = (base + k, base + k + largo / 2);
                let (tr, ti) = (re[b] * c - im[b] * s, re[b] * s + im[b] * c);
                (re[b], im[b]) = (re[a] - tr, im[a] - ti);
                (re[a], im[a]) = (re[a] + tr, im[a] + ti);
                (c, s) = (c * pc - s * ps, c * ps + s * pc);
            }
        }
        largo <<= 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const HZ: f32 = 48000.0;

    /// Muestras reales de piano en f32 crudo a 48 kHz: PIANO_MUESTRAS=carpeta con 21.f32, 27.f32...
    fn muestra(tono: u8) -> Option<Vec<f32>> {
        let dir = std::env::var("PIANO_MUESTRAS").ok()?;
        let cerca = (21..=108).step_by(6).min_by_key(|m: &i32| (m - tono as i32).abs()).unwrap();
        let b = std::fs::read(format!("{dir}/{cerca}.f32")).ok()?;
        let x: Vec<f32> = b.chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        let razon = 2f64.powf((tono as i32 - cerca) as f64 / 12.0);
        Some((0..(x.len() as f64 / razon) as usize - 2).map(|i| {
            let p = i as f64 * razon;
            let (a, f) = (p as usize, p.fract() as f32);
            x[a] * (1.0 - f) + x[a + 1] * f
        }).collect())
    }

    fn sintetica(tono: u8) -> Vec<f32> {
        let f = 440.0 * 2f32.powf((tono as f32 - 69.0) / 12.0);
        (0..96000).map(|i| {
            let t = i as f32 / HZ;
            (1..=6).map(|k| (std::f32::consts::TAU * f * k as f32 * t).sin() * 0.12 / k as f32).sum::<f32>()
                * (-t * 2.5).exp() * (t / 0.004).min(1.0)
        }).collect()
    }

    /// Acordes cada `paso` segundos, con algo de ruido de fondo.
    fn mezcla(acordes: &[&[u8]], paso: f32) -> Vec<f32> {
        let mut s = 1u32;
        let mut x: Vec<f32> = (0..((acordes.len() as f32 * paso + 1.0) * HZ) as usize).map(|_| {
            s = s.wrapping_mul(1664525).wrapping_add(1013904223);
            (s as f32 / u32::MAX as f32 - 0.5) * 0.002
        }).collect();
        for (i, a) in acordes.iter().enumerate() {
            let ini = ((0.5 + i as f32 * paso) * HZ) as usize;
            for &t in *a {
                let m = muestra(t).unwrap_or_else(|| sintetica(t));
                let largo = paso * 1.1 * HZ;
                for (k, v) in m.iter().enumerate().take(largo as usize) {
                    if ini + k < x.len() {
                        // El apagador corta la cuerda en unos 100 ms.
                        x[ini + k] += v * 0.7 * ((largo - k as f32) / (0.1 * HZ)).min(1.0);
                    }
                }
            }
        }
        x
    }

    /// Toca `suena` esperando `espera`; devuelve aciertos, notas falsas y errores informados.
    fn probar(suena: &[&[u8]], espera: &[&[u8]], paso: f32) -> (usize, usize, usize, f32) {
        let x = mezcla(suena, paso);
        let mut o = Oido::new(HZ);
        let (mut bien, mut errores, mut demora) = (0, 0, 0f32);
        let mut oidas: Vec<Vec<u8>> = vec![vec![]; suena.len()];
        for (n, b) in x.chunks(512).enumerate() {
            let t = (n + 1) as f32 * 512.0 / HZ;
            let i = (((t - 0.5) / paso).max(0.0) as usize).min(suena.len() - 1);
            let faltan: Vec<u8> = espera[i].iter().copied().filter(|e| !oidas[i].contains(e)).collect();
            for r in o.escuchar(b, &faltan) {
                if r >= 128 {
                    errores += 1;
                } else {
                    oidas[i].push(r);
                    demora = demora.max(t - 0.5 - i as f32 * paso);
                    bien += 1;
                }
            }
        }
        let falsas = oidas.iter().zip(suena).flat_map(|(o, s)| o.iter().filter(|x| !s.contains(x))).count();
        (bien - falsas, falsas, errores, demora)
    }

    #[test]
    fn oye_notas_sueltas() {
        let notas: Vec<[u8; 1]> = (41..=84).map(|t| [t]).collect();
        let r: Vec<&[u8]> = notas.iter().map(|x| &x[..]).collect();
        let (bien, falsas, errores, demora) = probar(&r, &r, 0.6);
        for (i, n) in notas.iter().enumerate() {
            if probar(&r[i..=i], &r[i..=i], 0.6).0 == 0 {
                println!("sorda: {}", n[0]);
            }
        }
        println!("sueltas: {bien}/{} falsas {falsas} errores {errores} demora máx {demora:.3}s", r.len());
        assert!(bien >= r.len() - 2 && falsas == 0 && errores <= 1);
    }

    #[test]
    fn oye_notas_repetidas_y_acordes() {
        let r: Vec<&[u8]> = vec![&[60], &[60], &[60], &[48, 52, 55], &[47, 50, 55], &[48, 53, 57], &[48, 52, 55, 64], &[43, 67], &[48, 60]];
        let total: usize = r.iter().map(|a| a.len()).sum();
        let (bien, falsas, errores, demora) = probar(&r, &r, 0.7);
        println!("acordes: {bien}/{total} falsas {falsas} errores {errores} demora máx {demora:.3}s");
        assert!(bien >= total - 2 && errores == 0);
    }

    #[test]
    fn rechaza_notas_equivocadas() {
        let espera: Vec<[u8; 1]> = (55..=76).map(|t| [t]).collect();
        let e: Vec<&[u8]> = espera.iter().map(|x| &x[..]).collect();
        for salto in [1i32, -1, 2, -2, 4] {
            let suena: Vec<[u8; 1]> = espera.iter().map(|x| [(x[0] as i32 + salto) as u8]).collect();
            let s: Vec<&[u8]> = suena.iter().map(|x| &x[..]).collect();
            let (_, falsas, errores, _) = probar(&s, &e, 0.6);
            println!("equivocadas {salto:+}: aceptadas {falsas}/{} avisadas {errores}", s.len());
            assert!(falsas <= 1, "acepta equivocadas");
        }
    }

    /// Un piano 35 centésimas bajo, con agudos débiles, como un micrófono de tablet malo.
    #[test]
    fn entrenado_oye_un_piano_desafinado() {
        let toca = |acordes: &[&[u8]], paso: f32| -> Vec<f32> {
            let x = mezcla(acordes, paso);
            let r = 2f64.powf(-35.0 / 1200.0);
            let mut antes = 0.0f32;
            (0..x.len() - 2).map(|i| {
                let p = i as f64 * r;
                let (a, f) = (p as usize, p.fract() as f32);
                let v = x[a] * (1.0 - f) + x[a + 1] * f;
                antes += (v - antes) * 0.12;
                antes
            }).collect()
        };
        let teclas = [36u8, 43, 48, 55, 60, 67, 72, 79, 84];
        let mut o = Oido::new(HZ);
        o.entrenar();
        for t in teclas {
            assert_eq!(o.escuchar(&toca(&[&[t]], 1.5), &[t]), vec![t], "entrenando {t}");
        }
        let perfil = o.terminar_entrenamiento();
        println!("perfil: afinación {:.0}", perfil[0]);
        assert!((perfil[0] + 35.0).abs() < 12.0);

        let contar = |perfil: Option<&[f32]>| {
            let casos: [&[u8]; 10] = [&[45], &[50], &[57], &[62], &[69], &[76], &[81], &[48, 52, 55, 76], &[47, 50, 55], &[53, 57, 60, 79]];
            casos.iter().map(|c| {
                let mut o = Oido::new(HZ);
                if let Some(p) = perfil { o.cargar_perfil(p); }
                o.escuchar(&toca(&[c], 1.0), c).iter().filter(|t| **t < 128).count()
            }).sum::<usize>()
        };
        let (sin, con) = (contar(None), contar(Some(&perfil)));
        println!("desafinado: sin entrenar {sin}/18, entrenado {con}/18");
        assert!(con >= 17 && con >= sin);
    }

    #[test]
    fn el_silencio_no_dice_nada() {
        let x = mezcla(&[&[]], 3.0);
        assert!(Oido::new(HZ).escuchar(&x, &[60, 64]).is_empty());
    }
}
