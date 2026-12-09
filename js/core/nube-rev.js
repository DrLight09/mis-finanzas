// js/core/nube-rev.js — la escritura con revisión (`rev`) del documento `usuarios/{uid}/data/finanzas`, aislada de la app.
//
// Es la pieza de la que depende no pisar lo que guardó otro dispositivo: dentro de UNA transacción de Firestore se lee la revisión que hay
// en la nube y solo se escribe si sigue siendo la `base` sobre la que se calculó el payload. Si otro dispositivo guardó antes, no se escribe
// y se devuelve el conflicto para que quien llama fusione. Vive aparte, sin `window` ni DOM, para poder probarla contra el Emulador de
// Firestore (`npm run nube`, tests-nube/) con el SDK real y no contra una nube escrita a mano. firebase-sync.js (`_escribirNube`) la usa.

/** Revisión guardada en un documento (0 si no existe o no tiene). */
export const revDe = datos => (datos && typeof datos.rev === 'number') ? datos.rev : 0;

/**
 * @param {{ runTransaction: Function, db: any, ref: any, payload: string, ts: number, base: number, alIntentar?: (rev: number) => void }} p
 * @returns {Promise<{ rev: number } | { conflicto: true, snap: any }>}
 * `alIntentar(rev)` se llama justo antes de escribir (dentro de la transacción, que Firestore puede reintentar): firebase-sync anota ahí la
 * revisión «en vuelo» para reconocer el eco de su propia escritura en el listener.
 */
export async function escribirConBase({ runTransaction, db, ref, payload, ts, base, alIntentar }) {
  return runTransaction(db, async tx => {
    const s = await tx.get(ref);
    const revNube = s.exists() ? revDe(s.data()) : 0;
    if (revNube !== base) return { conflicto: true, snap: s };
    if (alIntentar) alIntentar(base + 1);
    tx.set(ref, { payload, updatedAt: ts, rev: base + 1 });
    return { rev: base + 1 };
  });
}
