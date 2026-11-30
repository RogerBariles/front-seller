import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

export interface WriteOffDialogData {
  items: { name: string; quantity: number }[];
}

/** Confirma la baja de los productos del carrito (se tiran) y pide el motivo. Devuelve el motivo. */
@Component({
  selector: 'app-write-off-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Dar de baja productos</h2>
    <mat-dialog-content>
      <div class="alert warning">
        <mat-icon>delete_forever</mat-icon>
        <span class="alert-body">
          Se descuenta del stock y se registra como <strong>venta negativa a precio de costo</strong>.
          No mueve la caja.
        </span>
      </div>
      <ul class="items">
        @for (item of data.items; track $index) {
          <li><span>{{ item.name }}</span><strong>× {{ item.quantity }}</strong></li>
        }
      </ul>
      <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
        <mat-label>Motivo</mat-label>
        <textarea matInput rows="2" maxlength="500" [formControl]="reason"
          placeholder="Ej: vencido, se cayó, mal estado..." cdkFocusInitial></textarea>
        @if (reason.touched && reason.invalid) {
          <mat-error>Indicá el motivo de la baja</mat-error>
        }
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button color="warn" type="button" (click)="confirm()">
        <mat-icon>delete_forever</mat-icon> Dar de baja
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .items { list-style: none; margin: 0 0 16px; padding: 0; }
    .items li {
      display: flex; justify-content: space-between; gap: 12px;
      padding: 8px 0; border-bottom: 1px solid var(--border);
    }
    .items li:last-child { border-bottom: 0; }
  `]
})
export class WriteOffDialogComponent {
  readonly data = inject<WriteOffDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<WriteOffDialogComponent, string>);

  readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)]
  });

  confirm(): void {
    this.reason.markAsTouched();
    if (this.reason.invalid) return;
    this.ref.close(this.reason.value.trim());
  }
}
