import { Routes } from '@angular/router';
import { HomeComponent } from './components/home.component';
import { ProductsComponent } from './components/products.component';
import { ShopComponent } from './components/shop.component';
import { OrdersComponent } from './components/orders.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'products', component: ProductsComponent },
  { path: 'shop', component: ShopComponent },
  { path: 'orders', component: OrdersComponent },
  { path: '**', redirectTo: '' },
];
