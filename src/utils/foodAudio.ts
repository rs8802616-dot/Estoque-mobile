// Utilitário de feedback sonoro via Web Audio API (sem dependência de arquivos externos)

let audioCtxRef: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtxRef) {
    audioCtxRef = new Ctx();
  }
  if (audioCtxRef.state === 'suspended') {
    audioCtxRef.resume().catch(() => {});
  }
  return audioCtxRef;
}

export function playAddPop(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  } catch {
    // silenciar em ambientes sem áudio
  }
}

export function playKitchenBell(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const tocar = (inicio: number, freq: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, inicio);
      gain.gain.setValueAtTime(0.14, inicio);
      gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + 0.3);
    };
    const now = ctx.currentTime;
    tocar(now, 880);
    tocar(now + 0.18, 1174.66);
  } catch {
    // silenciar em ambientes sem áudio
  }
}

export function desbloquearAudioFood(): void {
  try {
    getAudioContext();
  } catch {
    // silenciar em ambientes sem áudio
  }
}

export function playWaiterReadyBell(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const tocar = (inicio: number, freq: number, duracao = 0.34) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, inicio);
      gain.gain.setValueAtTime(0.22, inicio);
      gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + duracao + 0.02);
    };
    const now = ctx.currentTime;
    tocar(now, 880);
    tocar(now + 0.2, 1174.66);
    tocar(now + 0.4, 1567.98, 0.45);
  } catch {
    // silenciar em ambientes sem áudio
  }
}

export function vibrarCelularGarcom(): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return navigator.vibrate([260, 120, 260, 120, 420]);
    }
  } catch {
    // silenciar em navegadores sem suporte a vibração
  }
  return false;
}
