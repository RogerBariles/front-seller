import { CurrencyPipe } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  CartItem, Coupon, Customer, DiscountType, PAYMENT_LABELS, PaymentMethod, RaffleResult, activeRafflePrize, isExclusiveRaffle
} from '../../../models';
import { MatIconModule } from '@angular/material/icon';

import { Subscription } from 'rxjs';

/** Descuento de bienvenida (%) en la primera compra de un cliente (mismo valor que el backend). */
export const WELCOME_DISCOUNT_PERCENT = 5;

const PAYMENTS_WITHOUT_PARTIAL_CASH: PaymentMethod[] = ['EFECTIVO', 'PEDIDOSYA'];

@Component({
  selector: 'app-ventas-cart',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule
  ],
  templateUrl: './ventas-cart.component.html',
  styleUrl: './ventas-cart.component.scss'
})
export class VentasCartComponent implements OnInit, OnDestroy, OnChanges {
  @Input({ required: true }) cart: CartItem[] = [];
  @Input({ required: true }) checkoutForm!: FormGroup;
  @Input() subtotal = 0;
  @Input() loading = false;
  @Input() disabled = false;
  /** Cliente asociado a la venta (opcional). */
  @Input() customer: Customer | null = null;
  /** Cupón canjeado (opcional): reemplaza los demás descuentos. */
  @Input() coupon: Coupon | null = null;
  /** Resultado del sorteo del cliente asociado (el descuento solo aplica sin cupón, bienvenida ni Pedidos Ya). */
  @Input() raffleResult: RaffleResult | null = null;

  @Output() removeItem = new EventEmitter<string>();
  @Output() quantityChange = new EventEmitter<{ productId: string; quantity: number }>();
  @Output() discountChange = new EventEmitter<{ productId: string; discountType?: DiscountType | ''; discountValue?: number }>();
  @Output() clear = new EventEmitter<void>();
  @Output() confirmSale = new EventEmitter<void>();
  @Output() writeOff = new EventEmitter<void>();
  @Output() associateCustomer = new EventEmitter<void>();
  @Output() removeCustomer = new EventEmitter<void>();
  @Output() redeemCoupon = new EventEmitter<void>();
  @Output() removeCoupon = new EventEmitter<void>();

  readonly welcomePercent = WELCOME_DISCOUNT_PERCENT;
  readonly paymentMethods = (Object.keys(PAYMENT_LABELS) as PaymentMethod[]).filter(pm => pm !== 'BAJA');
  readonly paymentLabels: any = PAYMENT_LABELS;
  readonly paymentIcons: Record<PaymentMethod, string> = {
    EFECTIVO: 'payments',
    TARJETA: 'credit_card',
    TRANSFERENCIA: 'account_balance',
    PEDIDOSYA: 'delivery_dining',
    DEBITO: 'credit_score',
    QR: 'qr_code_2',
    BAJA: 'delete_forever'
  };
  Math = Math;
  private formSub?: Subscription;
  /** Ítems con el panel de descuento desplegado. */
  private openDiscounts = new Set<string>();

