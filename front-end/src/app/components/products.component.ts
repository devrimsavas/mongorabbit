import { isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { Product } from '../core/models';

@Component({
  selector: 'app-products',
  standalone: true,
  template: `
    <section class="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-8">
      <div class="mb-8 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-3xl font-bold tracking-tight text-slate-900">Products</h1>
          <p class="mt-1 text-sm text-slate-500">Catalog and current inventory. Stock is reserved when an order completes.</p>
        </div>
        <div class="flex items-center gap-3">
          <span class="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-700/10">
            {{ products().length }} items
          </span>
          <button
            type="button"
            (click)="load()"
            class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        @for (product of products(); track product.id) {
          <div class="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
            <div>
              <div class="mb-2 flex items-center justify-between text-xs">
                <span class="font-medium uppercase tracking-wide text-indigo-600">{{ product.brand }}</span>
                <span
                  class="rounded-md px-2 py-0.5 font-medium ring-1 ring-inset"
                  [class]="product.quantityInStock > 0 ? 'bg-slate-50 text-slate-700 ring-slate-300' : 'bg-slate-200 text-slate-500 ring-slate-400'"
                >
                  {{ product.quantityInStock > 0 ? product.quantityInStock + ' in stock' : 'Out of stock' }}
                </span>
              </div>
              <h3 class="text-lg font-semibold text-slate-900 transition-colors group-hover:text-indigo-600">{{ product.name }}</h3>
              <p class="mt-3 text-2xl font-bold tracking-tight text-slate-900">\${{ product.price }}</p>
            </div>
            <div class="mt-6 border-t border-slate-100 pt-4">
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div class="h-full rounded-full bg-indigo-500" [style.width.%]="stockBar(product)"></div>
              </div>
              <p class="mt-1.5 text-[11px] text-slate-400">Inventory level</p>
            </div>
          </div>
        } @empty {
          <div class="col-span-full py-16 text-center">
            @if (error()) {
              <p class="text-base font-semibold text-slate-900">Could not load products</p>
              <p class="mt-1 text-sm text-slate-500">Is the backend running on <code>localhost:5035</code>?</p>
            } @else {
              <p class="text-base font-semibold text-slate-900">No products found</p>
              <p class="mt-1 text-sm text-slate-500">The inventory is currently empty.</p>
            }
          </div>
        }
      </div>
    </section>
  `,
})
export class ProductsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  products = signal<Product[]>([]);
  error = signal<string | null>(null);

  ngOnInit(): void {
    if (this.isBrowser) this.load();
  }

  load(): void {
    this.api.getProducts().subscribe({
      next: (data) => {
        this.products.set(data);
        this.error.set(null);
      },
      error: (err) => this.error.set(err.message ?? 'unknown error'),
    });
  }

  /** Width of the little inventory bar, capped so a huge stock doesn't overflow. */
  stockBar(product: Product): number {
    return Math.min(100, (product.quantityInStock / 20) * 100);
  }
}
