import { CommonModule } from '@angular/common';
import { Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { PullRefreshService } from '../services/pull-refresh.service';

const THRESHOLD = 70;
const MAX_PULL = 110;
const RESISTANCE = 0.5;
const IGNORED_TARGETS =
  'textarea, input, select, [contenteditable="true"], [role="dialog"], .cdk-overlay-container, .mat-mdc-select-panel';

/**
 * Pull down from the top of any page on a touch screen to reload the app.
 * Listeners are passive and run outside Angular so scrolling is never slowed.
 */
@Component({
  selector: 'app-pull-to-refresh',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div
      #indicator
      class="ptr-indicator"
      role="status"
      aria-live="polite"
      [attr.aria-label]="state === 'refreshing' ? 'Refreshing' : null"
    >
      <mat-icon [class.spinning]="state === 'refreshing'">refresh</mat-icon>
    </div>
  `,
  styles: [
    `
      .ptr-indicator {
        position: fixed;
        left: 50%;
        top: 0;
        z-index: 1500;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        margin-left: -22px;
        border-radius: 50%;
        background: var(--app-surface);
        color: var(--app-accent);
        border: 1px solid var(--app-border);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
        opacity: 0;
        pointer-events: none;
        transform: translateY(-60px);
        will-change: transform, opacity;
      }

      .ptr-indicator.settling {
        transition: transform 0.25s ease, opacity 0.25s ease;
      }

      mat-icon.spinning {
        animation: ptr-spin 0.8s linear infinite;
      }

      @keyframes ptr-spin {
        to {
          transform: rotate(360deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .ptr-indicator.settling {
          transition: none;
        }

        mat-icon.spinning {
          animation: none;
        }
      }
    `,
  ],
})
export class PullToRefreshComponent implements OnInit, OnDestroy {
  @ViewChild('indicator', { static: true }) private indicator!: ElementRef<HTMLElement>;

  state: 'idle' | 'pulling' | 'ready' | 'refreshing' = 'idle';

  private startY = 0;
  private startX = 0;
  private tracking = false;
  private top = 8;

  private readonly onStart = (event: TouchEvent) => this.handleStart(event);
  private readonly onMove = (event: TouchEvent) => this.handleMove(event);
  private readonly onEnd = () => this.handleEnd();

  constructor(
    private readonly zone: NgZone,
    private readonly refresh: PullRefreshService
  ) {}

  ngOnInit(): void {
    this.zone.runOutsideAngular(() => {
      document.addEventListener('touchstart', this.onStart, { passive: true });
      document.addEventListener('touchmove', this.onMove, { passive: true });
      document.addEventListener('touchend', this.onEnd, { passive: true });
      document.addEventListener('touchcancel', this.onEnd, { passive: true });
    });
  }

  ngOnDestroy(): void {
    document.removeEventListener('touchstart', this.onStart);
    document.removeEventListener('touchmove', this.onMove);
    document.removeEventListener('touchend', this.onEnd);
    document.removeEventListener('touchcancel', this.onEnd);
  }

  private handleStart(event: TouchEvent): void {
    this.tracking = false;
    if (this.state === 'refreshing' || event.touches.length !== 1) {
      return;
    }
    if (this.refresh.blocked || this.scrollTop() > 0) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(IGNORED_TARGETS) || this.insideScrolledContainer(target)) {
      return;
    }

    this.startY = event.touches[0].clientY;
    this.startX = event.touches[0].clientX;
    const header = document.querySelector('.top-header');
    this.top = (header ? header.getBoundingClientRect().bottom : 0) + 8;
    this.tracking = true;
  }

  private handleMove(event: TouchEvent): void {
    if (!this.tracking || event.touches.length !== 1) {
      return;
    }
    const touch = event.touches[0];
    const dy = touch.clientY - this.startY;
    const dx = Math.abs(touch.clientX - this.startX);

    // Upward or mostly sideways movement, or the page started scrolling: not a pull.
    if (dy <= 0 || dx > dy || this.scrollTop() > 0 || this.refresh.blocked) {
      this.cancel();
      return;
    }

    const pull = Math.min(dy * RESISTANCE, MAX_PULL);
    this.state = pull >= THRESHOLD ? 'ready' : 'pulling';
    this.paint(pull, false);
  }

  private handleEnd(): void {
    if (!this.tracking) {
      return;
    }
    this.tracking = false;

    if (this.state === 'ready' && !this.refresh.blocked) {
      this.state = 'refreshing';
      this.paint(THRESHOLD * 0.7, true);
      // Reload outside the gesture so the spinner gets a frame first.
      setTimeout(() => this.refresh.reload(), 250);
      return;
    }
    this.cancel();
  }

  private cancel(): void {
    this.tracking = false;
    if (this.state !== 'refreshing') {
      this.state = 'idle';
      this.hide();
    }
  }

  private paint(pull: number, settling: boolean): void {
    const element = this.indicator.nativeElement;
    const progress = Math.min(pull / THRESHOLD, 1);
    element.classList.toggle('settling', settling);
    element.style.opacity = String(Math.max(progress, settling ? 1 : 0));
    element.style.top = `${this.top}px`;
    element.style.transform = `translateY(${pull - 44}px) rotate(${progress * 270}deg)`;
  }

  private hide(): void {
    const element = this.indicator.nativeElement;
    element.classList.add('settling');
    element.style.opacity = '0';
    element.style.transform = 'translateY(-60px)';
  }

  private scrollTop(): number {
    return window.scrollY || document.scrollingElement?.scrollTop || 0;
  }

  /** True when the touch started inside an element that is itself scrolled down. */
  private insideScrolledContainer(target: Element | null): boolean {
    for (let node: Element | null = target; node && node !== document.body; node = node.parentElement) {
      if (node.scrollTop > 0) {
        return true;
      }
    }
    return false;
  }
}
