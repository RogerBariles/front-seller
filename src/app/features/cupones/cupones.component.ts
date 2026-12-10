import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../core/services/api.service';
import { Coupon, CouponStatus } from '../../models';

export const COUPON_STATUS_LABELS: Record<CouponStatus, string> = {
  VIGENTE: 'Vigente',
  PROGRAMADO: 'Programado',
  VENCIDO: 'Vencido',
  AGOTADO: 'Agotado',
  INACTIVO: 'Inactivo'
};

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Fecha final >= inicial. */
function dateRange(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startDate')?.value;
  const end = group.get('endDate')?.value;
  return start && end && end < start ? { dateRange: true } : null;
}

@Component({
  selector: 'app-cupones',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    MatTableModule
  ],
  templateUrl: './cupones.component.html',
  styleUrl: './cupones.component.scss'
})
export class CuponesComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private snack = inject(MatSnackBar);

  readonly statusLabels = COUPON_STATUS_LABELS;
  readonly displayedColumns = ['code', 'discount', 'validity', 'usage', 'status', 'actions'];

  coupons: Coupon[] = [];
  editing: Coupon | null = null;
  loading = false;

  form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\s*[A-Za-z0-9_-]{3,30}\s*$/)]],
    discountPercent: [10, [Validators.required, Validators.min(0.01), Validators.max(99.99)]],
    startDate: [todayIso(), Validators.required],
    endDate: [todayIso(), Validators.required],
    usageLimit: [100, [Validators.required, Validators.min(1)]],
    active: [true]
  }, { validators: dateRange });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getCoupons().subscribe({
      next: (coupons) => this.coupons = coupons,
      error: (err) => this.snack.open(err.error?.message || 'No se pudieron cargar los cupones', 'Cerrar', { duration: 4000 })
    });
  }

  edit(coupon: Coupon): void {
    this.editing = coupon;
    this.form.reset({
      code: coupon.code,
      discountPercent: coupon.discountPercent,
      startDate: coupon.startDate,
      endDate: coupon.endDate,
      usageLimit: coupon.usageLimit,
      active: coupon.active
    });
  }

  resetForm(): void {
    this.editing = null;
    this.form.reset({
      code: '',
      discountPercent: 10,
      startDate: todayIso(),
      endDate: todayIso(),
      usageLimit: 100,
      active: true
    });
  }

  statusLabel(coupon: Coupon): string {
    return COUPON_STATUS_LABELS[coupon.status] ?? coupon.status;
  }

  get minUsageLimit(): number {
    return Math.max(1, this.editing?.usedCount ?? 0);
  }

  save(): void {
    if (this.form.invalid || this.loading) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    if (this.editing && raw.usageLimit < this.editing.usedCount) {
      this.snack.open(`El límite no puede ser menor a los usos que ya tiene (${this.editing.usedCount})`, 'Cerrar', { duration: 4000 });
      return;
    }
    const body = { ...raw, code: raw.code.trim().toUpperCase() };
    this.loading = true;
    const request$ = this.editing ? this.api.updateCoupon(this.editing.id, body) : this.api.createCoupon(body);
    request$.subscribe({
      next: (saved) => {
        this.loading = false;
        this.snack.open(`Cupón ${saved.code} guardado`, 'Cerrar', { duration: 3000 });
        this.resetForm();
        this.load();
      },
      error: (err) => {
        this.loading = false;
        this.snack.open(err.error?.message || 'No se pudo guardar el cupón', 'Cerrar', { duration: 4000 });
      }
    });
  }
}
