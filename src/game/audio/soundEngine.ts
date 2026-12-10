import { useGameStore } from '../../stores/useGameStore';

/**
 * Procedural Spatial Audio Engine built entirely on the Web Audio API.
 * Respects browser autoplay policies and unlocks cleanly on first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientStarted = false;
  private chaseOsc: OscillatorNode | null = null;
  private chaseGain: GainNode | null = null;
  private lastHeartbeatAt = 0;

  ensureUnlocked(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ambientStarted) {
      this.startPalaceDrone();
      this.ambientStarted = true;
    }
  }

  syncVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.ambienceGain || !this.sfxGain) {
      return;
    }
    const s = useGameStore.getState();
    const now = this.ctx.currentTime;
    const master = s.muted ? 0 : s.volumeMaster;
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.musicGain.gain.setTargetAtTime(s.silenceActive ? 0.04 : s.volumeMusic, now, 0.25);
    this.ambienceGain.gain.setTargetAtTime(s.silenceActive ? 0.02 : s.volumeAmbience, now, 0.25);
    this.sfxGain.gain.setTargetAtTime(s.volumeSfx, now, 0.05);
  }

  private startPalaceDrone(): void {
    if (!this.ctx || !this.musicGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;

    // Dark Indian Tanpura-inspired minor/bhairav drone (Sa - komal Re - Pa)
    const freqs = [73.42, 110.0, 146.83];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const filter = this.ctx!.createBiquadFilter();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260 + idx * 80, now);

      gain.gain.setValueAtTime(idx === 0 ? 0.08 : 0.04, now);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain!);
      osc.start(now);
    });

    // Wind howl noise bed
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(340, now);
    windFilter.Q.setValueAtTime(4.5, now);

    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(0.06, now);

    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambienceGain);
    noise.start(now);

    // Chase pulse sub-layer (modulated by danger level)
    this.chaseOsc = this.ctx.createOscillator();
    this.chaseGain = this.ctx.createGain();
    this.chaseOsc.type = 'sawtooth';
    this.chaseOsc.frequency.setValueAtTime(55, now);
    this.chaseGain.gain.setValueAtTime(0, now);
    const chaseFilter = this.ctx.createBiquadFilter();
    chaseFilter.type = 'lowpass';
    chaseFilter.frequency.setValueAtTime(190, now);
    this.chaseOsc.connect(chaseFilter);
    chaseFilter.connect(this.chaseGain);
    this.chaseGain.connect(this.musicGain);
    this.chaseOsc.start(now);
  }

  updateSpatialListener(pos: [number, number, number], yaw: number): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    if (listener.positionX) {
      listener.positionX.value = pos[0];
      listener.positionY.value = pos[1];
      listener.positionZ.value = pos[2];
      listener.forwardX.value = -Math.sin(yaw);
      listener.forwardY.value = 0;
      listener.forwardZ.value = -Math.cos(yaw);
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    }
  }

  setChaseIntensity(danger: number): void {
    if (!this.ctx || !this.chaseGain) return;
    const now = this.ctx.currentTime;
    this.chaseGain.gain.setTargetAtTime(Math.max(0, Math.min(0.22, danger * 0.22)), now, 0.15);

    if (danger > 0.25) {
      const intervalMs = Math.max(320, 1050 - danger * 700);
      const t = performance.now();
      if (t - this.lastHeartbeatAt > intervalMs) {
        this.lastHeartbeatAt = t;
        this.playHeartbeat(danger);
      }
    }
  }

  playHeartbeat(intensity = 0.6): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.16].forEach((offset, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 64 : 52, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.14);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.28 * intensity, now + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    });
  }

  playFootstep(surface: 'sandstone' | 'carpet' | 'marble' = 'sandstone', sprinting = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = surface === 'carpet' ? 'sine' : 'triangle';
    const baseFreq = surface === 'marble' ? 185 : surface === 'carpet' ? 92 : 135;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(surface === 'carpet' ? 350 : 950, now);

    const vol = (sprinting ? 0.18 : 0.09) * (surface === 'carpet' ? 0.65 : 1);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playFlashlightClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playDoorCreak(open = true): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(open ? 140 : 210, now);
    osc.frequency.linearRampToValueAtTime(open ? 235 : 95, now + 0.32);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.Q.setValueAtTime(5, now);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playKeyPickup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.14, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.36);
    });
  }

  playSpatialWhisper(sourcePos: [number, number, number]): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3;
    panner.maxDistance = 36;
    panner.positionX.value = sourcePos[0];
    panner.positionY.value = sourcePos[1] + 1.4;
    panner.positionZ.value = sourcePos[2];

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.9);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1600 + Math.random() * 600, now);
    bandpass.Q.setValueAtTime(9, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    src.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(panner);
    panner.connect(this.sfxGain);
    src.start(now);
  }

  playThunder(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 1.8);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  playVictoryChord(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.15, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + 1.55);
    });
  }

  playJumpScare(intensity = 0.8): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [190, 203, 540, 790].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.55);
      gain.gain.setValueAtTime(0.14 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  /** Quiet atmospheric hover tick; respects browser autoplay (only plays if already unlocked). */
  playUiHover(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Subtle deep resonance on menu selection. */
  playUiConfirm(): void {
    this.ensureUnlocked();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.18);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

export const soundEngine = new SoundEngine();
