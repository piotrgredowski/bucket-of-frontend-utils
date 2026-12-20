import { CommonModule } from '@angular/common';
import { Component, DoCheck, HostListener, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { PullRefreshService } from '../services/pull-refresh.service';
import { DrawSoundService } from './draw-sound.service';

type DrawKind = 'number' | 'list' | 'time';

interface DrawSlot {
  kind?: DrawKind;
  options: number;
  listText?: string;
  listName?: string;
  timeMode?: 'range' | 'list';
  timeList?: string;
}

interface DrawResult {
  drawNumber: number;
  value: string;
  seconds: number | null;
  note?: string;
}

interface SharedDraw {
  k: 'n' | 'l' | 't';
  o?: number;
  t?: string;
  m?: 'l';
  tl?: string;
}

interface SharedSetup {
  v: 1;
  d: SharedDraw[];
}

interface SavedSetup {
  name: string;
  draws: DrawSlot[];
}

interface SavedCollection {
  name: string;
  items: string[];
}

const STORAGE_KEY = 'bucket-of-frontend-utils.random-draw.collections';
const SOUND_KEY = 'bucket-of-frontend-utils.random-draw.sound';
const CURRENT_SETUP_KEY = 'bucket-of-frontend-utils.random-draw.current-setup';
const SETUPS_KEY = 'bucket-of-frontend-utils.random-draw.setups';
const SHARE_PARAM = 'setup';
const MAX_SHARE_LINK_LENGTH = 8000;
const MAX_SHARED_DRAWS = 30;
const BACKUP_SETUP_NAME = 'Before shared link';
const PULL_REFRESH_KEY = 'random-draw-countdown';

@Component({
  selector: 'app-random-draw',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
  ],
  template: `
    <div class="draw-container" [class.has-results]="results.length > 0 && !setupOpen">
      <mat-card class="draw-card">

        <mat-card-content>
          <div class="setup-panel" [class.open]="setupOpen">
            <button
              type="button"
              class="setup-toggle"
              (click)="toggleSetup()"
              [attr.aria-expanded]="setupOpen"
              aria-controls="draw-setup"
            >
              <span class="setup-toggle-icon" aria-hidden="true">
                <mat-icon>tune</mat-icon>
              </span>
              <span class="setup-title">Setup</span>
              <span class="setup-summary">{{ setupSummary }}</span>
              <mat-icon class="chevron" aria-hidden="true">expand_more</mat-icon>
            </button>

            <div class="setup-collapse" id="draw-setup" [attr.aria-hidden]="!setupOpen">
              <div class="setup-collapse-inner">
                <div class="setup">
                  <div class="setup-intro">
                    <span class="intro-avatar"><mat-icon>casino</mat-icon></span>
                    <div class="intro-text">
                      <h1>Random Draw</h1>
                      <p>Set up each draw, then draw everything at once.</p>
                    </div>
                  </div>
            <section class="section">
              <h2>Draws</h2>

              <div class="draw-block" *ngFor="let draw of draws; let index = index; trackBy: trackDraw">
                <div class="draw-row">
                  <div class="draw-header">
                    <span class="draw-label">Draw #{{ index + 1 }}</span>

                    <button
                      mat-icon-button
                      type="button"
                      class="remove-button"
                      [attr.aria-label]="'Remove draw ' + (index + 1)"
                      (click)="removeDraw(index)"
                      [disabled]="draws.length === 1"
                    >
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  </div>

                  <div class="field type-field">
                    <span class="field-label">Type</span>
                    <div
                      class="segmented-control"
                      role="radiogroup"
                      [attr.aria-label]="'Type for draw ' + (index + 1)"
                    >
                      <button
                        #typeNumber
                        type="button"
                        role="radio"
                        class="segment-button type-segment"
                        data-value="number"
                        [class.active]="kindOf(draw) === 'number'"
                        [attr.aria-checked]="kindOf(draw) === 'number'"
                        [attr.tabindex]="kindOf(draw) === 'number' ? 0 : -1"
                        (click)="setKind(index, 'number')"
                        (keydown.arrowright)="$event.preventDefault(); setKind(index, 'list'); typeList.focus()"
                        (keydown.arrowdown)="$event.preventDefault(); setKind(index, 'list'); typeList.focus()"
                        (keydown.arrowleft)="$event.preventDefault(); setKind(index, 'time'); typeTime.focus()"
                        (keydown.arrowup)="$event.preventDefault(); setKind(index, 'time'); typeTime.focus()"
                      >
                        <mat-icon class="segment-icon" aria-hidden="true">tag</mat-icon>
                        <span>Number</span>
                      </button>
                      <button
                        #typeList
                        type="button"
                        role="radio"
                        class="segment-button type-segment"
                        data-value="list"
                        [class.active]="kindOf(draw) === 'list'"
                        [attr.aria-checked]="kindOf(draw) === 'list'"
                        [attr.tabindex]="kindOf(draw) === 'list' ? 0 : -1"
                        (click)="setKind(index, 'list')"
                        (keydown.arrowright)="$event.preventDefault(); setKind(index, 'time'); typeTime.focus()"
                        (keydown.arrowdown)="$event.preventDefault(); setKind(index, 'time'); typeTime.focus()"
                        (keydown.arrowleft)="$event.preventDefault(); setKind(index, 'number'); typeNumber.focus()"
                        (keydown.arrowup)="$event.preventDefault(); setKind(index, 'number'); typeNumber.focus()"
                      >
                        <mat-icon class="segment-icon" aria-hidden="true">format_list_bulleted</mat-icon>
                        <span>List</span>
                      </button>
                      <button
                        #typeTime
                        type="button"
                        role="radio"
                        class="segment-button type-segment"
                        data-value="time"
                        [class.active]="kindOf(draw) === 'time'"
                        [attr.aria-checked]="kindOf(draw) === 'time'"
                        [attr.tabindex]="kindOf(draw) === 'time' ? 0 : -1"
                        (click)="setKind(index, 'time')"
                        (keydown.arrowright)="$event.preventDefault(); setKind(index, 'number'); typeNumber.focus()"
                        (keydown.arrowdown)="$event.preventDefault(); setKind(index, 'number'); typeNumber.focus()"
                        (keydown.arrowleft)="$event.preventDefault(); setKind(index, 'list'); typeList.focus()"
                        (keydown.arrowup)="$event.preventDefault(); setKind(index, 'list'); typeList.focus()"
                      >
                        <mat-icon class="segment-icon" aria-hidden="true">schedule</mat-icon>
                        <span>Time</span>
                      </button>
                    </div>
                  </div>

                  <div class="field times-mode-field" *ngIf="kindOf(draw) === 'time'">
                    <span class="field-label">Times</span>
                    <div
                      class="segmented-control segmented-control--two"
                      role="radiogroup"
                      [attr.aria-label]="'Time source for draw ' + (index + 1)"
                    >
                      <button
                        #timeRange
                        type="button"
                        role="radio"
                        class="segment-button mode-segment"
                        data-value="range"
                        [class.active]="(draw.timeMode || 'range') === 'range'"
                        [attr.aria-checked]="(draw.timeMode || 'range') === 'range'"
                        [attr.tabindex]="(draw.timeMode || 'range') === 'range' ? 0 : -1"
                        (click)="setTimeMode(index, 'range')"
                        (keydown.arrowright)="$event.preventDefault(); setTimeMode(index, 'list'); timeListBtn.focus()"
                        (keydown.arrowdown)="$event.preventDefault(); setTimeMode(index, 'list'); timeListBtn.focus()"
                        (keydown.arrowleft)="$event.preventDefault(); setTimeMode(index, 'list'); timeListBtn.focus()"
                        (keydown.arrowup)="$event.preventDefault(); setTimeMode(index, 'list'); timeListBtn.focus()"
                      >
                        <span>Random range</span>
                      </button>
                      <button
                        #timeListBtn
                        type="button"
                        role="radio"
                        class="segment-button mode-segment"
                        data-value="list"
                        [class.active]="draw.timeMode === 'list'"
                        [attr.aria-checked]="draw.timeMode === 'list'"
                        [attr.tabindex]="draw.timeMode === 'list' ? 0 : -1"
                        (click)="setTimeMode(index, 'list')"
                        (keydown.arrowright)="$event.preventDefault(); setTimeMode(index, 'range'); timeRange.focus()"
                        (keydown.arrowdown)="$event.preventDefault(); setTimeMode(index, 'range'); timeRange.focus()"
                        (keydown.arrowleft)="$event.preventDefault(); setTimeMode(index, 'range'); timeRange.focus()"
                        (keydown.arrowup)="$event.preventDefault(); setTimeMode(index, 'range'); timeRange.focus()"
                      >
                        <span>My list of times</span>
                      </button>
                    </div>
                  </div>

                  <label class="field options-field" *ngIf="kindOf(draw) === 'number' || (kindOf(draw) === 'time' && (draw.timeMode || 'range') === 'range')">
                    <span class="field-label">
                      {{ kindOf(draw) === 'time' ? 'Max minutes' : 'Options' }}
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      inputmode="numeric"
                      [(ngModel)]="draw.options"
                      [attr.aria-label]="(kindOf(draw) === 'time' ? 'Max minutes for draw ' : 'Options for draw ') + (index + 1)"
                    />
                  </label>

                  <label class="field saved-field" *ngIf="kindOf(draw) === 'list'">
                    <span class="field-label">Saved list</span>
                    <select
                      [ngModel]="draw.listName || ''"
                      (ngModelChange)="setListName(index, $event)"
                      [attr.aria-label]="'Saved list for draw ' + (index + 1)"
                    >
                      <option value="">Type items below</option>
                      <option *ngFor="let name of collectionNames" [value]="name">
                        {{ name }}
                      </option>
                    </select>
                  </label>
                </div>

                <textarea
                  class="draw-list time-list"
                  *ngIf="kindOf(draw) === 'time' && draw.timeMode === 'list'"
                  rows="2"
                  placeholder='Times, e.g. 5s, 10s, 1m, 60s "Until I say stop" (comma or one per line)'
                  [attr.aria-label]="'Times for draw ' + (index + 1)"
                  [(ngModel)]="draw.timeList"
                ></textarea>

                <textarea
                  class="draw-list"
                  *ngIf="kindOf(draw) === 'list' && !draw.listName"
                  rows="3"
                  [placeholder]="'Options for draw #' + (index + 1) + ', one per line'"
                  [attr.aria-label]="'Options for draw ' + (index + 1) + ', one per line'"
                  [(ngModel)]="draw.listText"
                ></textarea>
              </div>

              <button mat-stroked-button type="button" class="add-button" (click)="addDraw()">
                <mat-icon>add</mat-icon>
                Add draw
              </button>
              <p class="hint">
                Number returns 1 to N, List picks one of your items, Time returns a
                random countdown from 5 seconds to N minutes, or one of your own times
                such as 5s, 10s, 30s, 1m, 1:30. Add a note in quotes: 60s "Until I say stop".
              </p>
            </section>

            <section class="section">
              <h2>Saved setups</h2>
              <div class="save-row">
                <input
                  class="name-input setup-name-input"
                  type="text"
                  aria-label="Setup name"
                  placeholder="Setup name"
                  [(ngModel)]="setupName"
                  (keydown.enter)="saveSetup()"
                />
                <button mat-raised-button type="button" color="primary" class="save-setup-button" (click)="saveSetup()">
                  <mat-icon>bookmark_add</mat-icon>
                  Save
                </button>
              </div>

              <div class="manage-row" *ngIf="setups.length > 0">
                <label class="field manage-field">
                  <span class="field-label">Load saved setup</span>
                  <select
                    class="setup-select"
                    aria-label="Saved setup to load"
                    [ngModel]="setupToLoad"
                    (ngModelChange)="selectSetup($event)"
                  >
                    <option value="">Choose a setup</option>
                    <option *ngFor="let saved of setups" [value]="saved.name">
                      {{ saved.name }}
                    </option>
                  </select>
                </label>
                <div class="manage-actions single">
                  <button mat-stroked-button type="button" class="delete-setup-button danger-stroked" (click)="deleteSetup()" [disabled]="!setupToLoad">
                    <mat-icon>delete_outline</mat-icon>
                    Delete setup
                  </button>
                </div>
              </div>

              <p class="hint">
                The setup you are using is remembered automatically in this browser.
                Save it with a name to bring the whole set of draws back later.
              </p>

              <div class="manage-actions single share-actions">
                <button mat-stroked-button type="button" class="share-setup-button" (click)="shareSetup()">
                  <mat-icon>share</mat-icon>
                  Share setup
                </button>
              </div>
              <input
                class="share-link"
                *ngIf="shareUrl"
                type="text"
                readonly
                aria-label="Link to share this setup"
                [value]="shareUrl"
                (focus)="$any($event.target).select()"
              />
              <p class="hint" *ngIf="shareUrl">
                Anyone with this link can load the setup. Items from saved lists are included in the link.
              </p>

              <div class="save-row link-row">
                <input
                  class="name-input link-input"
                  type="text"
                  inputmode="url"
                  autocomplete="off"
                  aria-label="Shared setup link"
                  placeholder="Paste a shared link to load it"
                  [(ngModel)]="linkInput"
                  (keydown.enter)="loadFromLink()"
                />
                <button mat-stroked-button type="button" class="paste-link-button" aria-label="Paste from clipboard" title="Paste from clipboard" (click)="pasteLink()">
                  <mat-icon>content_paste</mat-icon>
                </button>
                <button mat-raised-button color="primary" type="button" class="load-link-button" (click)="loadFromLink()">
                  <mat-icon>download</mat-icon>
                  Load
                </button>
              </div>
            </section>

            <section class="section">
              <h2>Saved lists</h2>
              <textarea
                class="list-input"
                rows="4"
                aria-label="Items to save as a list, one per line"
                placeholder="Paste items, one per line, to reuse them in any draw"
                [(ngModel)]="listText"
              ></textarea>

              <div class="save-row">
                <input
                  class="name-input"
                  type="text"
                  aria-label="List name"
                  placeholder="List name"
                  [(ngModel)]="collectionName"
                  (keydown.enter)="saveCollection()"
                />
                <button mat-raised-button type="button" color="primary" (click)="saveCollection()">
                  <mat-icon>save</mat-icon>
                  {{ editingName ? 'Update list' : 'Save list' }}
                </button>
                <button mat-button type="button" class="cancel-edit-button" *ngIf="editingName" (click)="cancelEdit()">
                  Cancel
                </button>
              </div>
              <p class="hint" *ngIf="editingName">Editing "{{ editingName }}". Change the items or the name, then update.</p>

              <div class="manage-row" *ngIf="collectionNames.length > 0">
                <label class="field manage-field">
                  <span class="field-label">Manage saved list</span>
                  <select
                    aria-label="Saved list to edit or remove"
                    [ngModel]="listToDelete"
                    (ngModelChange)="listToDelete = $event"
                  >
                    <option value="">Choose a list</option>
                    <option *ngFor="let name of collectionNames" [value]="name">
                      {{ name }}
                    </option>
                  </select>
                </label>
                <div class="manage-actions">
                  <button mat-stroked-button type="button" class="edit-list-button" (click)="editCollection()" [disabled]="!listToDelete">
                    <mat-icon>edit</mat-icon>
                    Edit
                  </button>
                  <button mat-stroked-button type="button" class="delete-list-button danger-stroked" (click)="deleteCollection()" [disabled]="!listToDelete">
                    <mat-icon>delete_outline</mat-icon>
                    Delete
                  </button>
                </div>
              </div>

              <p class="hint">
                Saved lists stay in this browser only. They are listed by name only;
                contents appear only when you choose Edit.
              </p>
            </section>
                </div>
              </div>
            </div>
          </div>

          <p class="error" *ngIf="errorMessage">{{ errorMessage }}</p>
          <p class="status" *ngIf="statusMessage">{{ statusMessage }}</p>

          <div class="results" *ngIf="results.length > 0">
            <div class="result-row" *ngFor="let result of results">
              <span class="result-label">Draw #{{ result.drawNumber }}</span>
              <span class="result-value" [class.counting]="isCounting(result)">{{ isCounting(result) ? formatTime(countdownRemaining) : result.value }}</span>
              <span class="result-note" *ngIf="result.note">{{ result.note }}</span>
              <div class="result-actions">
                <button
                  mat-icon-button
                  type="button"
                  class="redraw-button"
                  [attr.aria-label]="'Redraw draw ' + result.drawNumber"
                  (click)="redraw(result.drawNumber)"
                >
                  <mat-icon>refresh</mat-icon>
                </button>
              </div>
              <ng-container *ngIf="result.seconds !== null">
                <button
                  mat-raised-button
                  color="warn"
                  type="button"
                  class="start-timer-button timer-stop-button"
                  *ngIf="isCounting(result) && countdownRunning"
                  (click)="stopCountdown()"
                >
                  <mat-icon>pause</mat-icon>
                  Stop
                </button>
                <button
                  mat-raised-button
                  color="primary"
                  type="button"
                  class="start-timer-button"
                  *ngIf="isCounting(result) && !countdownRunning"
                  (click)="startCountdown(countdownRemaining, countdownNote, result.drawNumber)"
                >
                  <mat-icon>play_arrow</mat-icon>
                  Resume
                </button>
                <button
                  mat-raised-button
                  color="primary"
                  type="button"
                  class="start-timer-button"
                  *ngIf="!isCounting(result)"
                  (click)="startCountdown(result.seconds || 0, result.note, result.drawNumber)"
                >
                  <mat-icon>play_arrow</mat-icon>
                  Start {{ result.value }}
                </button>
              </ng-container>

            </div>

          </div>

        </mat-card-content>
      </mat-card>

      <div class="action-bar">
        <button mat-raised-button color="primary" type="button" class="draw-button" (click)="draw()">
          <mat-icon>casino</mat-icon>
          Draw
        </button>
        <label class="sound-toggle" [class.on]="soundEnabled" title="Sound after drawing">
          <input
            type="checkbox"
            [ngModel]="soundEnabled"
            (ngModelChange)="onSoundChange($event)"
            aria-label="Sound after drawing"
          />
          <mat-icon>{{ soundEnabled ? 'volume_up' : 'volume_off' }}</mat-icon>
          <span class="pill-text">Sound</span>
        </label>
        <button
          type="button"
          class="setup-button"
          [class.active]="setupOpen"
          [attr.aria-expanded]="setupOpen"
          aria-controls="draw-setup"
          aria-label="Setup"
          title="Setup"
          (click)="toggleSetup()"
        >
          <mat-icon>tune</mat-icon>
          <span class="pill-text">Setup</span>
        </button>
        <button
          type="button"
          class="setup-button awake-button"
          *ngIf="wakeLockSupported"
          [class.active]="keepAwake"
          [attr.aria-pressed]="keepAwake"
          aria-label="Keep screen on"
          title="Keep screen on"
          (click)="toggleKeepAwake()"
        >
          <mat-icon>{{ keepAwake ? 'visibility' : 'visibility_off' }}</mat-icon>
          <span class="pill-text">Awake</span>
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .draw-container {
        width: min(760px, calc(100vw - 32px));
        margin: 24px auto 16px auto;
      }

      .draw-card {
        width: 100%;
      }

      .draw-avatar {
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #7b4397 0%, #dc2430 100%);
        color: white;
      }

      h1 {
        margin: 0;
        font-size: 1.5rem;
        line-height: 1.25;
        color: var(--app-text);
      }

      h2 {
        margin: 0 0 12px 0;
        font-size: 1rem;
        font-weight: 500;
        color: var(--app-text);
      }

      .setup-toggle {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 44px;
        padding: 8px 0;
        border: 0;
        border-bottom: 1px solid var(--app-border);
        background: none;
        color: var(--app-text);
        font: inherit;
        text-align: left;
        cursor: pointer;
      }

      .setup-toggle mat-icon {
        color: var(--app-accent);
      }

      .setup-title {
        font-weight: 500;
      }

      .setup-summary {
        margin-left: auto;
        font-size: 0.8rem;
        color: var(--app-muted);
        text-align: right;
      }

      .section {
        padding: 16px 0;
        border-bottom: 1px solid var(--app-border);
      }

      .draw-block {
        padding: 12px;
        margin-bottom: 12px;
        border: 1px solid var(--app-border);
        border-radius: 8px;
        background: var(--app-surface-alt);
      }

      .draw-row {
        display: grid;
        grid-template-columns: minmax(72px, auto) minmax(0, 1fr) minmax(0, 1fr) auto;
        align-items: end;
        gap: 12px;
      }

      .draw-label {
        font-weight: 500;
        padding-bottom: 10px;
        color: var(--app-text);
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .field-label {
        font-size: 0.75rem;
        color: var(--app-muted);
      }

      input,
      select,
      textarea {
        font: inherit;
        font-size: 16px;
        width: 100%;
        min-height: 44px;
        padding: 10px 12px;
        border: 1px solid var(--app-input-border);
        border-radius: 6px;
        box-sizing: border-box;
        background: var(--app-input-bg);
        color: var(--app-text);
      }

      textarea {
        resize: vertical;
      }

      .list-input,
      .draw-list {
        margin-bottom: 12px;
      }

      .save-row {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: flex-end;
        margin-bottom: 12px;
      }

      .name-input {
        flex: 1 1 200px;
        min-width: 0;
      }

      .manage-row {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 12px;
      }

      .manage-field {
        width: 100%;
      }

      .manage-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .setup-name-input {
        flex: 1 1 120px;
      }

      .manage-actions.single {
        grid-template-columns: 1fr;
      }

      .manage-actions button {
        min-height: 44px;
        --mdc-outlined-button-disabled-label-text-color: var(--app-muted);
        --mdc-outlined-button-disabled-outline-color: var(--app-border);
      }

      .manage-actions button[disabled] {
        opacity: 0.6;
      }

      .hint {
        margin: 8px 0 0 0;
        font-size: 0.8rem;
        color: var(--app-muted);
      }

      .error {
        margin: 12px 0 0 0;
        color: var(--app-danger);
      }

      .status {
        margin: 12px 0 0 0;
        color: var(--app-success);
      }

      .results {
        margin-top: 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .result-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
        padding: 12px 14px;
        border-radius: 10px;
        background: var(--app-result-bg);
      }

      .result-label {
        font-size: 0.8rem;
        color: var(--app-muted);
      }

      .result-value {
        font-size: 1.35rem;
        font-weight: 600;
        color: var(--app-accent);
        word-break: break-word;
        flex: 1 1 120px;
        min-width: 0;
      }

      .result-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: auto;
      }

      .redraw-button {
        color: var(--app-accent);
      }

      .start-timer-button {
        flex: 1 1 100%;
        min-height: 64px;
        font-size: 1.25rem;
        font-weight: 600;
        border-radius: 12px;
      }

      .start-timer-button mat-icon {
        width: 32px;
        height: 32px;
        font-size: 32px;
        margin-right: 8px;
      }

      .countdown {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin-top: 16px;
        padding: 12px 16px;
        border-radius: 10px;
        border: 1px solid var(--app-border);
        background: var(--app-surface-alt);
      }

      .countdown mat-icon {
        color: var(--app-accent);
      }

      .countdown-value {
        font-size: 1.9rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--app-text);
      }

      .countdown-stop {
        min-height: 40px;
        margin-left: auto;
      }

      .action-bar {
        position: sticky;
        bottom: 62px;
        z-index: 900;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin-top: 16px;
        padding: 10px 12px;
        border: 1px solid var(--app-border);
        border-radius: 12px;
        background: var(--app-surface);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
      }

      .draw-button {
        flex: 1 1 160px;
        min-height: 48px;
        font-size: 1rem;
      }

      .setup-button,
      .sound-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 48px;
        padding: 0 14px;
        border: 1px solid var(--app-border);
        border-radius: 12px;
        background: transparent;
        color: var(--app-muted);
        font: inherit;
        font-size: 0.9rem;
        font-weight: 500;
        cursor: pointer;
        user-select: none;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }

      .setup-button:hover,
      .sound-toggle:hover {
        border-color: var(--app-accent);
      }

      .setup-button.active,
      .sound-toggle.on {
        border-color: var(--app-accent);
        background: color-mix(in srgb, var(--app-accent) 16%, transparent);
        color: var(--app-accent);
      }

      .setup-button:focus-visible,
      .sound-toggle:focus-within {
        outline: 2px solid var(--app-accent);
        outline-offset: 2px;
      }

      .sound-toggle input {
        position: absolute;
        opacity: 0;
        width: 1px;
        height: 1px;
        pointer-events: none;
      }

      /* ---- visual polish ---- */
      .setup-intro {
        margin: 16px 0 4px 0;
        padding: 0;
      }

      .draw-card {
        border-radius: 18px;
        overflow: hidden;
      }

      .draw-avatar {
        box-shadow: 0 4px 14px rgba(220, 36, 48, 0.35);
      }

      .setup-toggle {
        padding: 10px 12px;
        margin: 0;
        border: 1px solid var(--app-border);
        border-radius: 12px;
        background: var(--app-surface-alt);
        transition: border-color 0.15s ease, background 0.15s ease;
      }

      .setup-toggle:hover {
        border-color: var(--app-accent);
      }

      .setup-toggle:focus-visible,
      .draw-button:focus-visible {
        outline: 2px solid var(--app-accent);
        outline-offset: 2px;
      }

      .section {
        border-bottom: 0;
        padding: 20px 0 8px 0;
      }

      .section + .section {
        border-top: 1px solid var(--app-border);
        margin-top: 12px;
      }

      h2 {
        font-size: 0.8rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--app-muted);
      }

      .draw-block {
        border-radius: 14px;
        background: var(--app-surface-alt);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
      }

      .draw-label {
        font-weight: 600;
        color: var(--app-accent);
      }

      .save-row {
        align-items: stretch;
      }

      .save-row button,
      .name-input {
        min-height: 48px;
      }

      .results {
        gap: 14px;
        margin-top: 20px;
      }

      .result-row {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-areas:
          'label actions'
          'value value'
          'note note'
          'start start';
        align-items: center;
        gap: 4px 8px;
        padding: 14px 16px 16px 16px;
        border-radius: 16px;
        border: 1px solid var(--app-border);
        background: linear-gradient(160deg, var(--app-result-bg) 0%, var(--app-surface-alt) 100%);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
        animation: result-in 0.25s ease-out;
      }

      .result-label {
        grid-area: label;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .result-actions {
        grid-area: actions;
        margin: 0;
      }

      .result-value {
        grid-area: value;
        flex: none;
        text-align: center;
        font-size: clamp(2rem, 9vw, 3rem);
        line-height: 1.15;
        padding: 6px 0 10px 0;
      }

      .result-value.counting {
        font-variant-numeric: tabular-nums;
        font-size: clamp(3rem, 18vw, 4.5rem);
        line-height: 1;
        padding: 10px 0 12px 0;
      }

      .timer-stop-button {
        box-shadow: 0 4px 14px rgba(244, 67, 54, 0.35);
      }

      .result-note {
        grid-area: note;
        text-align: center;
        font-size: 1.05rem;
        color: var(--app-text);
        padding: 0 0 12px 0;
        word-break: break-word;
      }

      .countdown-note {
        font-size: 1.1rem;
        color: var(--app-text);
        word-break: break-word;
      }

      .start-timer-button {
        grid-area: start;
        width: 100%;
        box-shadow: 0 4px 14px rgba(63, 81, 181, 0.35);
      }

      .draw-again-button {
        width: 100%;
        min-height: 48px;
        margin-top: 14px;
        border-radius: 12px;
      }

      .countdown {
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
        margin-top: 20px;
        padding: 18px 16px;
        text-align: center;
        border-radius: 18px;
        background: linear-gradient(160deg, var(--app-surface-alt) 0%, var(--app-result-bg) 100%);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
      }

      .countdown mat-icon {
        align-self: center;
      }

      .countdown-value {
        font-size: clamp(3rem, 18vw, 4.5rem);
        font-weight: 700;
        line-height: 1;
        letter-spacing: 0.02em;
      }

      .countdown-stop {
        margin: 6px 0 0 0;
        min-height: 48px;
        border-radius: 12px;
      }

      .action-bar {
        border-radius: 16px;
        background: color-mix(in srgb, var(--app-surface) 88%, transparent);
        -webkit-backdrop-filter: blur(10px);
        backdrop-filter: blur(10px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
      }

      .draw-button {
        border-radius: 12px;
      }

      @keyframes result-in {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }

      /* ---- results fill the screen ---- */
      .draw-container.has-results {
        display: flex;
        flex-direction: column;
        min-height: calc(100dvh - 88px - 50px - 84px);
      }

      .draw-container.has-results .draw-card {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
      }

      .draw-container.has-results mat-card-content {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
      }

      .draw-container.has-results .results {
        flex: 1 1 auto;
        margin-bottom: 4px;
      }

      .draw-container.has-results .result-row {
        flex: 1 1 auto;
        grid-template-rows: auto 1fr auto auto;
      }

      .draw-container.has-results .result-value {
        align-self: center;
        padding: 0;
      }

      .draw-container.has-results .result-row {
        padding: 10px 14px 14px 14px;
      }

      .draw-container.has-results .results {
        gap: 10px;
        margin-top: 12px;
      }

      /* ---- setup accordion panel ---- */
      .setup-panel {
        border: 1px solid var(--app-border);
        border-radius: 14px;
        background: var(--app-surface-alt);
        overflow: hidden;
        transition: border-color 0.2s ease;
      }

      .setup-panel.open {
        border-color: color-mix(in srgb, var(--app-accent) 45%, var(--app-border));
      }

      .setup-panel .setup-toggle {
        min-height: 52px;
        margin: 0;
        padding: 10px 14px;
        border: 0;
        border-radius: 0;
        background: transparent;
      }

      .setup-panel .setup-toggle:hover {
        background: color-mix(in srgb, var(--app-accent) 8%, transparent);
      }

      .setup-panel .setup-toggle:focus-visible {
        outline: 2px solid var(--app-accent);
        outline-offset: -2px;
      }

      .setup-toggle .chevron {
        transition: transform 0.25s ease;
      }

      .setup-panel.open .chevron {
        transform: rotate(180deg);
      }

      .setup-summary {
        padding: 4px 10px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--app-accent) 14%, transparent);
        color: var(--app-accent);
        font-size: 0.78rem;
        font-weight: 500;
      }

      .setup-collapse {
        display: grid;
        grid-template-rows: 0fr;
        visibility: hidden;
        transition: grid-template-rows 0.25s ease, visibility 0s linear 0.25s;
      }

      .setup-panel.open .setup-collapse {
        grid-template-rows: 1fr;
        visibility: visible;
        transition: grid-template-rows 0.25s ease, visibility 0s;
      }

      .setup-collapse-inner {
        min-height: 0;
        overflow: hidden;
      }

      .setup-panel .setup {
        padding: 0 14px 14px 14px;
        border-top: 1px solid var(--app-border);
      }

      .setup-intro {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 0;
        padding: 14px 0 2px 0;
      }

      .intro-avatar {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: linear-gradient(135deg, #7b4397 0%, #dc2430 100%);
        color: white;
        box-shadow: 0 4px 12px rgba(220, 36, 48, 0.3);
      }

      .intro-text h1 {
        font-size: 1.1rem;
      }

      .intro-text p {
        margin: 2px 0 0 0;
        font-size: 0.82rem;
        color: var(--app-muted);
      }

      .setup-panel .section:first-of-type {
        padding-top: 12px;
      }

      .setup-panel .draw-block {
        background: var(--app-surface);
      }

      /* flatten the outer card: the setup panel and result cards are the surfaces */
      .draw-card {
        background: transparent;
        box-shadow: none;
        border-radius: 0;
        overflow: visible;
      }

      .draw-card mat-card-content {
        padding: 0;
      }

      /* ---- cohesive control system ---- */
      :host {
        --mdc-outlined-button-container-shape: 10px;
        --mdc-outlined-button-outline-color: var(--app-border);
        --mdc-outlined-button-label-text-color: var(--app-text);
        --mdc-outlined-button-disabled-label-text-color: var(--app-muted);
        --mdc-outlined-button-disabled-outline-color: var(--app-border);
        --mdc-protected-button-container-shape: 12px;
        --mdc-text-button-container-shape: 10px;
      }

      .setup-panel {
        box-shadow: var(--app-shadow-sm);
      }

      .setup-panel.open {
        border-color: var(--app-accent-border);
      }

      .setup-panel .setup-toggle {
        gap: 10px;
        padding: 9px 12px;
        -webkit-tap-highlight-color: transparent;
      }

      .setup-panel .setup-toggle:hover {
        background: var(--app-hover-surface);
      }

      .setup-panel .setup-toggle:active {
        background: var(--app-accent-soft);
      }

      .setup-toggle-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        flex-shrink: 0;
        border-radius: 9px;
        background: var(--app-accent-soft);
        color: var(--app-accent);
      }

      .setup-toggle-icon mat-icon {
        width: 18px;
        height: 18px;
        font-size: 18px;
        line-height: 18px;
      }

      .setup-title {
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--app-text);
        flex-shrink: 0;
      }

      .setup-summary {
        margin-left: auto;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid var(--app-accent-border);
        background: var(--app-accent-soft);
        color: var(--app-accent);
        font-size: 0.76rem;
        font-weight: 500;
        line-height: 1.3;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 56%;
      }

      .setup-toggle .chevron {
        flex-shrink: 0;
        width: 22px;
        height: 22px;
        font-size: 22px;
        line-height: 22px;
        color: var(--app-muted);
      }

      .setup-panel.open .chevron {
        color: var(--app-accent);
      }

      .draw-block {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 14px;
        margin-bottom: 12px;
        border: 1px solid var(--app-border);
        border-radius: 14px;
        box-shadow: var(--app-shadow-sm);
      }

      .draw-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: stretch;
        gap: 12px;
        min-width: 0;
      }

      .draw-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .draw-label {
        display: inline-flex;
        align-items: center;
        padding: 4px 11px;
        border-radius: 999px;
        background: var(--app-accent-soft);
        color: var(--app-accent);
        font-size: 0.82rem;
        font-weight: 600;
        letter-spacing: 0.02em;
        line-height: 1.3;
        white-space: nowrap;
      }

      .remove-button,
      .redraw-button {
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 10px;
        border: 1px solid var(--app-border);
        background: var(--app-surface-alt);
        color: var(--app-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        --mdc-icon-button-state-layer-size: 44px;
        --mdc-icon-button-icon-size: 20px;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }

      .remove-button:not([disabled]):hover {
        color: var(--app-danger);
        border-color: var(--app-danger);
        background: var(--app-danger-surface);
      }

      .redraw-button {
        background: var(--app-surface);
        color: var(--app-accent);
      }

      .redraw-button:hover {
        border-color: var(--app-accent-border);
        background: var(--app-accent-soft);
      }

      .remove-button:focus-visible,
      .redraw-button:focus-visible {
        outline: 2px solid var(--app-accent);
        outline-offset: 2px;
      }

      .remove-button[disabled] {
        opacity: 0.36;
        cursor: not-allowed;
      }

      .field {
        gap: 6px;
        width: 100%;
      }

      .field-label {
        font-size: 0.78rem;
        font-weight: 500;
        letter-spacing: 0.01em;
        color: var(--app-muted);
      }

      .segmented-control {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 4px;
        padding: 4px;
        width: 100%;
        border: 1px solid var(--app-input-border);
        border-radius: 12px;
        background: var(--app-input-bg);
      }

      .segmented-control--two {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .segment-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        width: 100%;
        min-width: 0;
        min-height: 44px;
        padding: 8px 8px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--app-muted);
        font: inherit;
        font-size: 0.88rem;
        font-weight: 500;
        line-height: 1.2;
        cursor: pointer;
        text-align: center;
        transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.1s ease;
        -webkit-tap-highlight-color: transparent;
      }

      .segment-button:hover:not(.active) {
        color: var(--app-text);
        background: var(--app-hover-surface);
      }

      .segment-button:active {
        transform: scale(0.98);
      }

      .segment-button.active {
        background: var(--app-accent);
        color: var(--app-accent-contrast);
        font-weight: 600;
        box-shadow: var(--app-shadow-sm);
      }

      .segment-button:focus-visible {
        outline: 2px solid var(--app-accent);
        outline-offset: 2px;
        position: relative;
        z-index: 1;
      }

      .segment-icon {
        width: 17px;
        height: 17px;
        font-size: 17px;
        line-height: 17px;
        flex-shrink: 0;
      }

      input:not([type='checkbox']),
      select,
      textarea {
        font-size: 16px;
        line-height: 1.4;
        min-height: 46px;
        padding: 10px 14px;
        border: 1px solid var(--app-input-border);
        border-radius: 10px;
        background-color: var(--app-input-bg);
        color: var(--app-text);
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }

      input:not([type='checkbox'])::placeholder,
      textarea::placeholder {
        color: var(--app-muted);
        opacity: 0.78;
      }

      input:not([type='checkbox']):hover,
      select:hover,
      textarea:hover {
        border-color: var(--app-accent-border);
      }

      input:not([type='checkbox']):focus,
      select:focus,
      textarea:focus {
        outline: none;
        border-color: var(--app-accent);
        box-shadow: 0 0 0 3px var(--app-focus-ring);
      }

      select {
        appearance: none;
        -webkit-appearance: none;
        -moz-appearance: none;
        padding-right: 40px;
        background-image: var(--app-select-chevron);
        background-repeat: no-repeat;
        background-position: right 12px center;
        background-size: 20px 20px;
        cursor: pointer;
        text-overflow: ellipsis;
      }

      textarea {
        min-height: 84px;
      }

      .draw-list {
        margin: 0;
      }

      .add-button {
        width: 100%;
        min-height: 46px;
        border-radius: 12px;
        border-style: dashed;
        background: var(--app-accent-soft);
        font-weight: 600;
        --mdc-outlined-button-container-shape: 12px;
        --mdc-outlined-button-outline-color: var(--app-accent-border);
        --mdc-outlined-button-label-text-color: var(--app-accent);
        transition: background-color 0.15s ease, border-color 0.15s ease;
      }

      .add-button:hover {
        background: color-mix(in srgb, var(--app-accent-soft) 140%, transparent);
        --mdc-outlined-button-outline-color: var(--app-accent);
      }

      .save-row {
        gap: 10px;
      }

      .save-row button,
      .name-input {
        min-height: 46px;
      }

      .save-row button {
        padding: 0 18px;
        border-radius: 10px;
        font-weight: 500;
        --mdc-protected-button-container-shape: 10px;
      }

      .manage-actions button {
        min-height: 44px;
        border-radius: 10px;
        background: var(--app-surface);
        font-weight: 500;
        --mdc-outlined-button-container-shape: 10px;
        --mdc-outlined-button-outline-color: var(--app-border);
        --mdc-outlined-button-label-text-color: var(--app-text);
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }

      .manage-actions button:not([disabled]):hover {
        background: var(--app-hover-surface);
        --mdc-outlined-button-outline-color: var(--app-accent-border);
      }

      .manage-actions .danger-stroked:not([disabled]):hover {
        background: var(--app-danger-surface);
        --mdc-outlined-button-outline-color: var(--app-danger);
        --mdc-outlined-button-label-text-color: var(--app-danger);
      }

      .manage-actions button[disabled] {
        opacity: 0.48;
      }

      .error,
      .status {
        margin: 14px 0 0 0;
        padding: 10px 14px;
        border-radius: 10px;
        font-size: 0.9rem;
        font-weight: 500;
        line-height: 1.4;
      }

      .error {
        background: var(--app-danger-surface);
        border: 1px solid color-mix(in srgb, var(--app-danger) 35%, transparent);
      }

      .status {
        background: var(--app-success-surface);
        border: 1px solid color-mix(in srgb, var(--app-success) 35%, transparent);
      }

      .draw-again-button {
        min-height: 46px;
        background: var(--app-surface-alt);
        --mdc-outlined-button-container-shape: 12px;
      }

      .action-bar {
        gap: 10px;
        padding: 10px;
        background: color-mix(in srgb, var(--app-surface) 92%, transparent);
        box-shadow: var(--app-shadow-md);
      }

      .draw-button {
        flex: 1 1 0;
        min-height: 46px;
        font-weight: 600;
        letter-spacing: 0.01em;
        --mdc-protected-button-container-shape: 12px;
      }

      .setup-button,
      .sound-toggle {
        position: relative;
        min-height: 46px;
        background: var(--app-surface-alt);
        -webkit-tap-highlight-color: transparent;
      }

      .setup-button mat-icon,
      .sound-toggle mat-icon {
        width: 20px;
        height: 20px;
        font-size: 20px;
        line-height: 20px;
      }

      .setup-button:hover,
      .sound-toggle:hover {
        border-color: var(--app-accent-border);
        background: var(--app-hover-surface);
        color: var(--app-text);
      }

      .setup-button.active,
      .sound-toggle.on {
        border-color: var(--app-accent-border);
        background: var(--app-accent-soft);
        color: var(--app-accent);
        font-weight: 600;
      }

      /* ---- sharing ---- */
      .share-actions {
        margin-top: 12px;
      }

      .share-link {
        width: 100%;
        margin-top: 10px;
        font-size: 0.85rem;
        text-overflow: ellipsis;
      }

      .link-row {
        flex-wrap: nowrap;
        margin-top: 12px;
      }

      .link-row .link-input {
        flex: 1 1 0;
        min-width: 0;
      }

      .link-row button {
        flex: none;
      }

      .paste-link-button {
        min-width: 48px;
        padding: 0;
      }

      @media (prefers-reduced-motion: reduce) {
        .result-row {
          animation: none;
        }

        .setup-collapse,
        .setup-toggle .chevron,
        .setup-panel,
        .segment-button,
        .remove-button,
        .redraw-button,
        .add-button,
        .manage-actions button,
        .setup-button,
        .sound-toggle,
        input,
        select,
        textarea {
          transition: none;
        }

        .segment-button:active {
          transform: none;
        }
      }

      @media (max-width: 700px) {
        .draw-container {
          width: calc(100vw - 24px);
          margin: 12px auto 16px auto;
        }

        .draw-container.has-results {
          min-height: calc(100dvh - 80px - 50px - 60px);
        }

        .setup-panel .setup-toggle {
          gap: 8px;
          padding: 8px 10px;
        }

        .setup-summary {
          max-width: 50%;
          padding: 3px 9px;
          font-size: 0.74rem;
        }

        .setup-panel .setup {
          padding: 0 12px 12px 12px;
        }

        .draw-block {
          padding: 12px;
        }

        .segment-button {
          font-size: 0.85rem;
          padding: 8px 6px;
        }

        .action-bar {
          bottom: 58px;
          gap: 8px;
          padding: 8px;
        }

        .draw-button {
          flex: 1 1 0;
          min-height: 46px;
          font-size: 0.95rem;
        }

        .action-bar .setup-button,
        .action-bar .sound-toggle {
          flex: none;
          width: 46px;
          min-width: 46px;
          padding: 0;
        }

        .action-bar .pill-text {
          display: none;
        }

        .add-button {
          width: 100%;
        }
      }

      /* Phones: the app has no footer, so the action bar rests on the screen edge. */
      @media (max-width: 480px) {
        .action-bar {
          bottom: calc(8px + env(safe-area-inset-bottom));
        }

        .draw-container {
          margin-bottom: 0;
        }

        .draw-container.has-results {
          min-height: calc(100dvh - 88px);
        }
      }
    `,
  ],
})
export class RandomDrawComponent implements OnDestroy, DoCheck {
  draws: DrawSlot[] = [
    { kind: 'number', options: 30 },
    { kind: 'number', options: 23, listText: '', listName: '' },
  ];
  listText = '';
  collectionName = '';
  collections: SavedCollection[] = [];
  listToDelete = '';
  setups: SavedSetup[] = [];
  setupName = '';
  setupToLoad = '';
  editingName = '';
  results: DrawResult[] = [];
  soundEnabled = true;
  setupOpen = true;
  countdownRemaining = 0;
  countdownNote = '';
  countdownDrawNumber: number | null = null;
  countdownRunning = false;
  errorMessage = '';
  statusMessage = '';

