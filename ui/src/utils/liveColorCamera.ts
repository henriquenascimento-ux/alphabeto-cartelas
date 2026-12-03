export type CameraRgb = { r: number; g: number; b: number };
export type CameraFacing = 'environment' | 'user';
export type CameraState = { status: 'idle' | 'starting' | 'live' | 'error'; error?: string };

/** Matches a square reticle over a centered object-fit: cover video. */
export function getCameraSampleRect(videoWidth: number, videoHeight: number, displayWidth: number, displayHeight: number, size = 48) {
  if (![videoWidth, videoHeight, displayWidth, displayHeight, size].every(value => Number.isFinite(value) && value > 0)) return null;
  const scale = Math.max(displayWidth / videoWidth, displayHeight / videoHeight);
  const side = Math.min(size / scale, videoWidth, videoHeight);
  return { x: (videoWidth - side) / 2, y: (videoHeight - side) / 2, width: side, height: side };
}

/** Per-channel medians reject isolated glare/noise in the small sampled region. */
export function sampleCameraPixels(data: Uint8ClampedArray): CameraRgb | null {
  const red: number[] = [], green: number[] = [], blue: number[] = [];
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    red.push(data[i]); green.push(data[i + 1]); blue.push(data[i + 2]);
  }
  if (!red.length) return null;
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    return values.length % 2 ? values[middle] : Math.round((values[middle - 1] + values[middle]) / 2);
  };
  return { r: median(red), g: median(green), b: median(blue) };
}

export function readCameraColor(video: HTMLVideoElement, canvas: HTMLCanvasElement): CameraRgb | null {
  if (video.readyState < 2) return null;
  const display = video.getBoundingClientRect();
  const region = getCameraSampleRect(video.videoWidth, video.videoHeight, display.width, display.height);
  if (!region) return null;
  if (canvas.width !== 9) canvas.width = 9;
  if (canvas.height !== 9) canvas.height = 9;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Não foi possível ler as cores da câmera neste navegador.');
  context.drawImage(video, region.x, region.y, region.width, region.height, 0, 0, 9, 9);
  return sampleCameraPixels(context.getImageData(0, 0, 9, 9).data);
}

function cameraErrorMessage(error: unknown): string {
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Autorize a câmera nas permissões do navegador e tente novamente. Se necessário, abra o site em uma aba do Chrome ou Safari.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Nenhuma câmera disponível foi encontrada neste aparelho.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'A câmera está ocupada ou em uso por outro aplicativo. Feche-o e tente novamente.';
  if (name === 'CameraUnavailable') return 'A câmera não está disponível neste navegador. Abra o site em uma aba do Chrome ou Safari.';
  return 'Não foi possível iniciar a câmera. Confira as permissões e tente novamente.';
}

/** Owns streams, including permission requests that finish after the view closes. */
export function createCameraSession({ mediaDevices, video, onState }: {
  mediaDevices?: Pick<MediaDevices, 'getUserMedia'>;
  video: Pick<HTMLVideoElement, 'srcObject' | 'play' | 'pause'>;
  onState: (state: CameraState) => void;
}) {
  let generation = 0;
  let disposed = false;
  let current: MediaStream | null = null;
  let removeEnded = () => {};
  const stopTracks = (stream: MediaStream) => stream.getTracks().forEach(track => track.stop());
  const release = () => {
    removeEnded();
    removeEnded = () => {};
    if (current) stopTracks(current);
    current = null;
    video.pause();
    video.srcObject = null;
  };
  return {
    async start(facing: CameraFacing) {
      if (disposed) return;
      const request = ++generation;
      release();
      onState({ status: 'starting' });
      try {
        if (!mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'CameraUnavailable' });
        const stream = await mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (request !== generation || disposed) { stopTracks(stream); return; }
        current = stream;
        const ended = () => {
          if (request !== generation || disposed) return;
          ++generation;
          release();
          onState({ status: 'error', error: 'A câmera foi desconectada ou interrompida. Toque em Iniciar câmera para tentar novamente.' });
        };
        stream.getVideoTracks().forEach(track => track.addEventListener('ended', ended));
        removeEnded = () => stream.getVideoTracks().forEach(track => track.removeEventListener('ended', ended));
        video.srcObject = stream;
        await video.play();
        if (request !== generation || disposed) { stopTracks(stream); return; }
        onState({ status: 'live' });
      } catch (error) {
        if (request !== generation || disposed) return;
        release();
        onState({ status: 'error', error: cameraErrorMessage(error) });
      }
    },
    stop() {
      ++generation;
      release();
      if (!disposed) onState({ status: 'idle' });
    },
    dispose() {
      disposed = true;
      ++generation;
      release();
    },
  };
}
