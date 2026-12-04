import type { CurrencyCode } from './payment.ts';

export type ShipmentStatus =
  | 'pending_assignment'
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed_delivery'
  | 'returned';

export interface DeliveryAddress {
  recipientName: string;
  phone: string;
  governorate: string;
  city: string;
  streetAddress: string;
  landmark?: string;
  countryCode: string;
}

export interface DeliveryQuoteInput {
  address: DeliveryAddress;
  currency: CurrencyCode;
  totalWeightGrams?: number;
}

export interface DeliveryQuote {
  courierId: string;
  zoneCode: string;
  feeMinor: number;
  currency: CurrencyCode;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
}

export interface CreateShipmentInput {
  orderId: string;
  orderNumber: string;
  address: DeliveryAddress;
  codAmountMinor: number;
  currency: CurrencyCode;
  notes?: string;
  manualTrackingNumber?: string;
}

export interface ShipmentRecord {
  courierId: string;
  shipmentReference: string;
  trackingNumber: string;
  status: ShipmentStatus;
  codCollectedMinor?: number;
}

/**
 * Replaceable courier & fulfillment adapter (P1-09).
 * Supports manual Iraqi courier dispatch on day 1 and API-connected couriers later.
 */
export interface CourierProviderAdapter {
  readonly courierId: string;
  readonly isManualDispatch: boolean;

  quoteDelivery(input: DeliveryQuoteInput): Promise<DeliveryQuote>;
  createShipment(input: CreateShipmentInput): Promise<ShipmentRecord>;
  getShipmentStatus(shipmentReference: string): Promise<ShipmentStatus>;
  cancelShipment(shipmentReference: string, reason?: string): Promise<void>;
}