  shareUrl = '';
  linkInput = '';
  keepAwake = false;
  private wakeLock: WakeLockSentinel | null = null;
  private readonly defaultDraws = JSON.stringify(this.draws);
  private lastPersistedDraws = '';
  private timerHandle?: ReturnType<typeof setInterval>;

  constructor(
    private readonly drawSound: DrawSoundService,
    private readonly pullRefresh: PullRefreshService
  ) {
    this.collections = this.readCollections();
    this.soundEnabled = this.readSoundPreference();
    this.setups = this.readSetups();
    const stored = this.readCurrentSetup();
    if (stored) {
      this.draws = stored;
    }
    this.applySharedFromUrl(stored);
    this.lastPersistedDraws = JSON.stringify(this.draws);
  }

  ngDoCheck(): void {
    const snapshot = JSON.stringify(this.draws);
    if (snapshot !== this.lastPersistedDraws) {
      this.lastPersistedDraws = snapshot;
      this.writeStorage(CURRENT_SETUP_KEY, snapshot);
    }
  }

  ngOnDestroy(): void {
    this.stopCountdown();
    this.releaseWakeLock();
  }

  get wakeLockSupported(): boolean {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  }

  async toggleKeepAwake(): Promise<void> {
    this.keepAwake = !this.keepAwake;
    if (this.keepAwake) {
      await this.acquireWakeLock();
    } else {
      this.releaseWakeLock();
    }
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    // The browser drops the lock when the tab is hidden; take it back on return.
    if (document.visibilityState === 'visible' && this.keepAwake && !this.wakeLock) {
      void this.acquireWakeLock();
    }
  }

