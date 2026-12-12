export interface Product {
  id: string;
  name: string;
  price: number;
  quantityInStock: number;
  brand: string;
}

export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled';

export interface Order {
  id: string;
  correlationId: string;
  productId: string;
  amount: number;
  orderStatus: OrderStatus;
  createdAt: string;
}

export interface CreateOrderDTO {
  productId: string;
  amount: number;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}
