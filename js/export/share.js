const NON_SI_PUO = 'Questo browser non sa né condividere né scaricare file. '
  + 'Apri Autospartiti in Safari invece che dall\'icona in home, e riprova.';

function scaricamentoNormale(blob, nome) {
  const url = URL.createObjectURL(blob);
  const ancora = document.createElement('a');
  ancora.href = url;
  ancora.download = nome;
  document.body.appendChild(ancora);
  ancora.click();
  ancora.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function scaricamentoDisponibile() {
  return typeof document !== 'undefined' && 'download' in document.createElement('a');
}

export async function shareFile(contenuto, filename, mime, deps = {}) {
  const share = 'share' in deps
    ? deps.share
    : (typeof navigator !== 'undefined' && navigator.share
      ? navigator.share.bind(navigator)
      : undefined);

  const canShare = 'canShare' in deps
    ? deps.canShare
    : (typeof navigator !== 'undefined' && navigator.canShare
      ? navigator.canShare.bind(navigator)
      : undefined);

  const canDownload = 'canDownload' in deps ? deps.canDownload : scaricamentoDisponibile();
  const download = deps.download || scaricamentoNormale;

  const blob = contenuto instanceof Blob ? contenuto : new Blob([contenuto], { type: mime });
  const file = new File([blob], filename, { type: mime });

  if (share && (!canShare || canShare({ files: [file] }))) {
    try {
      await share({ files: [file], title: filename });
      return { ok: true };
    } catch (errore) {
      if (errore.name === 'AbortError') {
        return { ok: false, reason: 'Condivisione annullata: il file non è stato salvato.' };
      }
      if (!canDownload) {
        return { ok: false, reason: `Condivisione non riuscita: ${errore.message}` };
      }
    }
  }

  if (!canDownload) return { ok: false, reason: NON_SI_PUO };

  download(blob, filename);
  return { ok: true };
}
