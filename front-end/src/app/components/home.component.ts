import { isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Order, OrderStatus, Product } from '../core/models';
import { PipelineComponent } from '../shared/pipeline.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, PipelineComponent],
  template: `
    <section class="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
      <!-- Hero -->
      <div class="text-center">
        <span class="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 ring-1 ring-inset ring-orange-600/20">
          Event-driven order processing
        </span>
        <h1 class="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">Order Store</h1>
        <p class="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">
          Orders are saved to MongoDB, published to a <b>RabbitMQ</b> queue, and processed asynchronously
          by a background consumer that reserves stock — or cancels the order if there isn't enough.
        </p>
        <div class="mt-6 flex justify-center gap-3">
          <a routerLink="/shop" class="rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-500">
            Place an order
          </a>
          <a routerLink="/orders" class="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
            Watch the queue
          </a>
        </div>
      </div>

      <!-- Pipeline -->
      <div class="mx-auto mt-12 max-w-4xl">
        <app-pipeline [active]="hasActive()" />
      </div>

      <!-- Live stats -->
      <div class="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        @for (tile of tiles(); track tile.label) {
          <div class="rounded-2xl border border-slate-200 bg-white p-5">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-400">{{ tile.label }}</p>
            <p class="mt-1 text-3xl font-bold" [class]="tile.color">{{ tile.value }}</p>
          </div>
        }
      </div>

      <!-- How it works -->
      <div class="mt-14">
        <h2 class="text-center text-sm font-semibold uppercase tracking-wide text-slate-400">How it works</h2>
        <div class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          @for (step of steps; track step.n) {
            <div class="rounded-2xl border border-slate-200 bg-white p-6">
              <span class="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{{ step.n }}</span>
              <h3 class="mt-3 font-semibold text-slate-900">{{ step.title }}</h3>
              <p class="mt-1 text-sm text-slate-500">{{ step.body }}</p>
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private products = signal<Product[]>([]);
  private orders = signal<Order[]>([]);

  hasActive = computed(() =>
    this.orders().some((o) => o.orderStatus === 'Pending' || o.orderStatus === 'Processing'),
  );

  tiles = computed(() => {
    const by = (s: OrderStatus) => this.orders().filter((o) => o.orderStatus === s).length;
    return [
      { label: 'Products', value: this.products().length, color: 'text-slate-900' },
      { label: 'Orders', value: this.orders().length, color: 'text-slate-900' },
      { label: 'Pending', value: by('Pending') + by('Processing'), color: 'text-amber-600' },
      { label: 'Completed', value: by('Completed'), color: 'text-indigo-600' },
    ];
  });

  readonly steps = [
    { n: 1, title: 'Order placed', body: 'The API stores the order as Pending in MongoDB and returns immediately.' },
    { n: 2, title: 'Published to RabbitMQ', body: 'An OrderCreateEvent goes onto the queue with publisher confirms, so it cannot be lost silently.' },
    { n: 3, title: 'Consumer decides', body: 'Stock is reserved atomically — the order becomes Completed, or Cancelled if stock is short.' },
  ];

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.api.getProducts().subscribe({ next: (p) => this.products.set(p), error: () => {} });
    this.api.getOrders().subscribe({ next: (o) => this.orders.set(o), error: () => {} });
  }
}
