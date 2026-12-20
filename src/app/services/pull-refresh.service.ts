import { Injectable } from '@angular/core';

/**
 * Lets a screen veto pull-to-refresh while a reload would lose work that is
 * not persisted (for example a running countdown).
 */
@Injectable({ providedIn: 'root' })
export class PullRefreshService {
  private readonly blockers = new Set<string>();

  get blocked(): boolean {
    return this.blockers.size > 0;
  }

  block(key: string): void {
    this.blockers.add(key);
  }

  unblock(key: string): void {
    this.blockers.delete(key);
  }

  reload(): void {
    window.location.reload();
  }
}
