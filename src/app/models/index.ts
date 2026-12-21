export type UserRole = 'SELLER' | 'ADMIN' | 'SUPER_ADMIN' | 'DEVELOPER';
export type ProductCategory = 'TORTAS' | 'TARTAS' | 'TARTINES' | 'POSTRES' | 'COTILLON' | 'ALFAJORES';
/** BAJA = productos dados de baja (se tiran): venta negativa a precio de costo. */
export type PaymentMethod = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA' | 'PEDIDOSYA' | 'DEBITO' | 'QR' | 'BAJA';
export type DiscountType = 'PERCENTAGE' | 'FIXED' | 'PERCENTAGE_EXTRA';
export type PriceField = 'SALE' | 'PURCHASE' | 'BOTH';
export type CashRegisterStatus = 'OPEN' | 'CLOSED';
export type ShiftStatus = 'OPEN' | 'CLOSED';

export interface Company {
  id: string;
  name: string;
  detail?: string;
  active: boolean;
}

export interface User {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  active: boolean;
  birthDate?: string;
  companyId?: string;
  companyName?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  purchasePrice: number;
  active: boolean;
  updatedAt: string;
  companyId?: string;
  companyName?: string;
  currentStock?: number;
}

/** Efectivo con el que se abre la próxima caja (el final de la última caja cerrada). */
export interface OpeningCash {
  initialCash: number;
  fromPreviousClose: boolean;
  previousBusinessDate?: string | null;
  previousClosedAt?: string | null;
  previousClosedByName?: string | null;
}

export interface CashRegister {
  id: string;
  businessDate: string;
  initialCash: number;
  status: CashRegisterStatus;
  openedById: string;
  openedByName: string;
  openedAt: string;
  closedAt?: string;
  companyId: string;
  companyName: string;
}

export interface CashRegisterActive {
  cashRegister: CashRegister;
  cashMovements: ShiftCashMovement[];
  cashSales: number;
  cashIncome: number;
  cashWithdrawal: number;
  expectedFinalCash: number;
}

export interface Shift {
  id: string;
  cashRegisterId: string;
  sellerId: string;
  sellerName: string;
  initialCash: number;
  status: ShiftStatus;
  startedAt: string;
  endedAt?: string;
  companyId: string;
  companyName: string;
}

export interface ShiftHoursRow {
  id: string;
  startedAt: string;
  endedAt?: string | null;
  status: ShiftStatus;
  durationMinutes: number;
}

export interface ShiftHoursReport {
  sellerId: string;
  sellerName: string;
  totalDurationMinutes: number;
  shifts: ShiftHoursRow[];
}

export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT';
export type StockReferenceType = 'SALE' | 'PURCHASE' | 'ADJUSTMENT';

export interface StockResponse {
  productId: string;
  productName: string;
  currentStock: number;
}

