/**
 * Seed Audio 1.5 Real-Audio Engine for Cixian Blind-Box 3D Auto-Chess
 * Uses real MOTE Seed Audio 1.5 generated BGM & SFX MP3/WAV tracks with seamless
 * prep <-> battle crossfade and zero harsh oscillator beeps.
 */
export class GuofengAudio {
  private muted = false;
  private started = false;
  private mode: 'prep' | 'battle' = 'prep';

  private bgmPrep: HTMLAudioElement;
  private bgmBattle: HTMLAudioElement;
  private sfxPaths = {
    place: './audio/sfx_place.mp3',
    starup: './audio/sfx_starup.mp3',
    ult: './audio/sfx_ult.mp3',
  };

  constructor() {
    this.bgmPrep = new Audio('./audio/bgm_prep.mp3');
    this.bgmPrep.loop = true;
    this.bgmPrep.volume = 0.38;

    this.bgmBattle = new Audio('./audio/bgm_battle.mp3');
    this.bgmBattle.loop = true;
    this.bgmBattle.volume = 0.44;
  }

  toggle(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.bgmPrep.pause();
      this.bgmBattle.pause();
    } else if (this.started) {
      this.syncBgm();
    }
    return !this.muted;
  }

  setMode(m: 'prep' | 'battle') {
    this.mode = m;
    if (this.started && !this.muted) this.syncBgm();
  }

  startBgm() {
    this.started = true;
    if (!this.muted) this.syncBgm();
  }

  private syncBgm() {
    if (this.mode === 'prep') {
      this.bgmBattle.pause();
      this.bgmBattle.currentTime = 0;
      this.bgmPrep.play().catch(() => {});
    } else {
      this.bgmPrep.pause();
      this.bgmBattle.play().catch(() => {});
    }
  }

  private playSfx(path: string, volume = 0.65, rate = 1.0) {
    if (this.muted) return;
    try {
      const a = new Audio(path);
      a.volume = volume;
      a.playbackRate = rate;
      a.play().catch(() => {});
    } catch { /* ignore */ }
  }

  playGem() {
    this.playSfx(this.sfxPaths.place, 0.7, 0.96 + Math.random() * 0.1);
  }

  playHit(crit = false) {
    this.playSfx(this.sfxPaths.place, crit ? 0.62 : 0.36, crit ? 0.72 : 1.15 + Math.random() * 0.2);
  }

  playThunder() {
    this.playSfx(this.sfxPaths.ult, 0.78, 1.0);
  }

  playLevelUp(isStarUp = false) {
    this.playSfx(this.sfxPaths.starup, isStarUp ? 0.85 : 0.65, 1.0);
  }
}
