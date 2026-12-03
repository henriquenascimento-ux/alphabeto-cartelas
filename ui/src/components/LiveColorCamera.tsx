import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Square, Plus, LoaderCircle } from 'lucide-react';
import { findClosestColor, rgbToHex, type CatalogColorEntry } from '../utils/colorUtils';
import { createCameraSession, readCameraColor, type CameraFacing, type CameraRgb, type CameraState } from '../utils/liveColorCamera';

interface Props {
  active: boolean;
  catalog: CatalogColorEntry[];
  activePrinterName: string;
  onAddColor: (color: CameraRgb) => void;
}
type Reading = { rgb: CameraRgb; hex: string; match: ReturnType<typeof findClosestColor> };

export function LiveColorCamera({ active, catalog, activePrinterName, onAddColor }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionRef = useRef<ReturnType<typeof createCameraSession> | null>(null);
  const previousColor = useRef<CameraRgb | null>(null);
  const [facing, setFacing] = useState<CameraFacing>('environment');
  const [cameraState, setCameraState] = useState<CameraState>({ status: 'idle' });
  const [reading, setReading] = useState<Reading | null>(null);

  useEffect(() => {
    if (!active || !videoRef.current) return;
    const session = createCameraSession({
      mediaDevices: navigator.mediaDevices,
      video: videoRef.current,
      onState: state => {
        setCameraState(state);
        if (state.status !== 'live') { previousColor.current = null; setReading(null); }
      },
    });
    sessionRef.current = session;
    const hide = () => { if (document.hidden) session.stop(); };
    const leave = () => session.stop();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    if (!document.hidden) void session.start(facing);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      sessionRef.current = null;
      session.dispose();
    };
  }, [active, facing]);

  useEffect(() => {
    if (!active || cameraState.status !== 'live') return;
    const sample = () => {
      if (document.hidden || !videoRef.current || !canvasRef.current) return;
      try {
        const color = readCameraColor(videoRef.current, canvasRef.current);
        if (!color) return;
        const previous = previousColor.current;
        const rgb = previous ? {
          r: Math.round(previous.r * 0.35 + color.r * 0.65),
          g: Math.round(previous.g * 0.35 + color.g * 0.65),
          b: Math.round(previous.b * 0.35 + color.b * 0.65),
        } : color;
        previousColor.current = rgb;
        setReading({ rgb, hex: rgbToHex(rgb.r, rgb.g, rgb.b), match: findClosestColor(rgb, catalog) });
      } catch {
        sessionRef.current?.stop();
        setCameraState({ status: 'error', error: 'Não foi possível ler o vídeo. Toque em Iniciar câmera para tentar novamente.' });
      }
    };
    sample();
    const interval = setInterval(sample, 200);
    return () => clearInterval(interval);
  }, [active, cameraState.status, catalog]);

  if (!active) return null;
  const live = cameraState.status === 'live';
  const starting = cameraState.status === 'starting';
  return (
    <section id="live-color-camera" aria-label="Identificador pela câmera ao vivo" className="min-w-0 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 sm:p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-zinc-100"><Camera className="w-4 h-4" />Câmera ao vivo</h2>
        <span role="status" className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
          {live ? <><span className="h-2 w-2 rounded-full bg-emerald-500" />Identificando ao vivo</> : starting ? 'Abrindo câmera…' : 'Câmera desligada'}
        </span>
      </div>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-zinc-950">
        <video ref={videoRef} autoPlay muted playsInline aria-label="Vídeo da câmera para leitura de cores" className="absolute inset-0 h-full w-full object-cover" />
        <canvas ref={canvasRef} width={9} height={9} hidden aria-hidden="true" />
        {live ? <>
          <p className="absolute top-3 inset-x-3 text-center text-[11px] font-medium text-white rounded-lg bg-black/50 px-2 py-2">Aponte a mira para uma área de cor uniforme</p>
          <div aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 border-2 border-white rounded-lg shadow-[0_0_0_1px_rgba(0,0,0,0.5)]">
            <span className="absolute left-1/2 top-1/2 h-1 w-1 rounded-full bg-white -translate-x-1/2 -translate-y-1/2" />
          </div>
        </> : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
          {starting ? <LoaderCircle className="w-9 h-9 animate-spin" /> : <Camera className="w-10 h-10 text-zinc-400" />}
          <p className="text-sm font-semibold">{starting ? 'Autorize o acesso à câmera no navegador' : 'Identifique cores sem tirar uma foto'}</p>
          <p className="text-xs text-zinc-400">{starting ? 'A imagem aparecerá aqui assim que a câmera for liberada.' : 'Use a câmera traseira do celular ou a webcam do computador.'}</p>
        </div>}
      </div>
      {cameraState.error && <p role="alert" className="text-xs leading-relaxed rounded-xl border border-amber-200 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-200 p-3">{cameraState.error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {live || starting ? <button id="camera-stop-btn" type="button" onClick={() => sessionRef.current?.stop()} className="min-h-11 flex items-center gap-1.5 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200"><Square className="w-3.5 h-3.5" />{starting ? 'Cancelar' : 'Desligar câmera'}</button>
          : <button id="camera-start-btn" type="button" onClick={() => { void sessionRef.current?.start(facing); }} className="min-h-11 flex items-center gap-1.5 px-4 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold"><Camera className="w-4 h-4" />Iniciar câmera</button>}
        <button id="camera-switch-btn" type="button" disabled={starting} onClick={() => setFacing(value => value === 'environment' ? 'user' : 'environment')} className="min-h-11 flex items-center gap-1.5 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 disabled:opacity-40"><RefreshCw className="w-3.5 h-3.5" />Trocar câmera</button>
      </div>
      <div className="grid grid-cols-2 gap-2 min-w-0">
        <div className="min-w-0 rounded-xl border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Cor na câmera</p>
          <div className="h-12 rounded-lg border border-black/10 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800" style={reading ? { backgroundColor: reading.hex } : undefined} />
          <p className="text-sm font-bold font-mono text-zinc-900 dark:text-zinc-100">{reading?.hex || '—'}</p>
          <p className="text-[10px] text-zinc-500">{reading ? `RGB ${reading.rgb.r}, ${reading.rgb.g}, ${reading.rgb.b}` : 'Aguardando leitura'}</p>
        </div>
        <div className="min-w-0 rounded-xl border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Mais próxima na cartela</p>
          <div className="h-12 rounded-lg border border-black/10 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800" style={reading?.match ? { backgroundColor: reading.match.hex } : undefined} />
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 break-words">{reading?.match?.reference || '—'}</p>
          <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 break-words">{reading?.match?.name || (live && !catalog.length ? 'Nenhuma cor cadastrada' : 'Aguardando leitura')}</p>
          {reading?.match && <p className="text-[10px] text-zinc-500 break-words">{reading.match.paletteTitle} · {reading.match.hex}</p>}
        </div>
      </div>
      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Perfil: <strong>{activePrinterName}</strong></p>
      <button id="camera-add-color-btn" type="button" disabled={!live || !reading?.match} onClick={() => { if (reading?.match) onAddColor(reading.rgb); }} className="min-h-11 w-full rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 flex items-center justify-center gap-2 px-3 text-xs font-semibold disabled:opacity-35"><Plus className="w-4 h-4" />Adicionar cor à lista</button>
      <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">Leitura aproximada: iluminação, sombras e a câmera alteram a cor. Prefira luz neutra e confira a amostra física.</p>
      <p className="text-[10px] text-zinc-400">O vídeo é analisado somente neste aparelho. Nenhuma foto é gravada ou enviada.</p>
    </section>
  );
}