export interface StockMovement {
  id: string;
  quantityChange: number;
  type: StockMovementType;
  referenceType: StockReferenceType;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface StockAdjustRequest {
  productId: string;
  quantityChange: number;
  notes?: string;
}

export interface StockPurchaseRequest {
  productId: string;
  quantity: number;
  notes?: string;
}

export type CashMovementType = 'INCOME' | 'WITHDRAWAL';

export type CashMovementCategory =
  | 'SUPPLIER_PAYMENT'
  | 'EXPENSE'
  | 'BANK_DEPOSIT'
  | 'OWNER_WITHDRAWAL'
  | 'CHANGE_FUND'
  | 'SALE_CANCELLATION'
  | 'OTHER';

export type ExpensePaymentSource = 'CASH' | 'BANK';

export interface ShiftCashMovement {
  id: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  detail: string;
  createdByName: string;
  createdAt: string;
}

export interface ShiftActive {
  shift: Shift;
  cashMovements: ShiftCashMovement[];
  cashSales: number;
  cashIncome: number;
  cashWithdrawal: number;
  expectedFinalCash: number;
}

export type CloseReportType = 'SHIFT' | 'CASH_REGISTER';

export interface PaymentTotals {
  cash: number;
  card: number;
  transfer: number;
  pedidosYa: number;
  debito: number;
  qr: number;
}

export interface CloseReport {
  type: CloseReportType;
  cashRegisterOpenedAt: string;
  cashRegisterOpenedByName: string;
  cashRegisterInitialCash: number;
  cashRegisterClosedAt?: string;
  cashRegisterClosedByName?: string;
  shiftStartedAt?: string;
  shiftOpenedByName?: string;
  shiftInitialCash?: number;
  shiftClosedAt?: string;
  shiftClosedByName?: string;
  initialCash: number;
  finalCash: number;
  salesCount: number;
  totalSalesAmount: number;
  paymentTotals: PaymentTotals;
  cashMovements: ShiftCashMovement[];
  cashIncome: number;
  cashWithdrawal: number;
  /** Solo en cierres de caja: efectivo contado que queda para la próxima caja. */
  closingCash?: number | null;
}

export interface CashRegisterSummary {
  id: string;
  businessDate: string;
  status: CashRegisterStatus;
  openedByName: string;
  closedByName?: string;
  openedAt: string;
  closedAt?: string;
  initialCash: number;
  salesCount: number;
  totalSalesAmount: number;
  companyId: string;
  companyName: string;
}

export interface ShiftSummary {
  id: string;
  cashRegisterId: string;
  sellerName: string;
  status: ShiftStatus;
  startedAt: string;
  endedAt?: string;
  initialCash: number;
  salesCount: number;
  totalSalesAmount: number;
  companyId: string;
  companyName: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  discountType?: DiscountType;
  discountValue?: number;
}

export interface SaleItemRequest {
  productId: string;
  quantity: number;
  discountType?: DiscountType;
  discountValue?: number;
}

/** Cliente que se puede asociar a una venta. */
export interface Customer {
  id: string;
  fullName: string;
  dni: string;
  birthDate: string;
  whatsapp?: string | null;
  email?: string | null;
  /** Sin compras todavía: la venta lleva 5% de bienvenida. */
  firstPurchase?: boolean;
}

/** Resultado del sorteo al asociar un cliente (lo decide el backend). */
export type RafflePrizeType =
  | 'WELCOME' | 'BIRTHDAY'
  | 'DISCOUNT_3' | 'DISCOUNT_4' | 'DISCOUNT_10' | 'DISCOUNT_15' | 'DISCOUNT_20' | 'DISCOUNT_25'
  | 'ALFAJOR' | 'CANDLE' | 'SPARKLER' | 'TOPPERS' | 'NO_PRIZE';

export interface RaffleResult {
  type: RafflePrizeType;
  label: string;
  /** Solo en premios con descuento. */
  discountPercent?: number | null;
}

/** Estos descuentos se suman a los demás; el resto de los premios con plata los reemplaza (como el cupón). */
export const ACCUMULABLE_RAFFLE_PRIZES: RafflePrizeType[] = ['WELCOME', 'DISCOUNT_3', 'DISCOUNT_4'];

/** Lo que devuelve el diálogo de asociar cliente. */
export interface CustomerDialogResult {
  customer: Customer;
  raffleResult: RaffleResult;
}

/**
 * Premio del sorteo con descuento que realmente se aplica. La bienvenida tiene su propio circuito y el
 * sorteo no corre con cupón ni con Pedidos Ya.
 */
export function activeRafflePrize(result: RaffleResult | null | undefined, blocked: boolean): RaffleResult | null {
  if (!result || blocked || !result.discountPercent || result.type === 'WELCOME') return null;
  return result;
}

export function isExclusiveRaffle(result: RaffleResult | null | undefined): boolean {
  return !!result && !ACCUMULABLE_RAFFLE_PRIZES.includes(result.type);
}

export interface CustomerListItem {
  id: string;
  fullName: string;
  dni: string;
  birthDate: string;
  whatsapp?: string | null;
  email?: string | null;
  companyName?: string | null;
  createdByName?: string | null;
  createdAt: string;
}

export interface CustomerRequest {
  fullName: string;
  dni: string;
  birthDate: string;
  whatsapp?: string;
  email?: string;
}

export type CouponStatus = 'VIGENTE' | 'PROGRAMADO' | 'VENCIDO' | 'AGOTADO' | 'INACTIVO';

export interface Coupon {
  id: string;
  code: string;
  startDate: string;
  endDate: string;
  usageLimit: number;
  usedCount: number;
  discountPercent: number;
  active: boolean;
  status: CouponStatus;
}

export interface CouponRequest {
  code: string;
  startDate: string;
  endDate: string;
  usageLimit: number;
  discountPercent: number;
  active: boolean;
}

export interface WriteOffRequest {
  items: { productId: string; quantity: number }[];
  detail: string;
}

export interface CreateSaleRequest {
  customerId?: string;
  /** Cupón a canjear: reemplaza los demás descuentos. */
  couponCode?: string;
  /** Premio con descuento ganado en el sorteo al asociar el cliente. */
  rafflePrize?: RafflePrizeType;
  items: SaleItemRequest[];
  paymentMethod: PaymentMethod;
  installments?: number;
  totalDiscountType?: DiscountType;
  totalDiscountValue?: number;
  manualTotal?: number;
  cashAmount?: number;
}

export interface Sale {
  id: string;
  sellerId: string;
  sellerName: string;
  paymentMethod: PaymentMethod;
  installments?: number;
  subtotal: number;
  discountTotal: number;
  total: number;
  cashAmount?: number;
  totalDiscountType?: DiscountType;
  totalDiscountValue?: number;
  costTotal: number;
  profit: number;
  createdAt: string;
  accreditedAt: string;
  /** SOLD por defecto; CANCELLED cuando se anula desde el Reporte de ventas. */
  status: SaleStatus;
  /** Motivo de la anulación (vacío si está vendida). */
  detail: string;
  cancelledAt?: string;
  cancelledByName?: string;
  customer?: Customer | null;
  /** 5% de bienvenida (ya incluido en discountTotal). */
  customerDiscount?: number;
  couponCode?: string | null;
  couponDiscount?: number;
  /** Premio con descuento del sorteo o cumpleaños (ya incluido en discountTotal). */
  rafflePrize?: RafflePrizeType | null;
  raffleDiscount?: number;
  items: SaleItem[];
}

export type SaleStatus = 'SOLD' | 'CANCELLED';

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  SOLD: 'Vendida',
  CANCELLED: 'Anulada'
};

