import { Component, computed, input } from '@angular/core';
import { OrderStatus } from '../core/models';

/**
 * Order status pill. Meaning is carried by an icon and the text label as well as
 * colour, and the four colours are chosen to stay distinguishable without relying
 * on a red/green contrast.
 */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset"
      [class]="classes()"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" class="h-3.5 w-3.5" [class.animate-spin]="status() === 'Processing'">
        @switch (status()) {
          @case ('Completed') {
            <path fill-rule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 0 1 1.4-1.4l3.3 3.29 6.8-6.79a1 1 0 0 1 1.4 0Z" clip-rule="evenodd" />
          }
          @case ('Cancelled') {
            <path fill-rule="evenodd" d="M10 8.6 6.4 5 5 6.4 8.6 10 5 13.6 6.4 15 10 11.4 13.6 15 15 13.6 11.4 10 15 6.4 13.6 5 10 8.6Z" clip-rule="evenodd" />
          }
          @case ('Processing') {
            <path d="M10 3a7 7 0 1 0 7 7h-2a5 5 0 1 1-5-5V3Z" />
          }
          @default {
            <path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .2.08.39.22.53l3 3a.75.75 0 1 0 1.06-1.06l-2.78-2.78V5Z" clip-rule="evenodd" />
          }
        }
      </svg>
      {{ status() }}
    </span>
  `,
})
export class StatusBadgeComponent {
  status = input.required<OrderStatus>();

  classes = computed(() => STYLES[this.status()] ?? STYLES.Pending);
}

const STYLES: Record<OrderStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800 ring-amber-600/30',
  Processing: 'bg-sky-100 text-sky-800 ring-sky-600/30',
  Completed: 'bg-indigo-100 text-indigo-800 ring-indigo-600/30',
  Cancelled: 'bg-slate-200 text-slate-700 ring-slate-500/30',
};
