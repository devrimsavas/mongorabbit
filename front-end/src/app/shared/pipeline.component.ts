import { Component, input } from '@angular/core';

/**
 * Visual of the order's journey: the API saves it to MongoDB, publishes an event
 * to the RabbitMQ queue, and a background consumer processes it. When an order is
 * in flight (`active`), the connectors animate so the asynchronous hop through
 * RabbitMQ is visible.
 */
@Component({
  selector: 'app-pipeline',
  standalone: true,
  template: `
    <div class="flex items-stretch justify-between gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      @for (node of nodes; track node.key; let last = $last) {
        <div class="flex min-w-[64px] flex-1 flex-col items-center text-center">
          <div
            class="flex h-14 w-14 items-center justify-center rounded-2xl ring-1 transition-all duration-300"
            [class]="node.key === 'rabbit' ? 'bg-orange-50 ring-orange-300 text-orange-600' : 'bg-slate-50 ring-slate-200 text-slate-600'"
            [class.scale-110]="active() && node.key === 'rabbit'"
            [class.shadow-lg]="active() && node.key === 'rabbit'"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" class="h-7 w-7">
              @switch (node.key) {
                @case ('api') {
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 7.5h16.5M3.75 12h16.5M3.75 16.5h16.5" />
                }
                @case ('mongo') {
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 3c4 0 7 1.3 7 3s-3 3-7 3-7-1.3-7-3 3-3 7-3Z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6" />
                }
                @case ('rabbit') {
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3.5 8.5 12 4l8.5 4.5M3.5 8.5 12 13l8.5-4.5M3.5 8.5v7L12 20l8.5-4.5v-7" />
                }
                @case ('consumer') {
                  <path stroke-linecap="round" stroke-linejoin="round" d="M10.3 3.5a1.5 1.5 0 0 1 3.4 0l.2 1.3 1.4.6 1.2-.7a1.5 1.5 0 0 1 2.1 2.1l-.7 1.2.6 1.4 1.3.2a1.5 1.5 0 0 1 0 3.4l-1.3.2-.6 1.4.7 1.2a1.5 1.5 0 0 1-2.1 2.1l-1.2-.7-1.4.6-.2 1.3a1.5 1.5 0 0 1-3.4 0l-.2-1.3-1.4-.6-1.2.7a1.5 1.5 0 0 1-2.1-2.1l.7-1.2-.6-1.4-1.3-.2a1.5 1.5 0 0 1 0-3.4l1.3-.2.6-1.4-.7-1.2a1.5 1.5 0 0 1 2.1-2.1l1.2.7 1.4-.6.2-1.3Z" />
                  <circle cx="12" cy="12" r="2.3" />
                }
              }
            </svg>
          </div>
          <p class="mt-2 text-xs font-semibold text-slate-800">{{ node.title }}</p>
          <p class="text-[10px] leading-tight text-slate-400">{{ node.sub }}</p>
        </div>

        @if (!last) {
          <div class="flex flex-1 items-center justify-center pb-6">
            <div class="track relative h-0.5 w-full rounded bg-slate-200">
              <span class="dot" [class.flowing]="active()"></span>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .track { overflow: hidden; }
      .dot {
        position: absolute;
        top: 50%;
        left: 0;
        height: 7px;
        width: 7px;
        margin-top: -3.5px;
        border-radius: 9999px;
        background: #ea580c;
        opacity: 0;
      }
      .dot.flowing {
        opacity: 1;
        animation: flow 1.1s linear infinite;
      }
      @keyframes flow {
        0% { left: 0; opacity: 0; }
        15% { opacity: 1; }
        85% { opacity: 1; }
        100% { left: 100%; opacity: 0; }
      }
      @media (prefers-reduced-motion: reduce) {
        .dot.flowing { animation: none; opacity: 1; left: 50%; }
      }
    `,
  ],
})
export class PipelineComponent {
  /** Animate the connectors while an order is being processed. */
  active = input<boolean>(false);

  readonly nodes = [
    { key: 'api', title: 'API', sub: 'POST /Order' },
    { key: 'mongo', title: 'MongoDB', sub: 'saved Pending' },
    { key: 'rabbit', title: 'RabbitMQ', sub: 'order queue' },
    { key: 'consumer', title: 'Consumer', sub: 'reserves stock' },
  ];
}
