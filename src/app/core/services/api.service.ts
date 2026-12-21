import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  CashFlow,
  CashRegister,
  CashRegisterActive,
  CashRegisterSummary,
  CloseReport,
  Company,
  Customer,
  CustomerListItem,
  CustomerRequest,
  RaffleResult,
  OpeningCash,
  ContabilidadSummary,
  CreateExpenseRequest,
  CreateSaleRequest,
  WriteOffRequest,
  Coupon,
  CouponRequest,
  ExpensePaymentSource,
  ExpenseResponse,
  Payable,
  PayableRequest,
  Product,
  PriceField,
  ProductCategory,
  ProductPriceAudit,
  RecurringPayable,
  RecurringPayableRequest,
  Sale,
  SalesReport,
  TopStats,
  Shift,
  ShiftActive,
  ShiftHoursReport,
  ShiftSummary,
  CashMovementCategory,
  CashMovementType,
  ShiftCashMovement,
  StockAdjustRequest,
  StockMovement,
  StockPurchaseRequest,
  StockResponse,
  User
} from '../../models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  login(username: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, { username, password });
  }

  me(): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/auth/me`);
  }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.baseUrl}/users`);
  }

  getSellers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.baseUrl}/users/sellers`);
  }

  getCompanies(): Observable<Company[]> {
    return this.http.get<Company[]>(`${this.baseUrl}/companies`);
  }

  createCompany(body: Omit<Company, 'id'>): Observable<Company> {
    return this.http.post<Company>(`${this.baseUrl}/companies`, body);
  }

  updateCompany(id: string, body: Omit<Company, 'id'>): Observable<Company> {
    return this.http.put<Company>(`${this.baseUrl}/companies/${id}`, body);
  }

  createUser(body: Partial<User> & { password?: string }): Observable<User> {
    return this.http.post<User>(`${this.baseUrl}/users`, body);
  }

  deleteProduct(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/products/${id}`);
  }

  updateUser(id: string, body: Partial<User> & { password?: string }): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/users/${id}`, body);
  }

  getTodayCashRegister(): Observable<CashRegisterActive | null> {
    return this.http
      .get<CashRegisterActive>(`${this.baseUrl}/cash-registers/today`, { observe: 'response' })
      .pipe(map((res) => (res.status === 204 || res.body == null ? null : res.body)));
  }

  getTodayCashRegisterHistory(): Observable<CashRegister[]> {
    return this.http.get<CashRegister[]>(`${this.baseUrl}/cash-registers/today/history`);
  }

  getActiveShift(): Observable<ShiftActive | null> {
    return this.http
      .get<ShiftActive>(`${this.baseUrl}/shifts/active`, { observe: 'response' })
      .pipe(map((res) => (res.status === 204 || res.body == null ? null : res.body)));
  }

  /** Turno donde se registraría una venta del usuario actual (ADMIN/SUPER_ADMIN pueden usar el de otra persona). */
  getSaleShift(): Observable<ShiftSummary | null> {
    return this.http
      .get<ShiftSummary>(`${this.baseUrl}/shifts/sale-shift`, { observe: 'response' })
      .pipe(map((res) => (res.status === 204 || res.body == null ? null : res.body)));
  }

  addShiftCashMovement(
    shiftId: string,
    body: { type: CashMovementType; category: CashMovementCategory; amount: number; detail: string }
  ): Observable<ShiftCashMovement> {
    return this.http.post<ShiftCashMovement>(`${this.baseUrl}/shifts/${shiftId}/cash-movements`, body);
  }

  getOpeningCash(): Observable<OpeningCash> {
    return this.http.get<OpeningCash>(`${this.baseUrl}/cash-registers/opening-cash`);
  }

  /** initialCash solo se usa si no hay ninguna caja cerrada anterior; si no, el backend toma el cierre anterior. */
  openCashRegister(initialCash: number | null): Observable<CashRegister> {
    return this.http.post<CashRegister>(`${this.baseUrl}/cash-registers/open`, { initialCash });
  }

  /** closingCash: efectivo contado que queda en la caja; la próxima caja se abre con ese monto. */
  closeCashRegister(id: string, closingCash: number): Observable<CloseReport> {
    return this.http.post<CloseReport>(`${this.baseUrl}/cash-registers/${id}/close`, { closingCash });
  }

  startShift(): Observable<Shift> {
    return this.http.post<Shift>(`${this.baseUrl}/shifts/start`, {});
  }

  closeShift(id: string): Observable<CloseReport> {
    return this.http.post<CloseReport>(`${this.baseUrl}/shifts/${id}/close`, {});
  }

  getCashRegistersByDate(date: string, companyId?: string): Observable<CashRegisterSummary[]> {
    let params = new HttpParams().set('date', date);
    if (companyId) params = params.set('companyId', companyId);
    return this.http.get<CashRegisterSummary[]>(`${this.baseUrl}/cash-registers/by-date`, { params });
  }

  getShiftsByDate(date: string, companyId?: string): Observable<ShiftSummary[]> {
    let params = new HttpParams().set('date', date);
    if (companyId) params = params.set('companyId', companyId);
    return this.http.get<ShiftSummary[]>(`${this.baseUrl}/shifts/by-date`, { params });
  }

  getCashRegisterReport(id: string): Observable<CloseReport> {
    return this.http.get<CloseReport>(`${this.baseUrl}/cash-registers/${id}/report`);
  }

  getShiftReport(id: string): Observable<CloseReport> {
    return this.http.get<CloseReport>(`${this.baseUrl}/shifts/${id}/report`);
  }

  listProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.baseUrl}/products`);
  }

  searchProducts(q?: string, category?: ProductCategory): Observable<Product[]> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    if (category) params = params.set('category', category);
    return this.http.get<Product[]>(`${this.baseUrl}/products/search`, { params });
  }

  createProduct(body: Omit<Product, 'id' | 'updatedAt'>): Observable<Product> {
    return this.http.post<Product>(`${this.baseUrl}/products`, body);
  }

  updateProduct(id: string, body: Omit<Product, 'id' | 'updatedAt'>): Observable<Product> {
    return this.http.put<Product>(`${this.baseUrl}/products/${id}`, body);
  }

  bulkPriceIncrease(percentage: number, target: PriceField, category?: ProductCategory): Observable<{ updated: number }> {
    return this.http.patch<{ updated: number }>(`${this.baseUrl}/products/bulk-price-increase`, { percentage, target, category });
  }

  getProductAudits(id: string): Observable<ProductPriceAudit[]> {
    return this.http.get<ProductPriceAudit[]>(`${this.baseUrl}/products/${id}/audits`);
  }

  createSale(body: CreateSaleRequest): Observable<Sale> {
    return this.http.post<Sale>(`${this.baseUrl}/sales`, body);
  }

  getCoupons(): Observable<Coupon[]> {
    return this.http.get<Coupon[]>(`${this.baseUrl}/coupons`);
  }

  createCoupon(body: CouponRequest): Observable<Coupon> {
    return this.http.post<Coupon>(`${this.baseUrl}/coupons`, body);
  }

  updateCoupon(id: string, body: CouponRequest): Observable<Coupon> {
    return this.http.put<Coupon>(`${this.baseUrl}/coupons/${id}`, body);
  }

  /** Verifica que el cupón se pueda canjear hoy. */
  validateCoupon(code: string): Observable<Coupon> {
    return this.http.get<Coupon>(`${this.baseUrl}/coupons/validate`, { params: { code } });
  }

  /** Dar de baja productos (se tiran): venta negativa a precio de costo. */
  writeOffProducts(body: WriteOffRequest): Observable<Sale> {
    return this.http.post<Sale>(`${this.baseUrl}/sales/write-off`, body);
  }

  /** Cliente por DNI (mínimo 8 dígitos), o null si no existe. */
  findCustomerByDni(dni: string): Observable<Customer | null> {
    return this.http
      .get<Customer>(`${this.baseUrl}/customers/by-dni`, { params: { dni }, observe: 'response' })
      .pipe(map((res) => (res.status === 204 || res.body == null ? null : res.body)));
  }

  getCustomers(): Observable<CustomerListItem[]> {
    return this.http.get<CustomerListItem[]>(`${this.baseUrl}/customers`);
  }

  /** Sorteo al asociar el cliente a una venta: no guarda nada, el resultado viaja con la venta. */
  rollRaffle(customerId: string): Observable<RaffleResult> {
    return this.http.get<RaffleResult>(`${this.baseUrl}/customers/${customerId}/raffle`);
  }

  createCustomer(body: CustomerRequest): Observable<Customer> {
    return this.http.post<Customer>(`${this.baseUrl}/customers`, body);
  }

  getSale(id: string): Observable<Sale> {
    return this.http.get<Sale>(`${this.baseUrl}/sales/${id}`);
  }

  cancelSale(id: string, detail: string): Observable<Sale> {
    return this.http.post<Sale>(`${this.baseUrl}/sales/${id}/cancel`, { detail });
  }

  getSalesReport(params: Record<string, string | string[]>): Observable<SalesReport> {
    return this.http.get<SalesReport>(`${this.baseUrl}/reports/sales`, { params: this.toHttpParams(params) });
  }

  getTopStats(params: Record<string, string | string[]>): Observable<TopStats> {
    return this.http.get<TopStats>(`${this.baseUrl}/reports/top-stats`, { params: this.toHttpParams(params) });
  }

  getShiftHoursReport(params: Record<string, string>): Observable<ShiftHoursReport> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) httpParams = httpParams.set(key, value);
    });
    return this.http.get<ShiftHoursReport>(`${this.baseUrl}/reports/shifts`, { params: httpParams });
  }

  getContabilidadSummary(params: Record<string, string>): Observable<ContabilidadSummary> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) httpParams = httpParams.set(key, value);
    });
    return this.http.get<ContabilidadSummary>(`${this.baseUrl}/contabilidad/summary`, { params: httpParams });
  }

  createExpense(body: CreateExpenseRequest): Observable<ExpenseResponse> {
    return this.http.post<ExpenseResponse>(`${this.baseUrl}/contabilidad/expenses`, body);
  }

  getCashFlow(days: number): Observable<CashFlow> {
    const params = new HttpParams().set('days', days);
    return this.http.get<CashFlow>(`${this.baseUrl}/contabilidad/cash-flow`, { params });
  }

  createPayable(body: PayableRequest): Observable<Payable> {
    return this.http.post<Payable>(`${this.baseUrl}/contabilidad/payables`, body);
  }

  payPayable(id: string, paymentSource: ExpensePaymentSource): Observable<Payable> {
    return this.http.post<Payable>(`${this.baseUrl}/contabilidad/payables/${id}/pay`, { paymentSource });
  }

  cancelPayable(id: string): Observable<Payable> {
    return this.http.post<Payable>(`${this.baseUrl}/contabilidad/payables/${id}/cancel`, {});
  }

  listRecurringPayables(): Observable<RecurringPayable[]> {
    return this.http.get<RecurringPayable[]>(`${this.baseUrl}/contabilidad/recurring-payables`);
  }

  createRecurringPayable(body: RecurringPayableRequest): Observable<RecurringPayable> {
    return this.http.post<RecurringPayable>(`${this.baseUrl}/contabilidad/recurring-payables`, body);
  }

  updateRecurringPayable(id: string, body: RecurringPayableRequest): Observable<RecurringPayable> {
    return this.http.put<RecurringPayable>(`${this.baseUrl}/contabilidad/recurring-payables/${id}`, body);
  }

  getStock(productId: string): Observable<StockResponse> {
    return this.http.get<StockResponse>(`${this.baseUrl}/stock/product/${productId}`);
  }

  getStockMovements(productId: string): Observable<StockMovement[]> {
    return this.http.get<StockMovement[]>(`${this.baseUrl}/stock/product/${productId}/movements`);
  }

  adjustStock(body: StockAdjustRequest): Observable<StockResponse> {
    return this.http.post<StockResponse>(`${this.baseUrl}/stock/adjust`, body);
  }

  recordPurchase(body: StockPurchaseRequest): Observable<StockResponse> {
    return this.http.post<StockResponse>(`${this.baseUrl}/stock/purchase`, body);
  }

  private toHttpParams(params: Record<string, string | string[]>): HttpParams {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.filter(Boolean).forEach((item) => {
          httpParams = httpParams.append(key, item);
        });
      } else if (value) {
        httpParams = httpParams.set(key, value);
      }
    });
    return httpParams;
  }
}