  private async acquireWakeLock(): Promise<void> {
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (!this.keepAwake) {
        await sentinel.release();
        return;
      }
      this.wakeLock = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.wakeLock === sentinel) {
          this.wakeLock = null;
        }
      });
    } catch {
      this.keepAwake = false;
      this.wakeLock = null;
      this.statusMessage = '';
      this.errorMessage = 'Could not keep the screen on in this browser.';
    }
  }

  private releaseWakeLock(): void {
    const sentinel = this.wakeLock;
    this.wakeLock = null;
    sentinel?.release().catch(() => undefined);
  }

  get collectionNames(): string[] {
    return this.collections.map((collection) => collection.name);
  }

  get setupSummary(): string {
    const kinds = Array.from(new Set(this.draws.map((draw) => this.kindOf(draw))));
    const count = this.draws.length;
    return `${count} draw${count === 1 ? '' : 's'} · ${kinds.join(', ')}`;
  }

  toggleSetup(): void {
    this.setupOpen = !this.setupOpen;
  }

  kindOf(draw: DrawSlot): DrawKind {
    return draw.kind ?? 'number';
  }

  setKind(index: number, kind: string): void {
    const draw = this.draws[index];
    if (!draw) {
      return;
    }
    draw.kind = kind === 'list' ? 'list' : kind === 'time' ? 'time' : 'number';
    this.results = [];
    this.errorMessage = '';
  }

  setTimeMode(index: number, mode: string): void {
    const draw = this.draws[index];
    if (!draw) {
      return;
    }
    draw.timeMode = mode === 'list' ? 'list' : 'range';
    if (draw.timeMode === 'list' && !draw.timeList) {
      draw.timeList = '5s, 10s, 30s';
    }
    this.results = [];
    this.errorMessage = '';
  }

  setListName(index: number, name: string): void {
    const draw = this.draws[index];
    if (!draw) {
      return;
    }
    draw.listName = name;
    this.results = [];
    this.errorMessage = '';
  }

  addDraw(): void {
    const last = this.draws[this.draws.length - 1];
    this.draws.push({
      kind: last?.kind ?? 'number',
      options: last?.options ?? 10,
      listText: '',
      listName: '',
    });
    this.errorMessage = '';
  }

  removeDraw(index: number): void {
    if (this.draws.length <= 1) {
      return;
    }
    this.draws.splice(index, 1);
    this.results = [];
    this.errorMessage = '';
  }

  selectSetup(name: string): void {
    this.setupToLoad = name;
    if (!name) {
      return;
    }
    const saved = this.setups.find((entry) => entry.name === name);
    if (!saved) {
      return;
    }
    this.draws = this.cloneDraws(saved.draws);
    this.setupName = saved.name;
    this.results = [];
    this.resetCountdown();
    this.errorMessage = '';
    this.statusMessage = `Loaded setup "${saved.name}".`;
  }

  saveSetup(): void {
    this.errorMessage = '';
    this.statusMessage = '';

    const name = this.setupName.trim();
    if (!name) {
      this.errorMessage = 'Give the setup a name before saving it.';
      return;
    }

    const entry: SavedSetup = { name, draws: this.cloneDraws(this.draws) };
    const existing = this.setups.findIndex((saved) => saved.name === name);
    if (existing >= 0) {
      this.setups[existing] = entry;
    } else {
      this.setups.push(entry);
    }

    this.persistSetups();
    this.setupToLoad = name;
    this.statusMessage = `${existing >= 0 ? 'Updated' : 'Saved'} setup "${name}".`;
  }

  deleteSetup(): void {
    const name = this.setupToLoad;
    if (!name) {
      return;
    }
    if (typeof window.confirm === 'function' && !window.confirm(`Delete setup "${name}"?`)) {
      return;
    }
    this.setups = this.setups.filter((saved) => saved.name !== name);
    this.persistSetups();
    this.setupToLoad = '';
    this.statusMessage = `Deleted setup "${name}".`;
  }

  saveCollection(): void {
    this.errorMessage = '';
    this.statusMessage = '';

    const name = this.collectionName.trim();
    if (!name) {
      this.errorMessage = 'Give the list a name before saving it.';
      return;
    }

    const items = this.parseList(this.listText);
    if (items.length === 0) {
      this.errorMessage = 'Paste at least one item to save a list.';
      return;
    }

    const previous = this.editingName;
    if (previous && previous !== name) {
      const clash = this.collections.some((collection) => collection.name === name);
      if (clash && typeof window.confirm === 'function' && !window.confirm(`Replace existing list "${name}"?`)) {
        return;
      }
      this.collections = this.collections.filter(
        (collection) => collection.name !== previous && collection.name !== name
      );
      this.collections.push({ name, items });
      for (const draw of this.draws) {
        if (draw.listName === previous) {
          draw.listName = name;
        }
      }
    } else {
      const existing = this.collections.findIndex(
        (collection) => collection.name === name
      );
      if (existing >= 0) {
        this.collections[existing] = { name, items };
      } else {
        this.collections.push({ name, items });
      }
    }

    this.persistCollections();
    this.collectionName = '';
    this.listText = '';
    this.editingName = '';
    this.listToDelete = '';
    this.results = [];
    this.statusMessage = `${previous ? 'Updated' : 'Saved'} list "${name}".`;
  }

  editCollection(): void {
    const saved = this.collections.find(
      (collection) => collection.name === this.listToDelete
    );
    if (!saved) {
      return;
    }
    this.editingName = saved.name;
    this.collectionName = saved.name;
    this.listText = saved.items.join('\n');
    this.errorMessage = '';
    this.statusMessage = '';
  }

  cancelEdit(): void {
    this.editingName = '';
    this.collectionName = '';
    this.listText = '';
  }

  deleteCollection(): void {
    const name = this.listToDelete;
    if (!name) {
      return;
    }

    if (typeof window.confirm === 'function' && !window.confirm(`Delete list "${name}"?`)) {
      return;
    }

    this.collections = this.collections.filter(
      (collection) => collection.name !== name
    );
    for (const draw of this.draws) {
      if (draw.listName === name) {
        draw.listName = '';
      }
    }
    this.persistCollections();
    if (this.editingName === name) {
      this.cancelEdit();
    }
    this.listToDelete = '';
    this.results = [];
    this.statusMessage = `Deleted list "${name}".`;
  }

  reset(): void {
    this.results = [];
    this.errorMessage = '';
    this.statusMessage = '';
    this.resetCountdown();
  }

  onSoundChange(enabled: boolean): void {
    this.soundEnabled = enabled;
    try {
      window.localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
    } catch {
      // Preference is optional; drawing works without it.
    }
  }

  draw(): void {
    this.errorMessage = '';
    this.statusMessage = '';
    this.results = [];
    this.resetCountdown();

    for (const [index, draw] of this.draws.entries()) {
      const error = this.validateDraw(draw, index);
      if (error) {
        this.errorMessage = error;
        return;
      }
    }

    this.results = this.draws.map((draw, index) =>
      this.newResult(index + 1, draw)
    );
    this.setupOpen = false;
    this.playSoundIfEnabled();
  }

  redraw(drawNumber: number): void {
    const position = this.results.findIndex(
      (result) => result.drawNumber === drawNumber
    );
    if (position < 0) {
      return;
    }

    const draw = this.draws[position];
    const error = this.validateDraw(draw, position);
    if (error) {
      this.errorMessage = error;
      return;
    }

    this.errorMessage = '';
    this.statusMessage = '';
    if (this.countdownDrawNumber === drawNumber) {
      this.resetCountdown();
    }
    this.results[position] = this.newResult(drawNumber, draw);
    this.playSoundIfEnabled();
  }

  isCounting(result: DrawResult): boolean {
    return (
      this.countdownDrawNumber === result.drawNumber &&
      (this.countdownRunning || this.countdownRemaining > 0)
    );
  }

  startCountdown(seconds: number, note = '', drawNumber: number | null = null): void {
    this.stopCountdown();

    const safe = Math.floor(Number(seconds));
    if (!Number.isFinite(safe) || safe <= 0) {
      return;
    }

    this.errorMessage = '';
    this.statusMessage = '';
    this.countdownRemaining = safe;
    this.countdownNote = note;
    this.countdownDrawNumber = drawNumber;
    this.countdownRunning = true;
    this.pullRefresh.block(PULL_REFRESH_KEY);
    this.timerHandle = setInterval(() => this.tickCountdown(), 1000);
  }

  stopCountdown(): void {
    if (this.timerHandle !== undefined) {
      clearInterval(this.timerHandle);
      this.timerHandle = undefined;
    }
    this.countdownRunning = false;
    this.pullRefresh.unblock(PULL_REFRESH_KEY);
  }

  resetCountdown(): void {
    this.stopCountdown();
    this.countdownRemaining = 0;
    this.countdownNote = '';
    this.countdownDrawNumber = null;
  }

  formatTime(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}`;
  }

  trackDraw(_index: number, draw: DrawSlot): DrawSlot {
    return draw;
  }

  private tickCountdown(): void {
    this.countdownRemaining -= 1;
    if (this.countdownRemaining > 0) {
      return;
    }

    this.countdownRemaining = 0;
    this.stopCountdown();
    this.statusMessage = 'Time is up.';
    if (this.soundEnabled) {
      this.drawSound.playAlarm();
    }
  }

  private validateDraw(draw: DrawSlot | undefined, index: number): string {
    if (!draw) {
      return `Draw #${index + 1} is not configured.`;
    }

    if (this.kindOf(draw) === 'list') {
      return this.itemsFor(draw).length === 0
        ? `Draw #${index + 1} has no options to draw from.`
        : '';
    }

    if (this.kindOf(draw) === 'time' && draw.timeMode === 'list') {
      const { values, invalid } = this.parseDurations(draw.timeList ?? '');
      if (invalid.length > 0) {
        return `Draw #${index + 1} has an unreadable time: "${invalid[0]}". Use e.g. 5s, 1m, 1:30.`;
      }
      return values.length === 0 ? `Draw #${index + 1} needs at least one time.` : '';
    }

    const options = Math.floor(Number(draw.options));
    return Number.isFinite(options) && options >= 1
      ? ''
      : `Draw #${index + 1} needs at least 1 option.`;
  }

  private newResult(drawNumber: number, draw: DrawSlot): DrawResult {
    const kind = this.kindOf(draw);

    if (kind === 'list') {
      const items = this.itemsFor(draw);
      return {
        drawNumber,
        value: items[this.randomIndex(items.length)] ?? '',
        seconds: null,
      };
    }

    if (kind === 'time' && draw.timeMode === 'list') {
      const { values } = this.parseDurations(draw.timeList ?? '');
      const picked = values[this.randomIndex(values.length)] ?? { seconds: 0, note: '' };
      return {
        drawNumber,
        value: this.formatTime(picked.seconds),
        seconds: picked.seconds,
        note: picked.note || undefined,
      };
    }

    const options = Math.floor(Number(draw.options));
    if (kind === 'time') {
      const seconds = this.randomSeconds(options);
      return { drawNumber, value: this.formatTime(seconds), seconds };
    }

    return {
      drawNumber,
      value: String(this.randomIndex(options) + 1),
      seconds: null,
    };
  }

  private itemsFor(draw: DrawSlot): string[] {
    if (draw.listName) {
      const saved = this.collections.find(
        (collection) => collection.name === draw.listName
      );
      return saved ? saved.items : [];
    }
    return this.parseList(draw.listText ?? '');
  }

  private parseDurations(text: string): {
    values: { seconds: number; note: string }[];
    invalid: string[];
  } {
    const values: { seconds: number; note: string }[] = [];
    const invalid: string[] = [];
    const head =
      /^(\d+:[0-5]?\d|\d+(?:[.,]\d+)?(?:\s*(?:seconds?|secs?|sekund[ayę]?|sek|minutes?|mins?|minut[ayę]?|s|m))?)(?![\p{L}\d])\s*(.*)$/isu;

    for (const raw of this.splitOutsideQuotes(text)) {
      const token = raw.trim();
      if (!token) {
        continue;
      }
      const match = head.exec(token);
      let seconds: number | null = null;
      let note = '';
      if (match) {
        const time = match[1].toLowerCase().replace(/\s+/g, '');
        note = this.stripOuterQuotes(match[2].trim());
        const clock = /^(\d+):([0-5]?\d)$/.exec(time);
        const unit = /^(\d+(?:[.,]\d+)?)([a-ząęó]*)$/.exec(time);
        if (clock) {
          seconds = Number(clock[1]) * 60 + Number(clock[2]);
        } else if (unit) {
          const amount = Number(unit[1].replace(',', '.'));
          seconds = Math.round(unit[2].startsWith('m') ? amount * 60 : amount);
        }
      }
      if (seconds !== null && seconds >= 1) {
        values.push({ seconds, note });
      } else {
        invalid.push(token);
      }
    }
    return { values, invalid };
  }

  private static readonly QUOTE_PAIRS: Record<string, string[]> = {
    '"': ['"', '”', '“'],
    '“': ['”', '"'],
    '„': ['”', '“', '"'],
    '«': ['»'],
  };

  /** Removes one pair of quotes wrapping the whole note, keeping inner quotes. */
  private stripOuterQuotes(text: string): string {
    if (text.length >= 2) {
      const first = text[0];
      const last = text[text.length - 1];
      const closers = RandomDrawComponent.QUOTE_PAIRS[first] ?? (first === "'" ? ["'"] : undefined);
      if (closers?.includes(last)) {
        return text.slice(1, -1).trim();
      }
    }
    return text;
  }

  private splitOutsideQuotes(text: string): string[] {
    const parts: string[] = [];
    let current = '';
    let closers: string[] | null = null;
    for (const char of text) {
      if (closers) {
        current += char;
        if (closers.includes(char)) {
          closers = null;
        }
      } else if (RandomDrawComponent.QUOTE_PAIRS[char]) {
        closers = RandomDrawComponent.QUOTE_PAIRS[char];
        current += char;
      } else if (char === ',' || char === ';' || char === '\n') {
        parts.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    parts.push(current);
    return parts;
  }

  private randomSeconds(maxMinutes: number): number {
    const upper = Math.max(5, maxMinutes * 60);
    return 5 + this.randomIndex(upper - 5 + 1);
  }

  private playSoundIfEnabled(): void {
    if (!this.soundEnabled || this.results.length === 0) {
      return;
    }
    this.drawSound.play();
  }

  private randomIndex(length: number): number {
    if (length <= 1) {
      return 0;
    }

    const cryptoObject = window.crypto;
    if (!cryptoObject || typeof cryptoObject.getRandomValues !== 'function') {
      return Math.floor(Math.random() * length);
    }

    const limit = Math.floor(0x100000000 / length) * length;
    const buffer = new Uint32Array(1);
    let value = 0;
    do {
      cryptoObject.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);

    return value % length;
  }

  private parseList(text: string): string[] {
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  private cloneDraws(draws: DrawSlot[]): DrawSlot[] {
    return JSON.parse(JSON.stringify(draws)) as DrawSlot[];
  }

  private sanitizeDraws(raw: unknown): DrawSlot[] | null {
    if (!Array.isArray(raw)) {
      return null;
    }
    const draws: DrawSlot[] = [];
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const item = entry as Record<string, unknown>;
      const kind: DrawKind =
        item['kind'] === 'list' ? 'list' : item['kind'] === 'time' ? 'time' : 'number';
      const options = Math.floor(Number(item['options']));
      draws.push({
        kind,
        options: Number.isFinite(options) && options >= 1 ? options : 10,
        listText: typeof item['listText'] === 'string' ? item['listText'] : '',
        listName: typeof item['listName'] === 'string' ? item['listName'] : '',
        timeMode: item['timeMode'] === 'list' ? 'list' : 'range',
        timeList: typeof item['timeList'] === 'string' ? item['timeList'] : undefined,
      });
    }
    return draws.length > 0 ? draws : null;
  }

  /** Builds a link that carries the whole setup as base64url JSON. */
  shareLink(): string {
    const payload: SharedSetup = {
      v: 1,
      d: this.draws.map((draw): SharedDraw => {
        const kind = this.kindOf(draw);
        const options = Math.max(1, Math.floor(Number(draw.options)) || 1);
        if (kind === 'list') {
          return { k: 'l', t: this.itemsFor(draw).join('\n') };
        }
        if (kind === 'time') {
          return draw.timeMode === 'list'
            ? { k: 't', m: 'l', tl: draw.timeList ?? '' }
            : { k: 't', o: options };
        }
        return { k: 'n', o: options };
      }),
    };
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set(SHARE_PARAM, this.toBase64Url(JSON.stringify(payload)));
    return url.toString();
  }

  async shareSetup(): Promise<void> {
    this.errorMessage = '';
    this.statusMessage = '';

    const link = this.shareLink();
    if (link.length > MAX_SHARE_LINK_LENGTH) {
      this.shareUrl = '';
      this.errorMessage = 'This setup is too large to share as a link. Shorten the lists and try again.';
      return;
    }

    this.shareUrl = link;
    try {
      await navigator.clipboard.writeText(link);
      this.statusMessage = 'Link copied. Send it to anyone to share this setup.';
    } catch {
      this.statusMessage = 'Copy the link below to share this setup.';
    }
  }

  /** Opening a shared link replaces the current setup; the previous one is kept as a named setup. */
  private applySharedFromUrl(previous: DrawSlot[] | null): void {
    const code = new URLSearchParams(window.location.search).get(SHARE_PARAM);
    if (!code) {
      return;
    }
    const shared = this.decodeShared(code);
    if (!shared) {
      return;
    }
    this.clearShareParam();
    this.applySharedSetup(shared, previous);
  }

  /** Loads a setup from a pasted link (or just its code) without opening it. */
  loadFromLink(): void {
    this.errorMessage = '';
    this.statusMessage = '';

    const text = this.linkInput.trim();
    if (!text) {
      this.errorMessage = 'Paste a shared link first.';
      return;
    }

    const shared = this.decodeShared(this.extractCode(text));
    if (!shared) {
      this.errorMessage = 'That does not look like a link to a shared setup.';
      return;
    }

    this.linkInput = '';
    this.shareUrl = '';
    const untouched = JSON.stringify(this.draws) === this.defaultDraws;
    this.applySharedSetup(shared, untouched ? null : this.cloneDraws(this.draws));
  }

  async pasteLink(): Promise<void> {
    try {
      this.linkInput = (await navigator.clipboard.readText()).trim();
    } catch {
      this.errorMessage = 'Could not read the clipboard. Paste the link into the field instead.';
      return;
    }
    if (this.linkInput) {
      this.loadFromLink();
    }
  }

  private extractCode(text: string): string {
    const match = /[?&#]setup=([A-Za-z0-9_-]+)/.exec(text);
    if (match) {
      return match[1];
    }
    // Also accept the bare code on its own.
    return /^[A-Za-z0-9_-]+$/.test(text) ? text : '';
  }

  private applySharedSetup(shared: DrawSlot[], previous: DrawSlot[] | null): void {
    const changed = !!previous && JSON.stringify(previous) !== JSON.stringify(shared);
    if (changed) {
      const backup: SavedSetup = { name: BACKUP_SETUP_NAME, draws: this.cloneDraws(previous) };
      const existing = this.setups.findIndex((saved) => saved.name === BACKUP_SETUP_NAME);
      if (existing >= 0) {
        this.setups[existing] = backup;
      } else {
        this.setups.push(backup);
      }
      this.persistSetups();
    }

    this.draws = shared;
    this.writeStorage(CURRENT_SETUP_KEY, JSON.stringify(shared));
    this.lastPersistedDraws = JSON.stringify(shared);
    this.results = [];
    this.resetCountdown();
    this.setupOpen = true;
    this.statusMessage = changed
      ? `Loaded the shared setup. Your previous one is saved as "${BACKUP_SETUP_NAME}".`
      : 'Loaded the shared setup. Save it with a name to keep it.';
  }

  private decodeShared(code: string): DrawSlot[] | null {
    try {
      if (!code) {
        return null;
      }
      const payload = JSON.parse(this.fromBase64Url(code)) as Partial<SharedSetup>;
      if (payload.v !== 1 || !Array.isArray(payload.d)) {
        return null;
      }
      const draws = payload.d.slice(0, MAX_SHARED_DRAWS).map((entry) => {
        if (entry?.k === 'l') {
          return { kind: 'list', options: 10, listText: String(entry.t ?? ''), listName: '' };
        }
        if (entry?.k === 't') {
          return {
            kind: 'time',
            options: Number(entry.o) || 1,
            timeMode: entry.m === 'l' ? 'list' : 'range',
            timeList: entry.m === 'l' ? String(entry.tl ?? '') : undefined,
          };
        }
        return { kind: 'number', options: Number(entry?.o) || 10 };
      });
      return this.sanitizeDraws(draws);
    } catch {
      return null;
    }
  }

  private clearShareParam(): void {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has(SHARE_PARAM)) {
        url.searchParams.delete(SHARE_PARAM);
        window.history.replaceState(window.history.state, '', url.toString());
      }
    } catch {
      // Leaving the parameter in the address bar is harmless.
    }
  }

  private toBase64Url(text: string): string {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  private fromBase64Url(code: string): string {
    const base64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  private readCurrentSetup(): DrawSlot[] | null {
    try {
      const raw = window.localStorage.getItem(CURRENT_SETUP_KEY);
      return raw ? this.sanitizeDraws(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  private readSetups(): SavedSetup[] {
    try {
      const raw = window.localStorage.getItem(SETUPS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) {
        return [];
      }
      const setups: SavedSetup[] = [];
      for (const entry of parsed) {
        const draws = this.sanitizeDraws(entry?.draws);
        if (entry && typeof entry.name === 'string' && draws) {
          setups.push({ name: entry.name, draws });
        }
      }
      return setups;
    } catch {
      return [];
    }
  }

  private persistSetups(): void {
    this.writeStorage(SETUPS_KEY, JSON.stringify(this.setups));
  }

  private writeStorage(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      this.errorMessage = 'Could not store the setup in this browser.';
    }
  }

  private readCollections(): SavedCollection[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .filter(
          (entry) =>
            entry &&
            typeof entry.name === 'string' &&
            Array.isArray(entry.items)
        )
        .map((entry) => ({
          name: entry.name as string,
          items: (entry.items as unknown[]).filter(
            (item): item is string => typeof item === 'string'
          ),
        }));
    } catch {
      return [];
    }
  }

  private persistCollections(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.collections));
    } catch {
      this.errorMessage = 'Could not store the list in this browser.';
    }
  }

  private readSoundPreference(): boolean {
    try {
      return window.localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  }
}
