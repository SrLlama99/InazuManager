// Retro Nintendo 3DS / Level-5 Web Audio Synthesizer (zero external audio dependencies, instant 0ms latency)

const STORAGE_KEY_SFX = 'iefm_sfx_enabled_v1';

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;
  private masterVolume: number = 0.28;

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SFX);
      if (saved !== null) this.enabled = saved === 'true';
    } catch {
      this.enabled = true;
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
    try {
      localStorage.setItem(STORAGE_KEY_SFX, String(val));
    } catch {
      // ignore
    }
    if (val) {
      this.playConfirm();
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.5,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    const peak = Math.max(0.001, gainPeak * this.masterVolume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Crisp 3DS tactile button tap */
  public playClick(): void {
    this.tone(880, 620, 0.055, 'triangle', 0.45, 0);
    this.tone(1320, 1180, 0.035, 'sine', 0.22, 0.005);
  }

  /** 3DS menu / tab navigation dual-tone chime */
  public playNav(): void {
    this.tone(660, 880, 0.06, 'triangle', 0.42, 0);
    this.tone(990, 1175, 0.075, 'sine', 0.32, 0.04);
  }

  /** Bright Level-5 confirm / start / accept chime */
  public playConfirm(): void {
    this.tone(784, 784, 0.065, 'triangle', 0.46, 0);
    this.tone(1046.5, 1174.6, 0.11, 'triangle', 0.48, 0.055);
    this.tone(1568, 1568, 0.09, 'sine', 0.22, 0.09);
  }

  /** Soft descending cancel / back / close tone */
  public playCancel(): void {
    this.tone(540, 420, 0.065, 'triangle', 0.4, 0);
    this.tone(360, 270, 0.09, 'sine', 0.35, 0.05);
  }

  /** Light checkbox / select switch tick */
  public playSwitch(): void {
    this.tone(740, 960, 0.045, 'sine', 0.35, 0);
  }

  /** Toast notification chime */
  public playNotify(kind: 'info' | 'success' | 'error'): void {
    if (kind === 'success') {
      this.tone(659.25, 659.25, 0.06, 'triangle', 0.35, 0);
      this.tone(880, 880, 0.06, 'triangle', 0.35, 0.055);
      this.tone(1318.5, 1318.5, 0.13, 'sine', 0.35, 0.11);
    } else if (kind === 'error') {
      this.tone(240, 185, 0.12, 'sawtooth', 0.26, 0);
      this.tone(185, 145, 0.15, 'sawtooth', 0.26, 0.1);
    } else {
      // InaLink ding
      this.tone(987.77, 987.77, 0.06, 'sine', 0.28, 0);
      this.tone(1318.5, 1318.5, 0.11, 'sine', 0.28, 0.06);
    }
  }

  /** Dramatic Inazuma Eleven Hissatsu power-up electric burst */
  public playHissatsu(): void {
    this.tone(220, 1280, 0.22, 'sawtooth', 0.28, 0);
    this.tone(440, 1760, 0.18, 'triangle', 0.32, 0.06);
    this.tone(1568, 2093, 0.18, 'sine', 0.3, 0.16);
  }

  /** Arcade retro 3DS Goal Fanfare */
  public playGoal(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, idx === notes.length - 1 ? 0.32 : 0.09, 'square', 0.2, idx * 0.075);
      this.tone(n * 0.5, n * 0.5, 0.1, 'triangle', 0.25, idx * 0.075);
    });
  }

  /** Classic referee whistle trill */
  public playWhistle(): void {
    this.tone(2650, 2780, 0.12, 'sine', 0.24, 0);
    this.tone(2720, 2550, 0.18, 'sine', 0.24, 0.14);
  }
}

export const soundEngine = new RetroSoundEngine();

/**
 * Installs a smart global UI listener so every button, tab, menu, select, and checkbox
 * plays an appropriate Retro 3DS sound automatically without manual wiring per button.
 */
export function attachGlobalUiSounds(): () => void {
  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const btn = target.closest('button, [role="button"]') as HTMLButtonElement | null;
    if (!btn) return;
    if (btn.disabled) return;

    const text = (btn.textContent || '').toLowerCase();
    const cls = typeof btn.className === 'string' ? btn.className : '';

    // Classify sound by button intent
    if (
      /cancelar|cerrar|volver|eliminar|rechazar|retirarse|liberar|quitar|devolver/.test(text) ||
      cls.includes('from-rose-') ||
      cls.includes('bg-rose-')
    ) {
      soundEngine.playCancel();
      return;
    }

    if (
      cls.includes('n3ds-btn-gold') ||
      cls.includes('n3ds-btn-green') ||
      /jugar|guardar|aceptar|comenzar|continuar|fichar|renovar|confirmar|activar supertécnica/.test(text)
    ) {
      soundEngine.playConfirm();
      return;
    }

    if (btn.closest('nav') || btn.closest('aside')) {
      soundEngine.playNav();
      return;
    }

    soundEngine.playClick();
  };

  const onChange = (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (
      target.tagName === 'SELECT' ||
      (target.tagName === 'INPUT' &&
        ['checkbox', 'radio'].includes((target as HTMLInputElement).type))
    ) {
      soundEngine.playSwitch();
    }
  };

  document.addEventListener('click', onClick, true);
  document.addEventListener('change', onChange, true);

  return () => {
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('change', onChange, true);
  };
}
