import { isPlatformBrowser } from '@angular/common';
import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { CartItem, Product } from '../core/models';

@Component({
  selector: 'app-shop',
  standalone: true,
  template: `
    <section class="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-8">
      <div class="mb-8 border-b border-slate-200 pb-5">
        <h1 class="text-3xl font-bold tracking-tight text-slate-900">Shop</h1>
        <p class="mt-1 text-sm text-slate-500">
          Add items to the cart and place the order. Each line is published to RabbitMQ and processed
          asynchronously — you'll see it appear on the Orders page as <b>Pending</b>, then flip to
          <b>Completed</b> once the consumer reserves stock.
        </p>
      </div>

      <!-- Two columns on desktop: products on the left, cart pinned on the right -->
      <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_360px]">
        <!-- Products -->
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold text-slate-900">Available products</h2>
            <span class="text-xs text-slate-500">{{ products().length }} items</span>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            @for (product of products(); track product.id) {
              <div class="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                <div>
                  <div class="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span class="font-medium uppercase tracking-wider text-indigo-600">{{ product.brand }}</span>
                    <span
                      class="rounded px-2 py-0.5 font-medium ring-1 ring-inset"
                      [class]="product.quantityInStock > 0 ? 'bg-slate-50 text-slate-700 ring-slate-300' : 'bg-slate-200 text-slate-500 ring-slate-400'"
                    >
                      {{ product.quantityInStock > 0 ? product.quantityInStock + ' in stock' : 'Out of stock' }}
                    </span>
                  </div>
                  <h3 class="text-base font-semibold text-slate-900">{{ product.name }}</h3>
                  <p class="mt-2 text-xl font-bold text-slate-900">\${{ product.price }}</p>
                </div>

                <div class="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    #qty
                    type="number"
                    min="1"
                    [max]="product.quantityInStock"
                    value="1"
                    [disabled]="product.quantityInStock <= 0"
                    class="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    (click)="addToCart(product, qty)"
                    [disabled]="product.quantityInStock <= 0"
                    class="flex-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    Add to cart
                  </button>
                </div>
              </div>
            } @empty {
              <div class="col-span-full rounded-xl border border-dashed border-slate-300 py-12 text-center text-slate-500">
                @if (error()) {
                  Could not load products — is the backend running on <code>localhost:5035</code>?
                } @else {
                  Loading products…
                }
              </div>
            }
          </div>
        </div>

        <!-- Cart (sticky on desktop so it's always in view) -->
        <aside class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-20">
          <div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 class="text-lg font-semibold text-slate-900">Cart</h2>
            <span class="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
              {{ totalItemCount() }} items
            </span>
          </div>

          <div class="mb-6 max-h-80 space-y-3 divide-y divide-slate-100 overflow-y-auto pr-1">
            @for (item of cart(); track item.productId) {
              <div class="flex items-center justify-between pt-3 text-sm">
                <div class="flex-1 pr-2">
                  <p class="font-medium leading-tight text-slate-900">{{ item.name }}</p>
                  <p class="mt-0.5 text-xs text-slate-500">Qty: {{ item.quantity }} × \${{ item.price }}</p>
                </div>
                <div class="flex items-center gap-3">
                  <span class="font-semibold text-slate-900">\${{ item.price * item.quantity }}</span>
                  <button type="button" (click)="removeFromCart(item.productId)" class="text-slate-400 transition-colors hover:text-rose-600">✕</button>
                </div>
              </div>
            } @empty {
              <div class="py-8 text-center text-sm text-slate-400">Your cart is empty.</div>
            }
          </div>

          <div class="space-y-4 border-t border-slate-200 pt-4">
            <div class="flex items-center justify-between text-base font-bold text-slate-900">
              <span>Total</span>
              <span>\${{ totalAmount() }}</span>
            </div>
            <button
              type="button"
              (click)="checkout()"
              [disabled]="cart().length === 0 || placing()"
              class="w-full rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              {{ placing() ? 'Publishing to queue…' : 'Place order' }}
            </button>
            @if (placeError()) {
              <p class="text-xs text-amber-700">Could not place the order. Is the backend running?</p>
            }
          </div>
        </aside>
      </div>

      <!-- Toast: confirms Add / Place order so the button never feels dead -->
      @if (toast()) {
        <div class="fixed right-4 top-20 z-30 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 text-emerald-400">
            <path fill-rule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 0 1 1.4-1.4l3.3 3.29 6.8-6.79a1 1 0 0 1 1.4 0Z" clip-rule="evenodd" />
          </svg>
          {{ toast() }}
        </div>
      }
    </section>
  `,
})
export class ShopComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  products = signal<Product[]>([]);
  cart = signal<CartItem[]>([]);
  error = signal<string | null>(null);
  placing = signal(false);
  placeError = signal(false);
  toast = signal<string | null>(null);

  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  totalAmount = computed(() => this.cart().reduce((s, i) => s + i.price * i.quantity, 0));
  totalItemCount = computed(() => this.cart().reduce((s, i) => s + i.quantity, 0));

  ngOnInit(): void {
    if (this.isBrowser) this.loadProducts();
  }

  ngOnDestroy(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private loadProducts(): void {
    this.api.getProducts().subscribe({
      next: (data) => this.products.set(data),
      error: (err) => this.error.set(err.message ?? 'unknown error'),
    });
  }

  private flash(message: string): void {
    this.toast.set(message);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2000);
  }

  addToCart(product: Product, input: HTMLInputElement): void {
    const qty = parseInt(input.value, 10);
    if (isNaN(qty) || qty <= 0 || qty > product.quantityInStock) return;

    const cart = this.cart();
    const existing = cart.findIndex((i) => i.productId === product.id);
    if (existing > -1) {
      const next = [...cart];
      next[existing] = { ...next[existing], quantity: next[existing].quantity + qty };
      this.cart.set(next);
    } else {
      this.cart.set([...cart, { productId: product.id, name: product.name, price: product.price, quantity: qty }]);
    }
    input.value = '1';
    this.flash(`Added ${qty} × ${product.name}`);
  }

  removeFromCart(productId: string): void {
    this.cart.set(this.cart().filter((i) => i.productId !== productId));
  }

  checkout(): void {
    const items = this.cart();
    if (items.length === 0) return;

    this.placing.set(true);
    this.placeError.set(false);

    // One order per cart line — the backend takes a single product + amount.
    const requests = items.map((i) => this.api.createOrder({ productId: i.productId, amount: i.quantity }));
    forkJoin(requests).subscribe({
      next: () => {
        const count = items.length;
        this.cart.set([]);
        this.placing.set(false);
        this.flash(`Order placed — ${count} ${count === 1 ? 'item' : 'items'} queued`);
        // let the toast show briefly, then go watch them process
        setTimeout(() => this.router.navigate(['/orders']), 900);
      },
      error: () => {
        this.placing.set(false);
        this.placeError.set(true);
      },
    });
  }
}
