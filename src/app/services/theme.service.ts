import { Injectable } from '@angular/core';

const STORAGE_KEY = 'bucket-of-frontend-utils.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  isDark = false;

  constructor() {
    this.isDark = this.readPreference();
    this.applyToDocument();
  }

  toggle(): void {
    this.setDark(!this.isDark);
  }

  setDark(isDark: boolean): void {
    this.isDark = isDark;
    this.applyToDocument();

    try {
      window.localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // The theme is cosmetic; a blocked storage must not break the app.
    }
  }

  private applyToDocument(): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.classList.toggle('dark-mode', this.isDark);
  }

  private readPreference(): boolean {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'dark') {
        return true;
      }
      if (stored === 'light') {
        return false;
      }
    } catch {
      return false;
    }

    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  }
}
