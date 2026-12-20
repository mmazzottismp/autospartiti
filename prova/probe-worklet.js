const DIMENSIONE = 2048;
const HZ_MINIMO = 60;
const HZ_MASSIMO = 1200;

class Sonda extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(DIMENSIONE);
    this.scritti = 0;
  }

  process(ingressi) {
    const canale = ingressi[0] && ingressi[0][0];
    if (!canale) return true;

    for (let i = 0; i < canale.length; i++) {
      this.buffer[this.scritti++] = canale[i];
      if (this.scritti === DIMENSIONE) {
        this.scritti = 0;
        this.port.postMessage(this.analizza());
      }
    }
    return true;
  }

  analizza() {
    const b = this.buffer;
    let somma = 0;
    for (let i = 0; i < DIMENSIONE; i++) somma += b[i] * b[i];
    const rms = Math.sqrt(somma / DIMENSIONE);
    return { rms, hz: rms < 0.005 ? 0 : this.frequenza(b, rms) };
  }

  frequenza(b, rms) {
    const minimo = Math.floor(sampleRate / HZ_MASSIMO);
    const massimo = Math.min(Math.floor(sampleRate / HZ_MINIMO), DIMENSIONE >> 1);
    const norma = rms * rms * DIMENSIONE;

    let miglioreRitardo = -1;
    let migliore = 0;
    let saliva = false;

    for (let ritardo = minimo; ritardo <= massimo; ritardo++) {
      let correlazione = 0;
      for (let i = 0; i < DIMENSIONE - ritardo; i++) correlazione += b[i] * b[i + ritardo];
      correlazione /= norma;

      if (correlazione > 0.5) saliva = true;
      if (saliva && correlazione > migliore) {
        migliore = correlazione;
        miglioreRitardo = ritardo;
      }
      if (saliva && correlazione < migliore * 0.8) break;
    }

    return miglioreRitardo > 0 ? sampleRate / miglioreRitardo : 0;
  }
}

registerProcessor('sonda', Sonda);
