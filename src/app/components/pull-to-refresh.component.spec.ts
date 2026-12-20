import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { PullRefreshService } from '../services/pull-refresh.service';
import { PullToRefreshComponent } from './pull-to-refresh.component';

describe('PullToRefreshComponent', () => {
  let fixture: ComponentFixture<PullToRefreshComponent>;
  let refresh: PullRefreshService;
  let reload: jasmine.Spy;
  let host: HTMLElement;

  function touch(type: string, y: number, target: EventTarget = host, x = 100): void {
    const point = new Touch({ identifier: 1, target: target as Element, clientX: x, clientY: y });
    const ended = type === 'touchend' || type === 'touchcancel';
    target.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true,
        touches: ended ? [] : [point],
        changedTouches: [point],
      })
    );
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [PullToRefreshComponent] });
    refresh = TestBed.inject(PullRefreshService);
    reload = spyOn(refresh, 'reload').and.stub();
    fixture = TestBed.createComponent(PullToRefreshComponent);
    fixture.detectChanges();
    host = document.createElement('div');
    document.body.appendChild(host);
    window.scrollTo(0, 0);
  });

  afterEach(() => {
    fixture.destroy();
    host.remove();
  });

  it('given a long pull from the top when released then reloads the app', fakeAsync(() => {
    touch('touchstart', 100);
    touch('touchmove', 150);
    touch('touchmove', 260);
    expect(fixture.componentInstance.state).toBe('ready');

    touch('touchend', 260);
    expect(fixture.componentInstance.state).toBe('refreshing');
    tick(300);

    expect(reload).toHaveBeenCalledTimes(1);
  }));

  it('given a short pull when released then does nothing', fakeAsync(() => {
    touch('touchstart', 100);
    touch('touchmove', 140);
    expect(fixture.componentInstance.state).toBe('pulling');

    touch('touchend', 140);
    tick(400);

    expect(fixture.componentInstance.state).toBe('idle');
    expect(reload).not.toHaveBeenCalled();
  }));

  it('given an upward or sideways move then is not treated as a pull', fakeAsync(() => {
    touch('touchstart', 300);
    touch('touchmove', 200);
    touch('touchend', 200);

    touch('touchstart', 100, host, 100);
    touch('touchmove', 140, host, 300);
    touch('touchend', 140);
    tick(400);

    expect(reload).not.toHaveBeenCalled();
  }));

  it('given a touch inside a text field then ignores the gesture', fakeAsync(() => {
    const area = document.createElement('textarea');
    host.appendChild(area);

    touch('touchstart', 100, area);
    touch('touchmove', 300, area);
    touch('touchend', 300, area);
    tick(400);

    expect(reload).not.toHaveBeenCalled();
  }));

  it('given a screen that blocks refreshing then a long pull does not reload', fakeAsync(() => {
    refresh.block('test');

    touch('touchstart', 100);
    touch('touchmove', 300);
    touch('touchend', 300);
    tick(400);

    expect(reload).not.toHaveBeenCalled();
    refresh.unblock('test');
  }));

  it('given a page scrolled down when pulling then does not start a refresh', fakeAsync(() => {
    const filler = document.createElement('div');
    filler.style.height = '3000px';
    document.body.appendChild(filler);
    window.scrollTo(0, 200);

    touch('touchstart', 100);
    touch('touchmove', 300);
    touch('touchend', 300);
    tick(400);

    window.scrollTo(0, 0);
    filler.remove();
    expect(reload).not.toHaveBeenCalled();
  }));

  it('given a second finger when pulling then cancels the gesture', fakeAsync(() => {
    touch('touchstart', 100);
    const a = new Touch({ identifier: 1, target: host, clientX: 100, clientY: 250 });
    const b = new Touch({ identifier: 2, target: host, clientX: 200, clientY: 250 });
    host.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [a, b] }));
    touch('touchend', 250);
    tick(400);

    expect(reload).not.toHaveBeenCalled();
  }));
});