/** Las anuladas se muestran pero no cuentan en totales. */
export function isCancelledSale(sale: Pick<Sale, 'status'>): boolean {
  return sale.status === 'CANCELLED';
}

export function formatIsoDate(isoDate: string | undefined): string {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.slice(0, 10).split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export function argentinaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
}

/** Parte de cada venta que todavía no se acreditó. El efectivo del pago mixto ya está cobrado. */
export function pendingAccreditationAmount(sales: Sale[] | undefined, today = argentinaToday()): number {
  if (!sales?.length) return 0;
  return sales.reduce((sum, sale) => {
    if (isCancelledSale(sale)) return sum;
    const accreditedAt = sale.accreditedAt?.slice(0, 10);
    if (!accreditedAt || accreditedAt <= today) return sum;
    const cashAlreadyReceived = sale.cashAmount ?? 0;
    return sum + Math.max(0, sale.total - cashAlreadyReceived);
  }, 0);
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  unitPurchasePrice: number;
  unitRealPrice: number;
  discountType?: DiscountType;
  discountValue?: number;
  lineSubtotal: number;
  lineDiscount: number;
  lineTotal: number;
  lineCost: number;
  lineProfit: number;
}

export interface TopProduct {
  productName: string;
  totalQuantity: number;
}

export interface TopDay {
  date: string;
  totalQuantity: number;
}

export interface TopSeller {
  sellerName: string;
  totalSales: number;
  totalAmount: number;
}

export interface TopStats {
  topProducts: TopProduct[];
  topDays: TopDay[];
  topSellers: TopSeller[];
}

export interface SalesReport {
  totalSalesCount: number;
  totalAmount: number;
  totalCost: number;
  totalProfit: number;
  amountByPaymentMethod: Record<PaymentMethod, number>;
  sales: Sale[];
  topProducts: TopProduct[];
}

