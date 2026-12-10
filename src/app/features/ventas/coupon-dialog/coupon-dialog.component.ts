import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ApiService } from '../../../core/services/api.service';
import { Coupon } from '../../../models';

/** Pide el código y lo valida; devuelve el cupón si se puede canjear hoy. */
@Component({
  selector: 'app-coupon-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Canjear cupón</h2>
    <form (submit)="$event.preventDefault(); apply()">
      <mat-dialog-content>
        <p class="hint">El cupón se aplica sobre el total y reemplaza los demás descuentos de la venta.</p>
        <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
          <mat-label>Código del cupón</mat-label>
          <mat-icon matPrefix class="prefix-icon">confirmation_number</mat-icon>
          <input matInput [formControl]="code" autocomplete="off" maxlength="30" class="code-input" cdkFocusInitial />
        </mat-form-field>
        @if (error) {
          <p class="error"><mat-icon>error_outline</mat-icon>{{ error }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button color="primary" type="submit" [disabled]="loading || code.invalid">
          <mat-icon>{{ loading ? 'hourglass_top' : 'redeem' }}</mat-icon> Aplicar
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [`
    .hint { margin: 0 0 12px; color: var(--muted); font-size: 13px; }
    .code-input { text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }
    .error { display: flex; align-items: center; gap: 6px; margin: 8px 0 0; color: var(--danger-text); font-size: 13px; }
    .error mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `]
})
export class CouponDialogComponent {
  private api = inject(ApiService);
  private ref = inject(MatDialogRef<CouponDialogComponent, Coupon>);

  readonly code = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] });
  loading = false;
  error = '';

  apply(): void {
    if (this.code.invalid || this.loading) return;
    this.loading = true;
    this.error = '';
    this.api.validateCoupon(this.code.value.trim()).subscribe({
      next: (coupon) => {
        this.loading = false;
        this.ref.close(coupon);
      },
      error: (err) => {
        this.loading = false;
        this.error = err.error?.message || 'No se pudo validar el cupón';
      }
    });
  }
}
