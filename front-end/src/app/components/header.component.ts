import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="sticky top-0 z-10 border-b border-slate-800 bg-slate-900/95 text-white backdrop-blur">
      <div class="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <a routerLink="/" class="flex shrink-0 items-center gap-2">
          <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 font-bold">O</span>
          <span class="text-lg font-bold tracking-tight">Order Store</span>
          <span class="hidden rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-orange-300 lg:inline">
            RabbitMQ · MongoDB · .NET
          </span>
        </a>
        <nav class="-mx-1 flex gap-1 overflow-x-auto px-1 text-sm font-medium">
          @for (link of links; track link.path) {
            <a
              [routerLink]="link.path"
              routerLinkActive="bg-slate-800 text-white"
              [routerLinkActiveOptions]="{ exact: link.path === '/' }"
              class="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              {{ link.label }}
            </a>
          }
        </nav>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  readonly links = [
    { path: '/', label: 'Dashboard' },
    { path: '/products', label: 'Products' },
    { path: '/shop', label: 'Shop' },
    { path: '/orders', label: 'Orders' },
  ];
}
