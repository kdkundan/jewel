export interface CheckoutSessionRequestItem {
  id: string | number;
  quantity: number;
  priceInCents: number;
  name: string;
}

export interface CreateCheckoutSessionRequest {
  items: CheckoutSessionRequestItem[];
  successUrl?: string;
  cancelUrl?: string;
}

export interface CreateCheckoutSessionResponse {
  url: string | null;
}