  get itemCount(): number {
    return this.cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  lineDiscount(item: CartItem): number {
    return this.applyDiscount(item.product.price * item.quantity, item.discountType, item.discountValue);
  }

  lineTotal(item: CartItem): number {
    return Math.round((item.product.price * item.quantity - this.lineDiscount(item)) * 100) / 100;
  }

  isDiscountOpen(productId: string): boolean {
    return this.openDiscounts.has(productId);
  }

  toggleDiscount(productId: string): void {
    if (this.openDiscounts.has(productId)) {
      this.openDiscounts.delete(productId);
    } else {
      this.openDiscounts.add(productId);
    }
  }

  selectPaymentMethod(method: PaymentMethod): void {
    if (this.disabled || this.checkoutForm.value.paymentMethod === method) return;
    // Pedidos Ya no admite cupones: se quita el canjeado
    if (method === 'PEDIDOSYA' && this.coupon) this.removeCoupon.emit();
    this.checkoutForm.patchValue({ paymentMethod: method });
    this.onPaymentMethodChange();
  }

  ngOnInit(): void {
    if (this.isCash) {
      this.syncAmountReceived();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    const discountSource = changes['customer'] ?? changes['coupon'] ?? changes['raffleResult'];
    if (discountSource && !discountSource.firstChange && this.isCash) {
      this.syncAmountReceived();
    }
    if (changes['cart'] || changes['subtotal']) {
      if (this.isCash && !this.checkoutForm.getRawValue().manualTotalEnabled) {
        this.syncAmountReceived();
      }
    }
  }

  ngOnDestroy(): void {
    this.formSub?.unsubscribe();
  }

  get lineDiscountTotal(): number {
    return this.cart.reduce((sum, item) => {
      const line = item.product.price * item.quantity;
      return sum + this.applyDiscount(line, item.discountType, item.discountValue);
    }, 0);
  }

  get afterLineDiscounts(): number {
    return Math.round((this.subtotal - this.lineDiscountTotal) * 100) / 100;
  }

  get allowsPartialCash(): boolean {
    const checkout = this.checkoutForm.getRawValue();
    return !checkout.manualTotalEnabled
      && !PAYMENTS_WITHOUT_PARTIAL_CASH.includes(checkout.paymentMethod);
  }

  get partialCashAmount(): number {
    if (!this.allowsPartialCash) return 0;
    return Math.max(0, this.checkoutForm.getRawValue().cashAmount ?? 0);
  }

  /** Base para descuento/recargo total: subtotal después de ítems menos efectivo parcial. */
  get discountBase(): number {
    return Math.round((this.afterLineDiscounts - this.partialCashAmount) * 100) / 100;
  }

  get totalDiscountAmount(): number {
    const checkout = this.checkoutForm.getRawValue();
    if (checkout.manualTotalEnabled) return 0;
    // Con cupón o premio no acumulable solo queda el recargo de tarjeta (no es un descuento)
    if (this.exclusiveDiscount && checkout.totalDiscountType !== 'PERCENTAGE_EXTRA') return 0;
    const type = checkout.totalDiscountType || undefined;
    const value = checkout.totalDiscountValue > 0 ? checkout.totalDiscountValue : undefined;
    return this.applyDiscount(this.discountBase, type, value);
  }

  get estimatedTotal(): number {
    return Math.round((this.partialCashAmount + this.discountBase - this.totalDiscountAmount) * 100) / 100;
  }

  get isManualTotal(): boolean {
    const checkout = this.checkoutForm.getRawValue();
    return checkout.manualTotalEnabled && checkout.manualTotal > 0;
  }

  /** 5% sobre el total (con descuentos o recargo) si el cliente asociado hace su primera compra. */
  get welcomeDiscount(): number {
    if (this.coupon || !this.customer?.firstPurchase) return 0;
    return Math.round(this.estimatedTotal * WELCOME_DISCOUNT_PERCENT) / 100;
  }

  /** Cupón: porcentaje sobre el total (igual que el backend). */
  get couponDiscount(): number {
    if (!this.coupon) return 0;
    return Math.round(this.estimatedTotal * this.coupon.discountPercent) / 100;
  }

  /** Premio del sorteo con descuento que se aplica (null si hay cupón, bienvenida o Pedidos Ya). */
  get activeRaffle(): RaffleResult | null {
    return activeRafflePrize(this.raffleResult, !!this.coupon || !!this.customer?.firstPurchase || this.isPedidosYa);
  }

  /** Cupón o premio no acumulable: reemplazan los demás descuentos. */
  get exclusiveDiscount(): boolean {
    return !!this.coupon || isExclusiveRaffle(this.activeRaffle);
  }

  /** Porcentaje del premio del sorteo sobre el total (igual que el backend). */
  get raffleDiscount(): number {
    const raffle = this.activeRaffle;
    return raffle ? Math.round(this.estimatedTotal * raffle.discountPercent!) / 100 : 0;
  }

  /** Texto del premio ganado para mostrar junto al cliente (null si no hay nada que mostrar). */
  get raffleTag(): string | null {
    const result = this.raffleResult;
    if (!result || result.type === 'NO_PRIZE' || result.type === 'WELCOME') return null;
    if (result.discountPercent && !this.activeRaffle) return null;
    return result.label;
  }

  /** Total sugerido: el automático menos la bienvenida, el cupón o el premio del sorteo. */
  get suggestedTotal(): number {
    return Math.round((this.estimatedTotal - this.welcomeDiscount - this.couponDiscount - this.raffleDiscount) * 100) / 100;
  }

  /** TOTAL a cobrar: el manual (ya es el total final, bienvenida incluida) o el sugerido. */
  get finalTotal(): number {
    return this.isManualTotal ? this.checkoutForm.getRawValue().manualTotal : this.suggestedTotal;
  }

  get isPedidosYa(): boolean {
    return this.checkoutForm.getRawValue().paymentMethod === 'PEDIDOSYA';
  }

  get isCash(): boolean {
    return this.checkoutForm.getRawValue().paymentMethod === 'EFECTIVO';
  }

  get otherPaymentAmount(): number {
    if (this.isCash) return 0;
    const cash = Math.min(this.partialCashAmount, this.finalTotal);
    return Math.round((this.finalTotal - cash) * 100) / 100;
  }

  get changeAmount(): number {
    const received = this.checkoutForm.getRawValue().amountReceived ?? 0;
    return Math.round((received - this.finalTotal) * 100) / 100;
  }

  get canConfirmSale(): boolean {
    if (this.finalTotal <= 0) return false;
    if (!this.isCash) return true;
    const received = this.checkoutForm.getRawValue().amountReceived ?? 0;
    return received >= this.finalTotal;
  }

  get manualAdjustment(): number {
    return Math.round((this.suggestedTotal - this.finalTotal) * 100) / 100;
  }

  onManualTotalToggle(enabled: boolean): void {
    if (enabled) {
      this.checkoutForm.patchValue({
        manualTotalEnabled: true,
        manualTotal: this.suggestedTotal,
        totalDiscountType: '',
        totalDiscountValue: 0,
        cashAmount: 0
      });
    } else {
      this.checkoutForm.patchValue({ manualTotalEnabled: false });
    }
    this.syncAmountReceived();
  }

  onPaymentMethodChange(): void {
    this.checkoutForm.patchValue({
      totalDiscountType: '',
      totalDiscountValue: 0,
      cashAmount: 0
    }, { emitEvent: false });
    if (this.isCash) {
      this.syncAmountReceived();
    }
    if (this.checkoutForm.value.paymentMethod === 'PEDIDOSYA') {
      this.checkoutForm.patchValue({ totalDiscountType: 'PERCENTAGE', totalDiscountValue: 9.5 });
    }
  }

  onCashAmountChange(): void {
    const cashAmount = this.checkoutForm.getRawValue().cashAmount ?? 0;
    if (cashAmount > this.afterLineDiscounts) {
      this.checkoutForm.patchValue({ cashAmount: this.afterLineDiscounts });
    }
  }

  syncAmountReceived(): void {
    this.checkoutForm.patchValue({ amountReceived: this.finalTotal }, { emitEvent: false });
  }

  get hasDiscounts(): boolean {
    return this.lineDiscountTotal !== 0 || this.totalDiscountAmount !== 0;
  }

  private applyDiscount(amount: number, type?: DiscountType, value?: number): number {
    if (!type || !value || value <= 0) return 0;
    if (type === 'PERCENTAGE') {
      return Math.round(amount * value) / 100;
    }
    if (type === 'PERCENTAGE_EXTRA') {
      return -Math.round(amount * value) / 100;
    }
    return Math.min(value, amount);
  }

  isAvailableTypeByPaymentMethod(type: string): boolean {
    if (type === 'DISCOUNT') {
      const notAvailablePaymentMethods = ['DEBITO', 'QR'];
      return !notAvailablePaymentMethods.includes(this.checkoutForm.value.paymentMethod);
    }

    if (type === 'MANUAL_TOTAL') {
      const notAvailablePaymentMethods = ['DEBITO', 'QR'];
      return !notAvailablePaymentMethods.includes(this.checkoutForm.value.paymentMethod);
    }

    return true;
  }
}
