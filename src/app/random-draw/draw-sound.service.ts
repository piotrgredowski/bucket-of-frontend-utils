import { Injectable } from '@angular/core';

interface Voice {
  frequency: number;
  offset: number;
  peak: number;
  decay: number;
}

/**
 * Soft, mallet-like chimes generated with Web Audio (no audio files).
 * Each note is a sine fundamental plus two quiet overtones with a fast
 * decay, run through a low-pass filter and a short, dark reverb.
 */
@Injectable({ providedIn: 'root' })
export class DrawSoundService {
  private context?: AudioContext;
  private output?: AudioNode;

  /** A gentle rising triad (C - E - G) played after a draw. */
  play(): void {
    this.playVoices([
      { frequency: 523.25, offset: 0, peak: 0.1, decay: 0.7 },
      { frequency: 659.25, offset: 0.075, peak: 0.09, decay: 0.7 },
      { frequency: 783.99, offset: 0.15, peak: 0.1, decay: 1.0 },
    ]);
  }

  /** Two warm bell notes that signal a finished countdown. */
  playAlarm(): void {
    this.playVoices([
      { frequency: 659.25, offset: 0, peak: 0.11, decay: 1.1 },
      { frequency: 987.77, offset: 0.22, peak: 0.12, decay: 1.5 },
    ]);
  }

  private playVoices(voices: Voice[]): void {
    const context = this.getContext();
    const output = this.getOutput(context);
    if (!context || !output) {
      return;
    }

    if (context.state === 'suspended') {
      context.resume().catch(() => undefined);
    }

    try {
      const now = context.currentTime + 0.01;
      for (const voice of voices) {
        this.playVoice(context, output, voice, now);
      }
    } catch {
      // Sound is a nice-to-have; never break drawing because of audio.
    }
  }

  private playVoice(
    context: AudioContext,
    output: AudioNode,
    voice: Voice,
    now: number
  ): void {
    const startAt = now + voice.offset;
    const stopAt = startAt + voice.decay + 0.05;

    // Fundamental plus overtones; the upper ones fade much faster.
    const partials = [
      { ratio: 1, level: 1, decay: voice.decay },
      { ratio: 2, level: 0.28, decay: voice.decay * 0.55 },
      { ratio: 3.01, level: 0.1, decay: voice.decay * 0.25 },
    ];

    for (const partial of partials) {
      const gain = context.createGain();
      const peak = voice.peak * partial.level;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + partial.decay);
      gain.connect(output);

      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(voice.frequency * partial.ratio, startAt);
      oscillator.connect(gain);
      oscillator.start(startAt);
      oscillator.stop(stopAt);
    }
  }

  /** Shared output chain: low-pass -> dry + reverb -> destination. */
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
      filter.frequency.value = 3200;
      filter.Q.value = 0.4;
      input.connect(filter);

      const dry = context.createGain();
      dry.gain.value = 0.9;
      filter.connect(dry);
      dry.connect(context.destination);

      const reverb = context.createConvolver();
      reverb.buffer = this.createImpulse(context, 1.1);
      const wet = context.createGain();
      wet.gain.value = 0.35;
      filter.connect(reverb);
      reverb.connect(wet);
      wet.connect(context.destination);

      this.output = input;
    } catch {
      return undefined;
    }

    return this.output;
  }

  /** A short, dark, exponentially decaying noise burst used as reverb. */
  private createImpulse(context: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        const envelope = Math.pow(1 - i / length, 3);
        // Cheap one-pole smoothing keeps the tail soft instead of hissy.
        smooth += (Math.random() * 2 - 1 - smooth) * 0.35;
        data[i] = smooth * envelope;
      }
    }
    return buffer;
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
