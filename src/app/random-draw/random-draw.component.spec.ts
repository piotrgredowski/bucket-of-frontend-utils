import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { PullRefreshService } from '../services/pull-refresh.service';
import { DrawSoundService } from './draw-sound.service';
import { RandomDrawComponent } from './random-draw.component';

const STORAGE_KEY = 'bucket-of-frontend-utils.random-draw.collections';
const SOUND_KEY = 'bucket-of-frontend-utils.random-draw.sound';
const CURRENT_KEY = 'bucket-of-frontend-utils.random-draw.current-setup';
const SETUPS_KEY = 'bucket-of-frontend-utils.random-draw.setups';

describe('RandomDrawComponent', () => {
  let fixture: ComponentFixture<RandomDrawComponent>;
  let component: RandomDrawComponent;
  let playSpy: jasmine.Spy;
  let alarmSpy: jasmine.Spy;

  beforeEach(async () => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(SOUND_KEY);
    window.localStorage.removeItem(CURRENT_KEY);
    window.localStorage.removeItem(SETUPS_KEY);

    await TestBed.configureTestingModule({
      imports: [RandomDrawComponent, NoopAnimationsModule],
    }).compileComponents();

    const sound = TestBed.inject(DrawSoundService);
    playSpy = spyOn(sound, 'play').and.stub();
    alarmSpy = spyOn(sound, 'playAlarm').and.stub();

    fixture = TestBed.createComponent(RandomDrawComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    component.resetCountdown();
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(SOUND_KEY);
    window.localStorage.removeItem(CURRENT_KEY);
    window.localStorage.removeItem(SETUPS_KEY);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('given number draws when drawing then each result stays inside its option range', () => {
    component.draws = [
      { kind: 'number', options: 3 },
      { kind: 'number', options: 5 },
      { kind: 'number', options: 1 },
    ];

    for (let run = 0; run < 50; run++) {
      component.draw();

      const values = component.results.map((result) => Number(result.value));
      expect(values.length).toBe(3);
      expect(values[0]).toBeGreaterThanOrEqual(1);
      expect(values[0]).toBeLessThanOrEqual(3);
      expect(values[1]).toBeGreaterThanOrEqual(1);
      expect(values[1]).toBeLessThanOrEqual(5);
      expect(values[2]).toBe(1);
    }
  });

  it('given a draw without options when drawing then reports an error and returns no results', () => {
    component.draws = [
      { kind: 'number', options: 10 },
      { kind: 'number', options: 0 },
    ];

    component.draw();

    expect(component.results).toEqual([]);
    expect(component.errorMessage).toBe('Draw #2 needs at least 1 option.');
  });

  it('given a list draw when drawing then picks one of that draw items only', () => {
    component.draws = [
      { kind: 'list', options: 0, listText: 'Anna\nBerta' },
      { kind: 'list', options: 0, listText: 'Czesiek' },
    ];

    component.draw();

    expect(['Anna', 'Berta']).toContain(component.results[0].value);
    expect(component.results[1].value).toBe('Czesiek');
  });

  it('given a saved list chosen for a draw when drawing then uses it without showing its items', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ name: 'Team', items: ['Anna', 'Berta'] }])
    );
    const fresh = TestBed.createComponent(RandomDrawComponent).componentInstance;
    fresh.draws = [{ kind: 'list', options: 0, listText: '', listName: 'Team' }];

    fresh.draw();

    expect(fresh.collectionNames).toEqual(['Team']);
    expect(fresh.draws[0].listText).toBe('');
    expect(['Anna', 'Berta']).toContain(fresh.results[0].value);
  });

  it('given a list draw without items when drawing then reports an error', () => {
    component.draws = [{ kind: 'list', options: 0, listText: '   ' }];

    component.draw();

    expect(component.results).toEqual([]);
    expect(component.errorMessage).toBe('Draw #1 has no options to draw from.');
  });

  it('given a time draw when drawing then returns a countdown between 5 seconds and the max minutes', () => {
    component.draws = [{ kind: 'time', options: 2 }];
    const randomSpy = spyOn<any>(component, 'randomIndex');

    randomSpy.and.returnValue(0);
    component.draw();
    expect(component.results[0].seconds).toBe(5);
    expect(component.results[0].value).toBe('00:05');

    randomSpy.and.returnValue(115);
    component.draw();
    expect(component.results[0].seconds).toBe(120);
    expect(component.results[0].value).toBe('02:00');
  });

  it('given number results when redrawing one draw then only that value changes', () => {
    component.draws = [
      { kind: 'number', options: 3 },
      { kind: 'number', options: 5 },
    ];
    const randomSpy = spyOn<any>(component, 'randomIndex').and.returnValue(0);

    component.draw();
    expect(component.results.map((result) => result.value)).toEqual(['1', '1']);

    randomSpy.and.returnValue(2);
    component.redraw(1);

    expect(component.results.map((result) => result.value)).toEqual(['3', '1']);
    expect(playSpy).toHaveBeenCalledTimes(2);
  });

  it('given a list of times when drawing then picks one of them', () => {
    component.draws = [{ kind: 'time', options: 1, timeMode: 'list', timeList: '5s, 10 sec\n30s; 1m, 1:30' }];

    for (let i = 0; i < 30; i++) {
      component.draw();
      expect([5, 10, 30, 60, 90]).toContain(component.results[0].seconds as number);
    }
  });

  it('given times with notes when drawing then returns the note with the time', () => {
    component.draws = [{ kind: 'time', options: 1, timeMode: 'list', timeList: '60s "Aż powiem stop, ok"' }];

    component.draw();

    expect(component.results[0].seconds).toBe(60);
    expect(component.results[0].note).toBe('Aż powiem stop, ok');

    component.startCountdown(60, component.results[0].note);
    expect(component.countdownNote).toBe('Aż powiem stop, ok');
    component.resetCountdown();
    expect(component.countdownNote).toBe('');
  });

  it('given a note with inner quotes when drawing then keeps them intact', () => {
    const cases: [string, string][] = [
      ['60s "Lub aż do \'stop\'"', "Lub aż do 'stop'"],
      ['60s "powiedz \"stop\", ok"', 'powiedz "stop", ok'],
      ["60s 'to jest \"test\"'", 'to jest "test"'],
      ['60s „Aż powiem stop”', 'Aż powiem stop'],
      ["60s don't stop", "don't stop"],
    ];
    for (const [input, expected] of cases) {
      component.draws = [{ kind: 'time', options: 1, timeMode: 'list', timeList: input }];
      component.draw();
      expect(component.results[0].note).withContext(input).toBe(expected);
    }
  });

  it('given a mix of plain and noted times when drawing then parses each entry', () => {
    component.draws = [{ kind: 'time', options: 1, timeMode: 'list', timeList: '5s, 2 min rest\n1:30 "go"' }];
    const seen = new Map<number, string | undefined>();
    for (let i = 0; i < 60; i++) {
      component.draw();
      seen.set(component.results[0].seconds as number, component.results[0].note);
    }
    expect(seen.get(5)).toBeUndefined();
    expect(seen.get(120)).toBe('rest');
    expect(seen.get(90)).toBe('go');
  });

  it('given an unreadable or empty time list when drawing then reports an error', () => {
    component.draws = [{ kind: 'time', options: 1, timeMode: 'list', timeList: '5s, soon' }];
    component.draw();
    expect(component.errorMessage).toContain('"soon"');
    expect(component.results.length).toBe(0);

    component.draws = [{ kind: 'time', options: 1, timeMode: 'list', timeList: ' ' }];
    component.draw();
    expect(component.errorMessage).toContain('at least one time');
  });

  it('given switching to a time list then seeds example times', () => {
    component.draws = [{ kind: 'time', options: 1 }];
    component.setTimeMode(0, 'list');
    expect(component.draws[0].timeList).toBe('5s, 10s, 30s');
  });

  it('given a time result when redrawing it then keeps the draw inside its own range', () => {
    component.draws = [{ kind: 'time', options: 1 }];
    spyOn<any>(component, 'randomIndex').and.returnValue(50);

    component.draw();
    expect(component.results[0].seconds).toBe(55);

    component.redraw(1);

    expect(component.results[0].seconds).toBe(55);
    expect(component.results[0].value).toBe('00:55');
  });

  it('given a pasted list when saving then stores it locally and clears the editor', () => {
    component.listText = ' Anna \n\n Berta\nCzesiek ';
    component.collectionName = ' Team ';

    component.saveCollection();

    expect(component.collectionNames).toEqual(['Team']);
    expect(component.listText).toBe('');
    expect(component.statusMessage).toBe('Saved list "Team".');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) as string)).toEqual([
      { name: 'Team', items: ['Anna', 'Berta', 'Czesiek'] },
    ]);
  });

  it('given no name or no items when saving then refuses to save', () => {
    component.listText = 'Anna';
    component.collectionName = '  ';
    component.saveCollection();
    expect(component.collectionNames).toEqual([]);
    expect(component.errorMessage).toBe('Give the list a name before saving it.');

    component.collectionName = 'Team';
    component.listText = ' \n ';
    component.saveCollection();
    expect(component.collectionNames).toEqual([]);
    expect(component.errorMessage).toBe('Paste at least one item to save a list.');
  });

  it('given a saved list when editing then loads its items and saving updates it in place', () => {
    component.listText = 'Anna\nBerta';
    component.collectionName = 'Team';
    component.saveCollection();

    component.listToDelete = 'Team';
    component.editCollection();
    expect(component.collectionName).toBe('Team');
    expect(component.listText).toBe('Anna\nBerta');

    component.listText = 'Anna\nBerta\nCzesiek';
    component.saveCollection();

    expect(component.collectionNames).toEqual(['Team']);
    expect(component.editingName).toBe('');
    expect(component.statusMessage).toBe('Updated list "Team".');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) as string)).toEqual([
      { name: 'Team', items: ['Anna', 'Berta', 'Czesiek'] },
    ]);
  });

  it('given an edited list when renaming then keeps one list and updates draws using it', () => {
    component.listText = 'Anna';
    component.collectionName = 'Team';
    component.saveCollection();
    component.draws = [{ kind: 'list', options: 0, listName: 'Team' }];

    component.listToDelete = 'Team';
    component.editCollection();
    component.collectionName = 'Crew';
    component.saveCollection();

    expect(component.collectionNames).toEqual(['Crew']);
    expect(component.draws[0].listName).toBe('Crew');
  });

  it('given an edit in progress when cancelling then clears the editor', () => {
    component.listText = 'Anna';
    component.collectionName = 'Team';
    component.saveCollection();
    component.listToDelete = 'Team';
    component.editCollection();

    component.cancelEdit();

    expect(component.editingName).toBe('');
    expect(component.listText).toBe('');
    expect(component.collectionNames).toEqual(['Team']);
  });

  it('given a changed setup when the view is checked then remembers it for the next visit', () => {
    fixture.detectChanges();
    component.draws = [
      { kind: 'time', options: 1, timeMode: 'list', timeList: '60s "Stop"' },
      { kind: 'number', options: 7 },
    ];
    fixture.detectChanges();

    const reopened = TestBed.createComponent(RandomDrawComponent).componentInstance;

    expect(reopened.draws.length).toBe(2);
    expect(reopened.draws[0].kind).toBe('time');
    expect(reopened.draws[0].timeList).toBe('60s "Stop"');
    expect(reopened.draws[1].options).toBe(7);
  });

  it('given corrupted stored setup when created then falls back to the defaults', () => {
    window.localStorage.setItem(CURRENT_KEY, '{nope');
    const fresh = TestBed.createComponent(RandomDrawComponent).componentInstance;
    expect(fresh.draws.length).toBe(2);
  });

  it('given a named setup when saving and loading then restores the whole set of draws', () => {
    component.draws = [{ kind: 'number', options: 5 }, { kind: 'number', options: 9 }, { kind: 'time', options: 2 }];
    component.setupName = ' Party ';
    component.saveSetup();
    expect(component.statusMessage).toBe('Saved setup "Party".');

    component.draws = [{ kind: 'number', options: 1 }];
    component.selectSetup('Party');

    expect(component.draws.length).toBe(3);
    expect(component.draws[2].kind).toBe('time');
    expect(JSON.parse(window.localStorage.getItem(SETUPS_KEY) as string)[0].name).toBe('Party');
  });

  it('given a loaded setup when editing the draws then the saved copy stays untouched', () => {
    component.draws = [{ kind: 'number', options: 5 }];
    component.setupName = 'A';
    component.saveSetup();
    component.selectSetup('A');

    component.draws[0].options = 99;

    expect(component.setups[0].draws[0].options).toBe(5);
  });

  it('given no name when saving a setup then refuses and given a saved one then deletes it', () => {
    component.setupName = ' ';
    component.saveSetup();
    expect(component.errorMessage).toBe('Give the setup a name before saving it.');

    component.setupName = 'A';
    component.saveSetup();
    spyOn(window, 'confirm').and.returnValue(true);
    component.deleteSetup();
    expect(component.setups).toEqual([]);
    expect(window.localStorage.getItem(SETUPS_KEY)).toBe('[]');
  });

  it('given a saved list in use when deleting it then detaches it from the draws', () => {
    component.listText = 'Anna\nBerta';
    component.collectionName = 'Team';
    component.saveCollection();
    component.draws = [{ kind: 'list', options: 0, listName: 'Team' }];
    component.listToDelete = 'Team';
    spyOn(window, 'confirm').and.returnValue(true);

    component.deleteCollection();

    expect(component.collectionNames).toEqual([]);
    expect(component.draws[0].listName).toBe('');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('[]');
  });

  it('given a countdown when it elapses then signals the end quietly', () => {
    jasmine.clock().install();
    try {
      component.startCountdown(3);
      expect(component.countdownRunning).toBeTrue();
      expect(component.countdownRemaining).toBe(3);

      jasmine.clock().tick(3000);

      expect(component.countdownRemaining).toBe(0);
      expect(component.countdownRunning).toBeFalse();
      expect(component.statusMessage).toBe('Time is up.');
      expect(alarmSpy).toHaveBeenCalledTimes(1);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('given sound disabled when the countdown elapses then stays silent', () => {
    jasmine.clock().install();
    try {
      component.onSoundChange(false);
      component.startCountdown(1);
      jasmine.clock().tick(1000);
    } finally {
      jasmine.clock().uninstall();
    }

    expect(alarmSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(SOUND_KEY)).toBe('off');
  });

  it('given a countdown started from a result when checking it then only that card is counting', () => {
    component.draws = [{ kind: 'time', options: 1 }, { kind: 'time', options: 1 }];
    component.draw();

    component.startCountdown(30, '', 2);

    expect(component.isCounting(component.results[0])).toBeFalse();
    expect(component.isCounting(component.results[1])).toBeTrue();
    component.resetCountdown();
    expect(component.isCounting(component.results[1])).toBeFalse();
  });

  it('given a running countdown when redrawing that draw then stops the countdown', () => {
    component.draws = [{ kind: 'time', options: 1 }];
    component.draw();
    component.startCountdown(30, '', 1);

    component.redraw(1);

    expect(component.countdownRunning).toBeFalse();
    expect(component.countdownRemaining).toBe(0);
  });

  describe('sharing a setup', () => {
    let originalUrl: string;

    beforeEach(() => {
      originalUrl = window.location.href;
    });

    afterEach(() => {
      window.history.replaceState(null, '', originalUrl);
    });

    function codeFrom(link: string): string {
      return new URL(link).searchParams.get('setup') as string;
    }

    function openWith(code: string): RandomDrawComponent {
      const url = new URL(originalUrl);
      url.searchParams.set('setup', code);
      window.history.replaceState(null, '', url.toString());
      return TestBed.createComponent(RandomDrawComponent).componentInstance;
    }

    it('given a setup when sharing then the link round-trips every kind of draw', () => {
      component.collections = [{ name: 'Team', items: ['Ala', 'Zażółć gęślą'] }];
      component.draws = [
        { kind: 'number', options: 12 },
        { kind: 'list', options: 0, listName: 'Team' },
        { kind: 'list', options: 0, listText: 'Pizza\nSushi' },
        { kind: 'time', options: 3 },
        { kind: 'time', options: 1, timeMode: 'list', timeList: '30s "Lub aż do \'stop\'"' },
      ];

      const link = component.shareLink();
      const opened = openWith(codeFrom(link));

      expect(link).toContain('?setup=');
      expect(codeFrom(link)).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(opened.draws.length).toBe(5);
      expect(opened.draws[0]).toEqual(jasmine.objectContaining({ kind: 'number', options: 12 }));
      expect(opened.draws[1]).toEqual(jasmine.objectContaining({ kind: 'list', listText: 'Ala\nZażółć gęślą', listName: '' }));
      expect(opened.draws[3]).toEqual(jasmine.objectContaining({ kind: 'time', options: 3, timeMode: 'range' }));
      expect(opened.draws[4].timeList).toBe('30s "Lub aż do \'stop\'"');
    });

    it('given a shared link when opening then loads it right away and cleans the address', () => {
      component.draws = [{ kind: 'number', options: 7 }];
      const code = codeFrom(component.shareLink());
      const opened = openWith(code);

      expect(opened.draws.length).toBe(1);
      expect(opened.draws[0].options).toBe(7);
      expect(opened.setupOpen).toBeTrue();
      expect(opened.statusMessage).toContain('Loaded the shared setup');
      expect(new URL(window.location.href).searchParams.has('setup')).toBeFalse();
    });

    it('given a shared link when opening then the loaded setup is remembered after a reload', () => {
      component.draws = [{ kind: 'number', options: 7 }, { kind: 'number', options: 8 }];
      const opened = openWith(codeFrom(component.shareLink()));
      opened.ngDoCheck();

      const reopened = TestBed.createComponent(RandomDrawComponent).componentInstance;

      expect(reopened.draws.map((draw) => draw.options)).toEqual([7, 8]);
    });

    it('given a different setup in this browser when opening a link then keeps the old one as a saved setup', () => {
      component.draws = [{ kind: 'number', options: 7 }];
      const code = codeFrom(component.shareLink());
      window.localStorage.setItem(CURRENT_KEY, JSON.stringify([{ kind: 'number', options: 99 }]));

      const opened = openWith(code);

      expect(opened.draws[0].options).toBe(7);
      expect(opened.setups.map((saved) => saved.name)).toEqual(['Before shared link']);
      expect(opened.setups[0].draws[0].options).toBe(99);
      expect(opened.statusMessage).toContain('Before shared link');
    });

    it('given the same setup already in this browser when opening a link then makes no backup', () => {
      component.draws = [{ kind: 'number', options: 7 }];
      const code = codeFrom(component.shareLink());
      window.localStorage.setItem(CURRENT_KEY, JSON.stringify([{ kind: 'number', options: 7 }]));

      const opened = openWith(code);

      expect(opened.setups).toEqual([]);
    });

    it('given garbage in the link when opening then ignores it', () => {
      for (const bad of ['not-valid!!', btoa('{"v":2,"d":[]}'), btoa('{"v":1,"d":[]}')]) {
        const opened = openWith(bad);
        expect(opened.draws.length).withContext(bad).toBe(2);
        expect(opened.statusMessage).withContext(bad).toBe('');
      }
    });

    it('given the share button when clicked then copies the link and shows it', async () => {
      const writeText = jasmine.createSpy('writeText').and.resolveTo();
      spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);

      await component.shareSetup();

      expect(writeText).toHaveBeenCalledWith(component.shareUrl);
      expect(component.shareUrl).toContain('setup=');
      expect(component.statusMessage).toContain('copied');
    });

    it('given no clipboard access when sharing then still shows the link to copy by hand', async () => {
      spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({
        writeText: () => Promise.reject(new Error('denied')),
      } as unknown as Clipboard);

      await component.shareSetup();

      expect(component.shareUrl).toContain('setup=');
      expect(component.statusMessage).toContain('Copy the link');
    });

    it('given an oversized setup when sharing then refuses with a message', async () => {
      component.draws = [{ kind: 'list', options: 0, listText: 'x'.repeat(9000) }];

      await component.shareSetup();

      expect(component.shareUrl).toBe('');
      expect(component.errorMessage).toContain('too large');
    });
  });

  describe('loading a setup from a pasted link', () => {
    function linkFor(draws: { kind?: 'number' | 'list' | 'time'; options: number }[]): string {
      component.draws = draws;
      return component.shareLink();
    }

    it('given a pasted link when loading then applies the setup without opening it', () => {
      const link = linkFor([{ kind: 'number', options: 5 }, { kind: 'number', options: 6 }, { kind: 'time', options: 2 }]);
      const receiver = TestBed.createComponent(RandomDrawComponent).componentInstance;
      receiver.draws = [{ kind: 'number', options: 77 }];

      receiver.linkInput = `  ${link}  `;
      receiver.loadFromLink();

      expect(receiver.draws.map((draw) => draw.options)).toEqual([5, 6, 2]);
      expect(receiver.linkInput).toBe('');
      expect(receiver.setupOpen).toBeTrue();
      expect(receiver.setups.map((saved) => saved.name)).toEqual(['Before shared link']);
      expect(receiver.setups[0].draws[0].options).toBe(77);
      expect(window.localStorage.getItem(CURRENT_KEY)).toContain('"options":6');
    });

    it('given only the code or a link with extra text when loading then still finds the setup', () => {
      const link = linkFor([{ kind: 'number', options: 9 }]);
      const code = new URL(link).searchParams.get('setup') as string;

      for (const text of [code, `see ${link} thanks`, `${link}#top`]) {
        const receiver = TestBed.createComponent(RandomDrawComponent).componentInstance;
        receiver.linkInput = text;
        receiver.loadFromLink();
        expect(receiver.draws.length).withContext(text).toBe(1);
        expect(receiver.draws[0].options).withContext(text).toBe(9);
      }
    });

    it('given an untouched default setup when loading a link then makes no backup', () => {
      const link = linkFor([{ kind: 'number', options: 4 }]);
      const receiver = TestBed.createComponent(RandomDrawComponent).componentInstance;

      receiver.linkInput = link;
      receiver.loadFromLink();

      expect(receiver.setups).toEqual([]);
    });

    it('given something that is not a shared link when loading then explains and keeps the setup', () => {
      for (const text of ['', 'https://example.com/page', 'not a link at all', 'abc?setup=@@@']) {
        const receiver = TestBed.createComponent(RandomDrawComponent).componentInstance;
        const before = JSON.stringify(receiver.draws);
        receiver.linkInput = text;
        receiver.loadFromLink();
        expect(receiver.errorMessage).withContext(text).not.toBe('');
        expect(JSON.stringify(receiver.draws)).withContext(text).toBe(before);
      }
    });

    it('given clipboard access when pasting then loads the link straight away', async () => {
      const link = linkFor([{ kind: 'number', options: 3 }]);
      spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({
        readText: () => Promise.resolve(link),
      } as unknown as Clipboard);
      const receiver = TestBed.createComponent(RandomDrawComponent).componentInstance;

      await receiver.pasteLink();

      expect(receiver.draws[0].options).toBe(3);
    });

    it('given a refused clipboard when pasting then shows a hint', async () => {
      spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({
        readText: () => Promise.reject(new Error('denied')),
      } as unknown as Clipboard);

      await component.pasteLink();

      expect(component.errorMessage).toContain('Paste the link into the field');
    });
  });

  it('given a running countdown when checking pull-to-refresh then reloads are blocked until it stops', () => {
    const refresh = TestBed.inject(PullRefreshService);
    component.draws = [{ kind: 'time', options: 1 }];
    component.draw();

    component.startCountdown(30, '', 1);
    expect(refresh.blocked).toBeTrue();

    component.stopCountdown();
    expect(refresh.blocked).toBeFalse();
  });

  describe('keep screen on', () => {
    let release: jasmine.Spy;
    let request: jasmine.Spy;
    let original: PropertyDescriptor | undefined;

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');
      release = jasmine.createSpy('release').and.resolveTo();
      request = jasmine.createSpy('request').and.callFake(() =>
        Promise.resolve({ release, addEventListener: () => undefined })
      );
      Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    });

    afterEach(() => {
      if (original) {
        Object.defineProperty(navigator, 'wakeLock', original);
      } else {
        delete (navigator as unknown as Record<string, unknown>)['wakeLock'];
      }
    });

    it('given a fresh visit then the screen lock is off by default', () => {
      expect(component.keepAwake).toBeFalse();
      expect(request).not.toHaveBeenCalled();
    });

    it('given the toggle when switched on then requests the lock and when off releases it', async () => {
      await component.toggleKeepAwake();
      expect(component.keepAwake).toBeTrue();
      expect(request).toHaveBeenCalledOnceWith('screen');

      await component.toggleKeepAwake();
      expect(component.keepAwake).toBeFalse();
      expect(release).toHaveBeenCalled();
    });

    it('given a refused lock when switching on then turns itself off with a message', async () => {
      request.and.rejectWith(new Error('denied'));

      await component.toggleKeepAwake();

      expect(component.keepAwake).toBeFalse();
      expect(component.errorMessage).toContain('keep the screen on');
    });

    it('given the lock when the component is destroyed then releases it', async () => {
      await component.toggleKeepAwake();

      component.ngOnDestroy();

      expect(release).toHaveBeenCalled();
    });
  });

  it('given a running countdown when stopping it then keeps the remaining time', () => {
    component.startCountdown(90);

    component.stopCountdown();

    expect(component.countdownRunning).toBeFalse();
    expect(component.countdownRemaining).toBe(90);
    component.resetCountdown();
  });

  it('given sound enabled when drawing then plays the draw sound once', () => {
    component.draws = [{ kind: 'number', options: 10 }];

    component.draw();

    expect(playSpy).toHaveBeenCalledTimes(1);
  });

  it('given an error when drawing then no sound is played', () => {
    component.draws = [{ kind: 'number', options: 0 }];

    component.draw();

    expect(playSpy).not.toHaveBeenCalled();
  });

  it('given results and a countdown when clearing then resets both', () => {
    component.draws = [{ kind: 'number', options: 10 }];
    component.draw();
    component.startCountdown(30);

    component.reset();

    expect(component.results).toEqual([]);
    expect(component.countdownRemaining).toBe(0);
    expect(component.countdownRunning).toBeFalse();
  });

  it('given seconds when formatting then uses minutes and seconds', () => {
    expect(component.formatTime(0)).toBe('00:00');
    expect(component.formatTime(65)).toBe('01:05');
    expect(component.formatTime(3600)).toBe('60:00');
  });

  it('given the setup panel when toggling then it opens and closes', () => {
    expect(component.setupOpen).toBeTrue();

    component.toggleSetup();
    expect(component.setupOpen).toBeFalse();

    component.toggleSetup();
    expect(component.setupOpen).toBeTrue();
  });

  it('given a successful draw then the setup collapses so results stay in view', () => {
    component.draws = [{ kind: 'number', options: 10 }];

    component.draw();

    expect(component.setupOpen).toBeFalse();
    expect(component.results.length).toBe(1);
  });

  it('given an invalid draw then the setup stays open for fixing', () => {
    component.draws = [{ kind: 'number', options: 0 }];

    component.draw();

    expect(component.setupOpen).toBeTrue();
    expect(component.errorMessage).toBe('Draw #1 needs at least 1 option.');
  });

  it('given the current setup when summarising then counts the draws and their kinds', () => {
    component.draws = [
      { kind: 'number', options: 5 },
      { kind: 'list', options: 0 },
      { kind: 'list', options: 0 },
    ];

    expect(component.setupSummary).toBe('3 draws · number, list');
  });
});
