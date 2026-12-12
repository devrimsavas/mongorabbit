import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Order, OrderStatus, Product } from '../core/models';
import { StatusBadgeComponent } from '../shared/status-badge.component';
import { PipelineComponent } from '../shared/pipeline.component';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [DatePipe, RouterLink, StatusBadgeComponent, PipelineComponent],
  template: `
    <section class="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-8">
      <div class="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-3xl font-bold tracking-tight text-slate-900">Orders</h1>
          <p class="mt-1 text-sm text-slate-500">
            Live view — orders start as <b>Pending</b> and flip to <b>Completed</b> or <b>Cancelled</b>
            once the consumer processes them.
          </p>
        </div>
        <div class="flex items-center gap-3">
          <span class="flex items-center gap-1.5 text-xs text-slate-400">
            <span class="h-2 w-2 rounded-full" [class]="live() ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'"></span>
            {{ live() ? 'Auto-refreshing' : 'Paused' }}
          </span>
          <button
            type="button"
            (click)="refresh()"
            class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      <div class="mb-8">
        <app-pipeline [active]="hasActive()" />
      </div>

      <!-- Stat tiles -->
      <div class="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        @for (tile of tiles(); track tile.label) {
          <div class="rounded-2xl border border-slate-200 bg-white p-4">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-400">{{ tile.label }}</p>
            <p class="mt-1 text-2xl font-bold" [class]="tile.color">{{ tile.value }}</p>
          </div>
        }
      </div>

      @if (error()) {
        <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Could not reach the API ({{ error() }}). Is the backend running on <code>localhost:5035</code>?
        </div>
      }

      <!-- Orders table -->
      <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table class="min-w-[560px] divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold">Product</th>
              <th class="px-4 py-3 font-semibold">Amount</th>
              <th class="px-4 py-3 font-semibold">Correlation</th>
              <th class="px-4 py-3 font-semibold">Created</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            @for (order of orders(); track order.id) {
              <tr class="transition-colors hover:bg-slate-50">
                <td class="px-4 py-3"><app-status-badge [status]="order.orderStatus" /></td>
                <td class="px-4 py-3 font-medium text-slate-900">{{ productName(order.productId) }}</td>
                <td class="px-4 py-3 text-slate-700">{{ order.amount }}</td>
                <td class="px-4 py-3 font-mono text-xs text-slate-400">{{ order.correlationId.slice(0, 8) }}</td>
                <td class="px-4 py-3 text-slate-500">{{ order.createdAt | date: 'short' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="px-4 py-16 text-center">
                  <p class="font-semibold text-slate-900">No orders yet</p>
                  <p class="mt-1 text-sm text-slate-500">
                    Head to the <a routerLink="/shop" class="font-semibold text-indigo-600 hover:underline">Shop</a>
                    and place one to watch it move through the queue.
                  </p>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class OrdersComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  orders = signal<Order[]>([]);
  private productNames = signal<Map<string, string>>(new Map());
  error = signal<string | null>(null);
  live = signal(false);

  private timer: ReturnType<typeof setInterval> | null = null;

  hasActive = computed(() =>
    this.orders().some((o) => o.orderStatus === 'Pending' || o.orderStatus === 'Processing'),
  );

  tiles = computed(() => {
    const by = (s: OrderStatus) => this.orders().filter((o) => o.orderStatus === s).length;
    return [
      { label: 'Total', value: this.orders().length, color: 'text-slate-900' },
      { label: 'Pending', value: by('Pending') + by('Processing'), color: 'text-amber-600' },
      { label: 'Completed', value: by('Completed'), color: 'text-indigo-600' },
      { label: 'Cancelled', value: by('Cancelled'), color: 'text-slate-500' },
    ];
  });

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.loadProducts();
    this.refresh();
    this.live.set(true);
    this.timer = setInterval(() => this.refresh(), 1500);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  refresh(): void {
    this.api.getOrders().subscribe({
      next: (data) => {
        // newest first
        this.orders.set([...data].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)));
        this.error.set(null);
      },
      error: (err) => this.error.set(err.message ?? 'unknown error'),
    });
  }

  private loadProducts(): void {
    this.api.getProducts().subscribe({
      next: (products: Product[]) => {
        this.productNames.set(new Map(products.map((p) => [p.id, p.name])));
      },
      error: () => {},
    });
  }

  productName(productId: string): string {
    return this.productNames().get(productId) ?? productId.slice(0, 8);
  }
}
