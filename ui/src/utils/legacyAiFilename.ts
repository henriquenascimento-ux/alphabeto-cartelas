/** Keep the reference intact: sanitizing it can overwrite another reference. */
export function generateReferenceAiFilename(reference: string): string {
  if (typeof reference !== 'string' || !reference.trim()) {
    throw new Error('Preencha a referência da ficha antes de exportar o arquivo AI.');
  }
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(reference)) {
    throw new Error('A referência contém um caractere inválido para o nome do arquivo. Remova < > : " / \\ | ? * e caracteres de controle da referência antes de exportar.');
  }
  if (/[. ]$/.test(reference)) {
    throw new Error('A referência não pode terminar com ponto ou espaço. Corrija a referência antes de exportar o arquivo AI.');
  }
  if (/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]|CONIN\$|CONOUT\$)(?:\.|$)/i.test(reference)) {
    throw new Error('A referência usa um nome reservado pelo Windows. Escolha outra referência antes de exportar o arquivo AI.');
  }
  if (reference.length > 252) {
    throw new Error('A referência é longa demais para o nome do arquivo AI. Reduza para no máximo 252 caracteres.');
  }
  return `${reference}.ai`;
}
