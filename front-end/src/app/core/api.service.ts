import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateOrderDTO, Order, Product } from './models';

/**
 * Single place that talks to the ASP.NET backend. The base URL points at the
 * local API; change it here if the backend runs elsewhere.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = 'http://localhost:5035/api';

  getProducts(pageSize = 50, pageNumber = 1): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.base}/Product?pageSize=${pageSize}&pageNumber=${pageNumber}`);
  }

  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${this.base}/Order`);
  }

  getOrderByCorrelation(correlationId: string): Observable<Order> {
    return this.http.get<Order>(`${this.base}/Order/correlation/${correlationId}`);
  }

  createOrder(dto: CreateOrderDTO): Observable<Order> {
    return this.http.post<Order>(`${this.base}/Order`, dto);
  }
}
