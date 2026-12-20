function clona(valore) {
  return structuredClone(valore);
}

export class History {
  constructor(score) {
    this.score = score;
    this.voci = [];
    this.indice = 0;
    this.gruppo = null;
  }

  run(command) {
    const prima = this.cattura(command.scope);
    command.apply(this.score);
    const dopo = this.cattura(command.scope);
    const passo = { scope: command.scope, prima, dopo };

    if (this.gruppo) this.gruppo.passi.push(passo);
    else this.registra([passo]);
  }

  beginGroup(label = '') {
    if (this.gruppo) throw new Error('gruppo già aperto');
    this.gruppo = { label, passi: [] };
  }

  endGroup() {
    if (!this.gruppo) throw new Error('nessun gruppo aperto');
    const { passi } = this.gruppo;
    this.gruppo = null;
    if (passi.length) this.registra(passi);
  }

  canUndo() {
    return this.indice > 0;
  }

  canRedo() {
    return this.indice < this.voci.length;
  }

  undo() {
    if (!this.canUndo()) return;
    const passi = this.voci[--this.indice];
    for (let i = passi.length - 1; i >= 0; i--) this.ripristina(passi[i].scope, passi[i].prima);
  }

  redo() {
    if (!this.canRedo()) return;
    const passi = this.voci[this.indice++];
    for (const passo of passi) this.ripristina(passo.scope, passo.dopo);
  }

  registra(passi) {
    this.voci.length = this.indice;
    this.voci.push(passi);
    this.indice = this.voci.length;
  }

  cattura(scope) {
    if (scope === 'score') {
      return { settings: clona(this.score.settings), measures: clona(this.score.measures) };
    }
    const misure = {};
    for (const i of scope) misure[i] = clona(this.score.measures[i]);
    return { misure };
  }

  ripristina(scope, istantanea) {
    if (scope === 'score') {
      this.score.settings = clona(istantanea.settings);
      this.score.measures = clona(istantanea.measures);
      return;
    }
    for (const [i, battuta] of Object.entries(istantanea.misure)) {
      this.score.measures[Number(i)] = clona(battuta);
    }
  }
}
