import { Injectable } from '@angular/core';

/** A-minor pentatonic, one octave and a bit: always consonant, never sour. */
const SCALE = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];

/**
 * Atmospheric sounds generated with Web Audio (no audio files).
 *
 * - draw: a soft breath of filtered noise into two glassy FM bells that
 *   trail off into a dark echo and a long reverb; the notes vary a little
 *   every time but always come from the same pentatonic scale
 * - alarm: two struck singing-bowl notes with slow, beating overtones
 */
@Injectable({ providedIn: 'root' })
export class DrawSoundService {
  private context?: AudioContext;
  private output?: AudioNode;
  private noise?: AudioBuffer;

  /** Played after a draw. */
  play(): void {
    const context = this.getContext();
    const output = this.getOutput(context);
    if (!context || !output) {
      return;
    }
    this.run(context, () => {
      const now = context.currentTime + 0.01;
      const first = Math.floor(Math.random() * 4);
      this.playSwell(context, output, now, 0.32);
      this.playBell(context, output, SCALE[first], now + 0.17, 0.085, 1.6);
      this.playBell(context, output, SCALE[first + 2], now + 0.3, 0.075, 2.2);
    });
  }

  /** Played when a countdown reaches zero: a gentle, resonant singing bowl. */
  playAlarm(): void {
    const context = this.getContext();
    const output = this.getOutput(context);
    if (!context || !output) {
      return;
    }
    this.run(context, () => {
      const now = context.currentTime + 0.01;
      this.playBowl(context, output, 261.63, now, 0.1, 3.4);
      this.playBowl(context, output, 392, now + 0.8, 0.07, 3.8);
    });
  }

  private run(context: AudioContext, play: () => void): void {
    if (context.state === 'suspended') {
      context.resume().catch(() => undefined);
    }
    try {
      play();
    } catch {
      // Sound is a nice-to-have; never break drawing because of audio.
    }
  }

  /** A glassy bell: FM with a modulation index that dies away quickly. */
  private playBell(
    context: AudioContext,
    output: AudioNode,
    frequency: number,
    startAt: number,
    peak: number,
    decay: number
  ): void {
    const stopAt = startAt + decay + 0.1;

    const amplitude = context.createGain();
    amplitude.gain.setValueAtTime(0.0001, startAt);
    amplitude.gain.exponentialRampToValueAtTime(peak, startAt + 0.006);
    amplitude.gain.exponentialRampToValueAtTime(0.0001, startAt + decay);
    amplitude.connect(output);

    const carrier = context.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(frequency, startAt);

    const modulator = context.createOscillator();
    modulator.type = 'sine';
    modulator.frequency.setValueAtTime(frequency * 2.01, startAt);
    const index = context.createGain();
    index.gain.setValueAtTime(frequency * 2.4, startAt);
    index.gain.exponentialRampToValueAtTime(frequency * 0.02, startAt + decay * 0.35);
    modulator.connect(index);
    index.connect(carrier.frequency);

    // A faint octave shimmer that fades faster than the body.
    const shimmer = context.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(frequency * 3, startAt);
    const shimmerGain = context.createGain();
    shimmerGain.gain.setValueAtTime(0.0001, startAt);
    shimmerGain.gain.exponentialRampToValueAtTime(peak * 0.18, startAt + 0.008);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, startAt + decay * 0.3);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(output);

    carrier.connect(amplitude);
    for (const oscillator of [carrier, modulator, shimmer]) {
      oscillator.start(startAt);
      oscillator.stop(stopAt);
    }
  }

  /** A struck bowl: inharmonic partials, each with a slightly detuned twin. */
  private playBowl(
    context: AudioContext,
    output: AudioNode,
    fundamental: number,
    startAt: number,
    peak: number,
    decay: number
  ): void {
    const partials = [
      { ratio: 1, level: 1, decay, detune: 1.0035 },
      { ratio: 2.76, level: 0.4, decay: decay * 0.65, detune: 1 },
      { ratio: 5.4, level: 0.16, decay: decay * 0.35, detune: 1 },
    ];

    for (const partial of partials) {
      const frequencies = partial.detune === 1 ? [partial.ratio] : [partial.ratio, partial.ratio * partial.detune];
      for (const ratio of frequencies) {
        const gain = context.createGain();
        const level = peak * partial.level * (frequencies.length > 1 ? 0.6 : 1);
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(level, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + partial.decay);
        gain.connect(output);

        const oscillator = context.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(fundamental * ratio, startAt);
        oscillator.connect(gain);
        oscillator.start(startAt);
        oscillator.stop(startAt + partial.decay + 0.1);
      }
    }
  }

  /** A short breath of band-passed noise sweeping upward into the bells. */
  private playSwell(
    context: AudioContext,
    output: AudioNode,
    startAt: number,
    duration: number
  ): void {
    const source = context.createBufferSource();
    source.buffer = this.getNoise(context);
    source.loop = true;

    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(350, startAt);
    filter.frequency.exponentialRampToValueAtTime(2600, startAt + duration);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.045, startAt + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration + 0.12);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(output);
    source.start(startAt);
    source.stop(startAt + duration + 0.2);
  }

  /** Shared output: low-pass -> dry + long dark reverb + a quiet, darkening echo. */
  private getOutput(context: AudioContext | undefined): AudioNode | undefined {
    if (!context) {
      return undefined;
    }
    if (this.output) {
      return this.output;
    }

    try {
      const input = context.createGain();
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 4800;
      filter.Q.value = 0.5;
      input.connect(filter);

      const dry = context.createGain();
      dry.gain.value = 0.85;
      filter.connect(dry);
      dry.connect(context.destination);

      const reverb = context.createConvolver();
      reverb.buffer = this.createImpulse(context, 2.6);
      const reverbWet = context.createGain();
      reverbWet.gain.value = 0.5;
      filter.connect(reverb);
      reverb.connect(reverbWet);
      reverbWet.connect(context.destination);

      const echo = context.createDelay(1);
      echo.delayTime.value = 0.31;
      const feedback = context.createGain();
      feedback.gain.value = 0.38;
      const echoTone = context.createBiquadFilter();
      echoTone.type = 'lowpass';
      echoTone.frequency.value = 2200;
      const echoWet = context.createGain();
      echoWet.gain.value = 0.28;
      filter.connect(echo);
      echo.connect(echoTone);
      echoTone.connect(feedback);
      feedback.connect(echo);
      echoTone.connect(echoWet);
      echoWet.connect(context.destination);

      this.output = input;
    } catch {
      return undefined;
    }

    return this.output;
  }

  /** A dark, slowly decaying noise burst used as a hall reverb. */
  private createImpulse(context: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        const envelope = Math.pow(1 - i / length, 2.6);
        smooth += (Math.random() * 2 - 1 - smooth) * 0.28;
        data[i] = smooth * envelope;
      }
    }
    return buffer;
  }

  private getNoise(context: AudioContext): AudioBuffer {
    if (!this.noise) {
      const length = context.sampleRate;
      this.noise = context.createBuffer(1, length, context.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return this.noise;
  }

  private getContext(): AudioContext | undefined {
    if (this.context) {
      return this.context;
    }

    const audioContextConstructor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!audioContextConstructor) {
      return undefined;
    }

    try {
      this.context = new audioContextConstructor();
    } catch {
      return undefined;
    }

    return this.context;
  }
}
