import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

const STORAGE_KEY = 'bucket-of-frontend-utils.theme';

describe('ThemeService', () => {
  beforeEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    document.documentElement.classList.remove('dark-mode');
  });

  afterEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    document.documentElement.classList.remove('dark-mode');
  });

  it('given no stored choice when created then follows the system preference', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);

    const service = TestBed.inject(ThemeService);

    expect(service.isDark).toBeTrue();
    expect(document.documentElement.classList.contains('dark-mode')).toBeTrue();
  });

  it('given light system preference when toggling then enables dark mode and stores it', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    const service = TestBed.inject(ThemeService);
    expect(service.isDark).toBeFalse();

    service.toggle();

    expect(service.isDark).toBeTrue();
    expect(document.documentElement.classList.contains('dark-mode')).toBeTrue();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
  });

  it('given a stored dark choice when created then applies it and ignores the system', () => {
    window.localStorage.setItem(STORAGE_KEY, 'dark');
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);

    const service = TestBed.inject(ThemeService);

    expect(service.isDark).toBeTrue();
    expect(document.documentElement.classList.contains('dark-mode')).toBeTrue();
  });

  it('given a stored light choice when the system is dark then stays light', () => {
    window.localStorage.setItem(STORAGE_KEY, 'light');
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);

    const service = TestBed.inject(ThemeService);

    expect(service.isDark).toBeFalse();
    expect(document.documentElement.classList.contains('dark-mode')).toBeFalse();
  });

  it('given dark mode when switching back to light then removes the class', () => {
    window.localStorage.setItem(STORAGE_KEY, 'dark');
    const service = TestBed.inject(ThemeService);

    service.setDark(false);

    expect(service.isDark).toBeFalse();
    expect(document.documentElement.classList.contains('dark-mode')).toBeFalse();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
  });
});
