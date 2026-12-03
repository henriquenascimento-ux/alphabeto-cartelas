export async function captureIndustrialImage(): Promise<File> {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('Este navegador não oferece captura de tela. Use Importar print ou cole a imagem com Ctrl+V.');
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  const video = document.createElement('video');
  try {
    video.muted = true; video.srcObject = stream;
    await video.play();
    if (!video.videoWidth || !video.videoHeight) throw new Error('Não foi possível capturar esta janela. Tente novamente ou importe um print.');
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a captura.');
    context.drawImage(video, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error('Não foi possível salvar a captura.')), 'image/png'));
    return new File([blob], 'captura-encaixe.png', { type: 'image/png' });
  } finally {
    for (const track of stream.getTracks()) track.stop();
    video.pause(); video.srcObject = null;
  }
}