export interface ProductPriceAudit {
  id: string;
  productId: string;
  productName: string;
  changedById: string;
  changedByName: string;
  oldPrice: number;
  newPrice: number;
  priceField: 'SALE' | 'PURCHASE';
  changeType: 'INDIVIDUAL' | 'BULK_PERCENTAGE';
  changedAt: string;
}

export interface ContabilidadSummary {
  totalSales: number;
  totalExpenses: number;
  netAmount: number;
  expenses: ExpenseResponse[];
  totalCashIncome: number;
  totalCashWithdrawal: number;
  cashMovements: ShiftCashMovement[];
}

export interface CreateExpenseRequest {
  detail: string;
  amount: number;
  date?: string;
  paymentSource: ExpensePaymentSource;
}

export interface ExpenseResponse {
  id: string;
  detail: string;
  amount: number;
  paymentSource?: ExpensePaymentSource;
  createdByName: string;
  createdAt: string;
}

export type PayableStatus = 'PENDING' | 'PAID' | 'CANCELLED';

export interface Receivable {
  date: string;
  paymentMethod: PaymentMethod;
  amount: number;
}

export interface Payable {
  id: string;
  detail: string;
  amount: number;
  dueDate: string;
  status: PayableStatus;
  overdue: boolean;
  recurring: boolean;
}

export interface CashFlow {
  fromDate: string;
  toDate: string;
  receivables: Receivable[];
  totalReceivable: number;
  payables: Payable[];
  totalPayable: number;
  totalOverdue: number;
  balance: number;
}

export interface PayableRequest {
  detail: string;
  amount: number;
  dueDate: string;
}

export interface RecurringPayable {
  id: string;
  detail: string;
  amount: number;
  dayOfMonth: number;
  active: boolean;
}

export type RecurringPayableRequest = Omit<RecurringPayable, 'id'>;

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  TORTAS: 'Tortas',
  TARTAS: 'Tartas',
  TARTINES: 'Tartines',
  COTILLON: 'Cotillón',
  POSTRES: 'Postres',
  ALFAJORES: 'Alfajores'
};

export const PRICE_FIELD_LABELS: Record<PriceField, string> = {
  SALE: 'Precio de venta',
  PURCHASE: 'Precio de compra',
  BOTH: 'Venta y compra'
};

export const CASH_MOVEMENT_LABELS: Record<CashMovementType, string> = {
  INCOME: 'Ingreso',
  WITHDRAWAL: 'Retiro'
};

export const CASH_MOVEMENT_CATEGORY_LABELS: Record<CashMovementCategory, string> = {
  SUPPLIER_PAYMENT: 'Pago a proveedor',
  EXPENSE: 'Gasto',
  BANK_DEPOSIT: 'Depósito al banco',
  OWNER_WITHDRAWAL: 'Retiro del dueño',
  CHANGE_FUND: 'Cambio para la caja',
  SALE_CANCELLATION: 'Anulación de venta',
  OTHER: 'Otro'
};

export const CASH_MOVEMENT_CATEGORIES: Record<CashMovementType, CashMovementCategory[]> = {
  INCOME: ['CHANGE_FUND', 'OTHER'],
  WITHDRAWAL: ['SUPPLIER_PAYMENT', 'EXPENSE', 'BANK_DEPOSIT', 'OWNER_WITHDRAWAL', 'OTHER']
};

export const EXPENSE_PAYMENT_SOURCE_LABELS: Record<ExpensePaymentSource, string> = {
  CASH: 'Efectivo',
  BANK: 'Banco / billetera'
};

/** Los movimientos sin clasificar se muestran como Ingreso o Retiro. */
export function cashMovementLabel(movement: ShiftCashMovement): string {
  return movement.category === 'OTHER'
    ? CASH_MOVEMENT_LABELS[movement.type]
    : CASH_MOVEMENT_CATEGORY_LABELS[movement.category];
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
  PEDIDOSYA: 'Pedidos Ya',
  DEBITO: 'Débito',
  QR: 'QR',
  BAJA: 'Baja'
};

export const ROLE_LABELS: Record<UserRole, string> = {
  SELLER: 'Vendedora',
  ADMIN: 'Administrador',
  SUPER_ADMIN: 'Super Admin',
  DEVELOPER: 'Developer'
};
