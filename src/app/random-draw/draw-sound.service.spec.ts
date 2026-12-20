import { TestBed } from '@angular/core/testing';
import { DrawSoundService } from './draw-sound.service';

describe('DrawSoundService', () => {
  let service: DrawSoundService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DrawSoundService);
  });

  /** Renders a sound with an offline context and returns the mixed samples. */
  async function render(play: (sound: DrawSoundService) => void): Promise<Float32Array> {
    const win = window as unknown as { AudioContext: unknown };
    const original = win.AudioContext;
    let offline!: OfflineAudioContext;
    win.AudioContext = function () {
      offline = new OfflineAudioContext(2, 44100 * 6, 44100);
      return offline;
    };
    try {
      play(new DrawSoundService());
    } finally {
      win.AudioContext = original;
    }
    return (await offline.startRendering()).getChannelData(0);
  }

  function peak(samples: Float32Array): number {
    let max = 0;
    for (const sample of samples) {
      if (Number.isNaN(sample)) {
        return NaN;
      }
      max = Math.max(max, Math.abs(sample));
    }
    return max;
  }

  it('given a draw when playing then builds two bells with a breath of noise', () => {
    const oscillators = spyOn(AudioContext.prototype, 'createOscillator').and.callThrough();
    const noise = spyOn(AudioContext.prototype, 'createBufferSource').and.callThrough();

    expect(() => service.play()).not.toThrow();

    expect(oscillators).toHaveBeenCalledTimes(6);
    expect(noise).toHaveBeenCalledTimes(1);
  });

  it('given a finished countdown when playing the alarm then strikes the bowl twice', () => {
    const spy = spyOn(AudioContext.prototype, 'createOscillator').and.callThrough();

    expect(() => service.playAlarm()).not.toThrow();

    expect(spy).toHaveBeenCalledTimes(8);
  });

  it('given a draw when rendered then it is audible, quiet and free of clipping', async () => {
    for (let i = 0; i < 5; i++) {
      const level = peak(await render((sound) => sound.play()));
      expect(level).withContext('draw #' + i).toBeGreaterThan(0.01);
      expect(level).withContext('draw #' + i).toBeLessThan(0.5);
    }
  });

  it('given the alarm when rendered then it is audible, quiet and rings out for seconds', async () => {
    const samples = await render((sound) => sound.playAlarm());
    const level = peak(samples);

    expect(level).toBeGreaterThan(0.01);
    expect(level).toBeLessThan(0.5);
    expect(peak(samples.slice(44100 * 2, 44100 * 3))).toBeGreaterThan(0.002);
  });

  it('given an audio context that cannot start when playing then stays silent without errors', () => {
    const win = window as unknown as { AudioContext: unknown };
    const original = win.AudioContext;
    win.AudioContext = class {
      constructor() {
        throw new Error('blocked');
      }
    };
    try {
      const fresh = new DrawSoundService();
      expect(() => fresh.play()).not.toThrow();
      expect(() => fresh.playAlarm()).not.toThrow();
    } finally {
      win.AudioContext = original;
    }
  });
});
