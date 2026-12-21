import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import {
  Coupon,
  Customer,
  CustomerDialogResult,
  RaffleResult,
  activeRafflePrize,
  isExclusiveRaffle,
  CartItem,
  CashRegister,
  CreateSaleRequest,
  DiscountType,
  PaymentMethod,
  Product,
  ProductCategory,
  Sale,
  Shift
} from '../../models';
import { CustomerDialogComponent } from './customer-dialog/customer-dialog.component';
import { CouponDialogComponent } from './coupon-dialog/coupon-dialog.component';
import { WriteOffDialogComponent, WriteOffDialogData } from './write-off-dialog/write-off-dialog.component';
import { SalePrintDialogComponent } from './sale-print-dialog/sale-print-dialog.component';
import { VentasCartComponent, WELCOME_DISCOUNT_PERCENT } from './ventas-cart/ventas-cart.component';
import { VentasSearchComponent } from './ventas-search/ventas-search.component';

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    CurrencyPipe,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatSnackBarModule,
    MatDialogModule,
    VentasSearchComponent,
    VentasCartComponent
  ],
  templateUrl: './ventas.component.html',
  styleUrl: './ventas.component.scss'
})
export class VentasComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private snack = inject(MatSnackBar);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private auth = inject(AuthService);

  products = signal<Product[]>([]);
  cart = signal<CartItem[]>([]);
  /** Cliente asociado a la venta en curso (opcional). */
  customer = signal<Customer | null>(null);
  /** Resultado del sorteo al asociar el cliente (el premio con descuento solo aplica sin cupón ni Pedidos Ya). */
  raffleResult = signal<RaffleResult | null>(null);
  /** Cupón canjeado en la venta en curso: reemplaza los demás descuentos. */
  coupon = signal<Coupon | null>(null);
  cashRegister = signal<CashRegister | null>(null);
  activeShift = signal<Shift | null>(null);
  /** ADMIN o SUPER_ADMIN sin turno propio: vendedora del turno abierto donde se registran sus ventas. */
  borrowedShiftSeller = signal<string | null>(null);
  readonly isAdmin = this.auth.hasRole('ADMIN', 'SUPER_ADMIN');
  /** SUPER_ADMIN vende sobre el turno abierto aunque no haya caja abierta hoy. */
  readonly isSuperAdmin = this.auth.hasRole('SUPER_ADMIN');
  /** Pestaña visible en mobile: buscador o carrito. */
  mobileView = signal<'search' | 'cart'>('search');
  loading = false;

  searchForm = this.fb.nonNullable.group({
    q: [''],
    category: ['' as ProductCategory | '']
  });

  checkoutForm = this.fb.nonNullable.group({
    paymentMethod: ['EFECTIVO' as PaymentMethod, Validators.required],
    installments: [1, [Validators.min(1)]],
    totalDiscountType: ['' as DiscountType | ''],
    totalDiscountValue: [0, [Validators.min(0)]],
    manualTotalEnabled: [false],
    manualTotal: [0, [Validators.min(0.01)]],
    cashAmount: [0, [Validators.min(0)]],
    amountReceived: [0, [Validators.min(0)]]
  });

  canSell = computed(() =>
    (!!this.activeShift() || !!this.borrowedShiftSeller()) &&
    (this.isSuperAdmin || this.cashRegister()?.status === 'OPEN')
  );

  salesBlockMessage = computed(() => {
    const cr = this.cashRegister();
    const shift = this.activeShift() ?? this.borrowedShiftSeller();
    if (this.isSuperAdmin && !shift) {
      return 'No hay ningún turno abierto. Iniciá un turno en Caja y Turnos para vender.';
    }
    if (!cr) {
      return 'No hay caja para hoy. Abrila en Caja y Turnos con el efectivo inicial.';
    }
    if (cr.status === 'CLOSED') {
      return 'No hay caja abierta. Puede abrir una nueva caja en Caja y Turnos.';
    }
    if (!shift && this.isAdmin) {
      return 'La caja está abierta pero no hay ningún turno abierto. Iniciá un turno en Caja y Turnos para vender.';
    }
    if (!shift) {
      return 'La caja está abierta. Iniciá tu turno en Caja y Turnos para vender.';
    }
    return '';
  });

  subtotal = computed(() =>
    this.cart().reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  );

  cartCount = computed(() =>
    this.cart().reduce((sum, item) => sum + item.quantity, 0)
  );

  cartQuantities = computed(() =>
    Object.fromEntries(this.cart().map(item => [item.product.id, item.quantity])) as Record<string, number>
  );

  /** Premio del sorteo con descuento que realmente se aplica a la venta en curso. */
  get activeRaffle(): RaffleResult | null {
    return activeRafflePrize(
      this.raffleResult(),
      !!this.coupon() || !!this.customer()?.firstPurchase || this.checkoutForm.getRawValue().paymentMethod === 'PEDIDOSYA');
  }

  ngOnInit(): void {
    this.checkSalesReadiness();
    this.searchForm.valueChanges.pipe(debounceTime(300), distinctUntilChanged()).subscribe((event) => {
      if (event.q && event.q.length >= 2) {
        this.loadProducts();
      } else {
        this.products.set([]);
      }
    });
  }

  checkSalesReadiness(): void {
    this.api.getTodayCashRegister().subscribe({
      next: (active) => {
        this.cashRegister.set(active?.cashRegister ?? null);
      },
      error: () => this.cashRegister.set(null)
    });
    this.api.getActiveShift().subscribe({
      next: (active) => this.activeShift.set(active?.shift ?? null),
      error: () => this.activeShift.set(null)
    });
    this.loadBorrowedShift();
  }

  /** El backend usa el turno abierto más antiguo de la empresa cuando ADMIN o SUPER_ADMIN no tienen turno propio. */
  private loadBorrowedShift(): void {
    this.borrowedShiftSeller.set(null);
    if (!this.isAdmin) return;
    this.api.getSaleShift().subscribe({
      next: (shift) => this.borrowedShiftSeller.set(shift?.sellerName ?? null)
    });
  }

  loadProducts(): void {
    const { q, category } = this.searchForm.getRawValue();
    this.api.searchProducts(q || undefined, category || undefined).subscribe({
      next: (products) => this.products.set(products)
    });
  }

  addToCart(product: Product): void {
    const current = [...this.cart()];
    const existing = current.find(i => i.product.id === product.id);
    if (existing) {
      existing.quantity += 1;
    } else {
      current.push({ product, quantity: 1 });
    }
    this.cart.set(current);
  }

  removeFromCart(productId: string): void {
    this.cart.set(this.cart().filter(i => i.product.id !== productId));
    if (this.cart().length === 0) {
      this.clearCart();
      return;
    }
  }

  updateQuantity(productId: string, quantity: number): void {
    if (quantity < 1) return;
    this.cart.set(this.cart().map(i => i.product.id === productId ? { ...i, quantity } : i));
  }

  openCouponDialog(): void {
    this.dialog.open(CouponDialogComponent, {
      width: '440px',
      maxWidth: '95vw',
      panelClass: 'responsive-dialog'
    }).afterClosed().subscribe((coupon: Coupon | undefined) => {
      if (coupon) this.applyCoupon(coupon);
    });
  }

  /** Quita descuentos por ítem, descuento general y total manual (el recargo de tarjeta queda). Devuelve si había alguno. */
  private clearManualDiscounts(): boolean {
    const checkout = this.checkoutForm.getRawValue();
    const hadDiscounts = this.cart().some(item => !!item.discountType)
      || checkout.manualTotalEnabled
      || (!!checkout.totalDiscountType && checkout.totalDiscountType !== 'PERCENTAGE_EXTRA');
    this.cart.update(items => items.map(item => ({ ...item, discountType: undefined, discountValue: undefined })));
    const keepSurcharge = checkout.totalDiscountType === 'PERCENTAGE_EXTRA';
    this.checkoutForm.patchValue({
      manualTotalEnabled: false,
      manualTotal: 0,
      ...(keepSurcharge ? {} : { totalDiscountType: '', totalDiscountValue: 0 })
    });
    return hadDiscounts;
  }

  /** El cupón no se acumula: quita los demás descuentos (y deja pendiente la bienvenida). */
  private applyCoupon(coupon: Coupon): void {
    const hadDiscounts = this.clearManualDiscounts() || !!this.customer()?.firstPurchase;
    this.coupon.set(coupon);
    this.snack.open(
      `Cupón ${coupon.code} aplicado (${coupon.discountPercent}%)` + (hadDiscounts ? '. Se quitaron los otros descuentos.' : ''),
      'Cerrar', { duration: 4000 });
  }

  updateItemDiscount(productId: string, discountType?: DiscountType | '', discountValue?: number): void {
    if (this.coupon() || isExclusiveRaffle(this.activeRaffle)) return;
    this.cart.set(this.cart().map(i => {
      if (i.product.id !== productId) return i;
      const next = { ...i };
      if (discountType !== undefined) {
        if (!discountType) {
          return { ...i, discountType: undefined, discountValue: undefined };
        }
        next.discountType = discountType;
      }
      if (discountValue !== undefined) {
        if (discountValue > 0 && next.discountType) {
          next.discountValue = discountValue;
        } else {
          next.discountValue = undefined;
        }
      }
      return next;
    }));
  }

  openCustomerDialog(): void {
    this.dialog.open(CustomerDialogComponent, {
      width: '560px',
      maxWidth: '95vw',
      panelClass: 'responsive-dialog'
    }).afterClosed().subscribe((result: CustomerDialogResult | undefined) => {
      if (!result) return;
      this.customer.set(result.customer);
      this.raffleResult.set(result.raffleResult);
      // Los premios no acumulables reemplazan los demás descuentos, igual que el cupón.
      const prize = this.activeRaffle;
      if (prize && isExclusiveRaffle(prize)) {
        const hadDiscounts = this.clearManualDiscounts();
        this.snack.open(
          `${prize.label}${hadDiscounts ? ' Se quitaron los otros descuentos.' : ''}`,
          'Cerrar', { duration: 4000 });
      }
    });
  }

  removeCustomer(): void {
    this.customer.set(null);
    this.raffleResult.set(null);
  }

  /** Dar de baja lo que está en el carrito (productos que se tiran). */
  openWriteOffDialog(): void {
    const items = this.cart();
    if (!items.length || this.loading) return;
    const data: WriteOffDialogData = {
      items: items.map(item => ({ name: item.product.name, quantity: item.quantity }))
    };
    this.dialog.open(WriteOffDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      panelClass: 'responsive-dialog',
      data
    }).afterClosed().subscribe((reason: string | undefined) => {
      if (!reason) return;
      this.loading = true;
      this.api.writeOffProducts({
        items: items.map(item => ({ productId: item.product.id, quantity: item.quantity })),
        detail: reason
      }).subscribe({
        next: () => {
          this.loading = false;
          this.clearCart();
          this.mobileView.set('search');
          this.snack.open('Baja registrada', 'Cerrar', { duration: 3000 });
        },
        error: (err) => {
          this.loading = false;
          const message = err.error?.message || 'No se pudo registrar la baja';
          this.snack.open(message, err.status === 409 ? 'Ir a caja' : 'Cerrar', { duration: 5000 })
            .onAction().subscribe(() => {
              if (err.status === 409) this.goToCaja();
            });
        }
      });
    });
  }

  clearCart(): void {
    this.cart.set([]);
    this.customer.set(null);
    this.raffleResult.set(null);
    this.coupon.set(null);
    this.checkoutForm.reset({
      paymentMethod: 'EFECTIVO',
      installments: 1,
      totalDiscountType: '',
      totalDiscountValue: 0,
      manualTotalEnabled: false,
      manualTotal: 0,
      cashAmount: 0,
      amountReceived: 0
    });
  }

  goToCaja(): void {
    this.router.navigate(['/app/caja']);
  }

  openPrintDialog(sale: Sale): void {
    this.dialog.open(SalePrintDialogComponent, {
      data: sale,
      width: '200px',
      maxWidth: '95vw',
      panelClass: 'sale-print-dialog-panel'
    });
  }

  submitSale(): void {
    if (this.loading) {
      return;
    }
    if (!this.canSell()) {
      this.snack.open('Debe tener caja y turno abiertos para vender', 'Ir a caja', { duration: 5000 })
        .onAction().subscribe(() => this.goToCaja());
      return;
    }
    if (this.cart().length === 0) {
      this.snack.open('El carrito está vacío', 'Cerrar', { duration: 3000 });
      return;
    }

    const checkout = this.checkoutForm.getRawValue();
    if (checkout.paymentMethod === 'TARJETA' && (!checkout.installments || checkout.installments < 1)) {
      this.snack.open('Indique cantidad de cuotas', 'Cerrar', { duration: 3000 });
      return;
    }

    const afterLineDiscounts = this.computeAfterLineDiscounts();
    const allowsPartialCash = checkout.paymentMethod !== 'EFECTIVO'
      && checkout.paymentMethod !== 'PEDIDOSYA'
      && !checkout.manualTotalEnabled;

    if (allowsPartialCash && checkout.cashAmount > afterLineDiscounts) {
      this.snack.open('El efectivo no puede superar el subtotal después de descuentos por ítem', 'Cerrar', { duration: 3000 });
      return;
    }

    // El total manual ya es el TOTAL a cobrar (bienvenida incluida); si no, automático menos bienvenida.
    const estimated = this.computeEstimatedTotal();
    const coupon = this.coupon();
    const welcome = !coupon && this.customer()?.firstPurchase
      ? Math.round(estimated * WELCOME_DISCOUNT_PERCENT) / 100
      : 0;
    const couponDiscount = coupon ? Math.round(estimated * coupon.discountPercent) / 100 : 0;
    const raffle = this.activeRaffle;
    const raffleDiscount = raffle ? Math.round(estimated * raffle.discountPercent!) / 100 : 0;
    const requiredTotal = !coupon && checkout.manualTotalEnabled && checkout.manualTotal > 0
      ? checkout.manualTotal
      : Math.round((estimated - welcome - couponDiscount - raffleDiscount) * 100) / 100;

    if (checkout.paymentMethod === 'EFECTIVO') {
      if (!checkout.amountReceived || checkout.amountReceived < requiredTotal) {
        this.snack.open('El efectivo recibido debe cubrir el total', 'Cerrar', { duration: 3000 });
        return;
      }
    }

    const useManualTotal = checkout.manualTotalEnabled && checkout.manualTotal > 0;
    const totalDiscount = useManualTotal
      ? {}
      : this.normalizeTotalDiscount(checkout.totalDiscountType, checkout.totalDiscountValue);

    const salePayload: CreateSaleRequest = {
      items: this.cart().map(item => {
        const itemDiscount = this.normalizeItemDiscount(item.discountType, item.discountValue);
        return {
          productId: item.product.id,
          quantity: item.quantity,
          ...itemDiscount
        };
      }),
      paymentMethod: checkout.paymentMethod,
      ...(checkout.paymentMethod === 'TARJETA' ? { installments: checkout.installments } : {}),
      ...totalDiscount,
      ...(useManualTotal ? { manualTotal: checkout.manualTotal } : {}),
      ...(this.customer() ? { customerId: this.customer()!.id } : {}),
      ...(this.coupon() ? { couponCode: this.coupon()!.code } : {}),
      ...(raffle ? { rafflePrize: raffle.type } : {})
    };

    if (allowsPartialCash) {
      salePayload.cashAmount = Number(checkout.cashAmount) || 0;
    }

    this.loading = true;
    this.api.createSale(salePayload).subscribe({
      next: (sale) => {
        this.loading = false;
        this.clearCart();
        this.mobileView.set('search');
        this.openPrintDialog(sale);
      },
      error: (err) => {
        this.loading = false;
        const message = err.error?.message || 'No se pudo registrar la venta';
        this.snack.open(message, err.status === 409 ? 'Ir a caja' : 'Cerrar', { duration: 5000 })
          .onAction().subscribe(() => {
            if (err.status === 409) this.goToCaja();
          });
      }
    });
  }

  private normalizeItemDiscount(
    type?: DiscountType,
    value?: number
  ): { discountType?: DiscountType; discountValue?: number } {
    if (!type || value == null || value <= 0) {
      return {};
    }
    return { discountType: type, discountValue: value };
  }

  private normalizeTotalDiscount(
    type?: DiscountType | '',
    value?: number
  ): { totalDiscountType?: DiscountType; totalDiscountValue?: number } {
    if (!type || value == null || value <= 0) {
      return {};
    }
    return { totalDiscountType: type, totalDiscountValue: value };
  }

  private computeAfterLineDiscounts(): number {
    const lineDiscountTotal = this.cart().reduce((sum, item) => {
      const line = item.product.price * item.quantity;
      return sum + this.applyDiscount(line, item.discountType, item.discountValue);
    }, 0);
    return Math.round((this.subtotal() - lineDiscountTotal) * 100) / 100;
  }

  private computeEstimatedTotal(): number {
    const checkout = this.checkoutForm.getRawValue();
    const afterLineDiscounts = this.computeAfterLineDiscounts();
    const allowsPartialCash = checkout.paymentMethod !== 'EFECTIVO'
      && checkout.paymentMethod !== 'PEDIDOSYA'
      && !checkout.manualTotalEnabled;
    const partialCash = allowsPartialCash && checkout.cashAmount > 0 ? checkout.cashAmount : 0;
    const discountBase = Math.round((afterLineDiscounts - partialCash) * 100) / 100;
    const totalDiscount = this.applyDiscount(
      discountBase,
      checkout.totalDiscountType || undefined,
      checkout.totalDiscountValue > 0 ? checkout.totalDiscountValue : undefined
    );
    return Math.round((partialCash + discountBase - totalDiscount) * 100) / 100;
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
}
