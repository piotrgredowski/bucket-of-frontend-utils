import { TestBed } from '@angular/core/testing';
import { DrawSoundService } from './draw-sound.service';

describe('DrawSoundService', () => {
  let service: DrawSoundService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DrawSoundService);
  });

  it('given a draw when playing then builds a three-note chime with overtones', () => {
    const spy = spyOn(AudioContext.prototype, 'createOscillator').and.callThrough();

    expect(() => service.play()).not.toThrow();

    expect(spy).toHaveBeenCalledTimes(9);
  });

  it('given a finished countdown when playing the alarm then builds two notes', () => {
    const spy = spyOn(AudioContext.prototype, 'createOscillator').and.callThrough();

    expect(() => service.playAlarm()).not.toThrow();

    expect(spy).toHaveBeenCalledTimes(6);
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
