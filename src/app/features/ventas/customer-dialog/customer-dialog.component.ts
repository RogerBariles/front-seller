import { DatePipe } from '@angular/common';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ApiService } from '../../../core/services/api.service';
import { ACCUMULABLE_RAFFLE_PRIZES, Customer, CustomerDialogResult, RaffleResult } from '../../../models';
import { RuletaComponent, SPIN_MS } from './ruleta/ruleta.component';

/** Al menos uno de WhatsApp o mail. */
function contactRequired(group: AbstractControl): ValidationErrors | null {
  const whatsapp = (group.get('whatsapp')?.value ?? '').trim();
  const email = (group.get('email')?.value ?? '').trim();
  return whatsapp || email ? null : { contactRequired: true };
}

/**
 * Busca un cliente por DNI (mínimo 8 dígitos). Si no existe, permite darlo de alta.
 * Al asociarlo corre el sorteo (ruleta) y se cierra devolviendo el cliente con su resultado,
 * o undefined si se cancela.
 */
@Component({
  selector: 'app-customer-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatIconModule, RuletaComponent],
  template: `
    <h2 mat-dialog-title>{{ stage() === 'search' ? 'Asociar cliente' : 'Sorteo' }}</h2>
    <mat-dialog-content>
      @if (stage() === 'raffle') {
        <div class="raffle-stage">
          <p class="muted raffle-customer">{{ associated()?.fullName }}</p>
          <app-ruleta [result]="raffle()" />
          @if (rollError()) {
            <div class="alert danger"><mat-icon>error_outline</mat-icon><span class="alert-body">{{ rollError() }}</span></div>
          } @else if (revealed()) {
            @if (raffle(); as r) {
              <div class="raffle-result" [class.win]="isWin(r)">
                <strong>{{ r.label }}</strong>
                @if (r.discountPercent) {
                  <span class="muted">{{ accumulable(r) ? 'Se suma a los demás descuentos.' : 'No se acumula con otros descuentos.' }}</span>
                } @else if (isPhysicalPrize(r)) {
                  <span class="muted">Entregáselo al cliente.</span>
                }
              </div>
            }
          } @else {
            <p class="muted raffle-wait">Sorteando...</p>
          }
        </div>
      } @else {
      <form class="search-row" (submit)="$event.preventDefault(); search()">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>DNI</mat-label>
          <mat-icon matPrefix>badge</mat-icon>
          <input matInput inputmode="numeric" autocomplete="off" maxlength="15" cdkFocusInitial
            [formControl]="dniSearch" (input)="onDniInput()" placeholder="Mínimo 8 dígitos" />
        </mat-form-field>
        <button mat-flat-button color="primary" type="submit" [disabled]="!canSearch() || searching()">
          <mat-icon>search</mat-icon> Buscar
        </button>
      </form>

      @if (error()) {
        <div class="alert danger"><mat-icon>error_outline</mat-icon><span class="alert-body">{{ error() }}</span></div>
      }

      @if (found(); as c) {
        <div class="customer-card">
          <mat-icon>person</mat-icon>
          <div>
            <strong>{{ c.fullName }}</strong>
            <span class="muted">DNI {{ c.dni }} · Nac. {{ c.birthDate | date:'dd/MM/yyyy' }}</span>
            <span class="muted">
              @if (c.whatsapp) { WhatsApp {{ c.whatsapp }} }
              @if (c.whatsapp && c.email) { · }
              @if (c.email) { {{ c.email }} }
            </span>
          </div>
        </div>
      }

      @if (notFound()) {
        <div class="alert info"><mat-icon>person_add</mat-icon><span class="alert-body">No hay un cliente con ese DNI. Completá los datos para darlo de alta.</span></div>
        <form [formGroup]="form" class="new-customer">
          <mat-form-field appearance="outline" class="span-2">
            <mat-label>Nombre completo</mat-label>
            <input matInput formControlName="fullName" maxlength="160" />
            <mat-error>Obligatorio</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>DNI</mat-label>
            <input matInput formControlName="dni" inputmode="numeric" maxlength="15" />
            <mat-error>Mínimo 8 dígitos, solo números</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Fecha de nacimiento</mat-label>
            <input matInput type="date" formControlName="birthDate" [max]="today" />
            <mat-error>Obligatoria</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>WhatsApp</mat-label>
            <input matInput formControlName="whatsapp" inputmode="tel" maxlength="30" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Mail</mat-label>
            <input matInput type="email" formControlName="email" maxlength="180" />
            <mat-error>Mail inválido</mat-error>
          </mat-form-field>
          @if (form.hasError('contactRequired') && (form.touched || submitted())) {
            <p class="contact-error span-2"><mat-icon>error_outline</mat-icon> Completá el WhatsApp o el mail (al menos uno).</p>
          }
        </form>
      }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      @if (stage() === 'raffle') {
        @if (rollError()) {
          <button mat-button (click)="finish()">Continuar sin sorteo</button>
          <button mat-flat-button color="primary" (click)="roll()">
            <mat-icon>refresh</mat-icon> Reintentar
          </button>
        } @else {
          @if (revealed() && canSkip()) {
            <button mat-button (click)="skip()">Omitir sorteo</button>
          }
          <button mat-flat-button color="primary" [disabled]="!revealed()" (click)="finish()">
            <mat-icon>check</mat-icon> Continuar
          </button>
        }
      } @else {
        @if (found()) {
          <button mat-flat-button color="primary" (click)="associate(found()!)">
            <mat-icon>link</mat-icon> Asociar a la venta
          </button>
        }
        @if (notFound()) {
          <button mat-flat-button color="primary" [disabled]="saving()" (click)="save()">
            <mat-icon>save</mat-icon> Guardar y asociar
          </button>
        }
      }
    </mat-dialog-actions>
  `,
  styles: [`
    .search-row { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; }
    .search-row mat-form-field { flex: 1; }
    .customer-card {
      display: flex; gap: 12px; align-items: flex-start; padding: 14px; border-radius: 12px;
      border: 1px solid var(--border); background: var(--primary-soft, transparent);
    }
    .customer-card mat-icon { color: var(--primary); }
    .customer-card div { display: flex; flex-direction: column; gap: 2px; }
    .new-customer { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; margin-top: 12px; }
    .span-2 { grid-column: span 2; }
    .contact-error { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--danger-text); font-size: 13px; }
    .contact-error mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .alert { margin-bottom: 8px; }
    .raffle-stage { text-align: center; }
    .raffle-customer { margin: 0 0 4px; }
    .raffle-result { display: flex; flex-direction: column; gap: 2px; margin-top: 12px; font-size: 18px; }
    .raffle-result.win strong { color: var(--success-text, inherit); }
    .raffle-wait { margin-top: 12px; }
    @media (max-width: 599px) {
      .new-customer { grid-template-columns: 1fr; }
      .span-2 { grid-column: auto; }
    }
  `]
})
export class CustomerDialogComponent implements OnDestroy {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private ref = inject(MatDialogRef<CustomerDialogComponent, CustomerDialogResult>);
  private revealTimer?: ReturnType<typeof setTimeout>;

  readonly stage = signal<'search' | 'raffle'>('search');
  readonly associated = signal<Customer | null>(null);
  readonly raffle = signal<RaffleResult | null>(null);
  readonly rollError = signal('');
  /** true cuando la ruleta terminó de girar y se puede mostrar el premio. */
  readonly revealed = signal(false);

  readonly today = new Date().toISOString().slice(0, 10);
  readonly dniSearch = this.fb.nonNullable.control('');

  readonly searching = signal(false);
  readonly saving = signal(false);
  readonly submitted = signal(false);
  readonly found = signal<Customer | null>(null);
  readonly notFound = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(160)]],
    dni: ['', [Validators.required, Validators.pattern(/^\d{8,15}$/)]],
    birthDate: ['', Validators.required],
    whatsapp: [''],
    email: ['', Validators.email]
  }, { validators: contactRequired });

  canSearch(): boolean {
    return this.digits(this.dniSearch.value).length >= 8;
  }

  /** Deja solo números y limpia el resultado anterior al cambiar el DNI. */
  onDniInput(): void {
    const digits = this.digits(this.dniSearch.value);
    if (digits !== this.dniSearch.value) this.dniSearch.setValue(digits);
    this.found.set(null);
    this.notFound.set(false);
    this.error.set('');
  }

  search(): void {
    if (!this.canSearch() || this.searching()) return;
    const dni = this.digits(this.dniSearch.value);
    this.searching.set(true);
    this.error.set('');
    this.api.findCustomerByDni(dni).subscribe({
      next: (customer) => {
        this.searching.set(false);
        this.found.set(customer);
        this.notFound.set(!customer);
        if (!customer) {
          this.submitted.set(false);
          this.form.reset({ fullName: '', dni, birthDate: '', whatsapp: '', email: '' });
        }
      },
      error: (err) => {
        this.searching.set(false);
        this.error.set(err.error?.message || 'No se pudo buscar el cliente');
      }
    });
  }

  save(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set('');
    this.api.createCustomer({
      fullName: v.fullName.trim(),
      dni: v.dni,
      birthDate: v.birthDate,
      whatsapp: v.whatsapp.trim() || undefined,
      email: v.email.trim() || undefined
    }).subscribe({
      next: (customer) => {
        this.saving.set(false);
        this.associate(customer);
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(err.error?.message || 'No se pudo guardar el cliente');
      }
    });
  }

  /** Pasa a la etapa del sorteo: el cliente se devuelve recién al continuar. */
  associate(customer: Customer): void {
    this.associated.set(customer);
    this.stage.set('raffle');
    this.roll();
  }

  roll(): void {
    const customer = this.associated();
    if (!customer) return;
    clearTimeout(this.revealTimer);
    this.rollError.set('');
    this.raffle.set(null);
    this.revealed.set(false);
    this.api.rollRaffle(customer.id).subscribe({
      next: (result) => {
        this.raffle.set(result);
        this.revealTimer = setTimeout(() => this.revealed.set(true), SPIN_MS + 200);
      },
      error: (err) => this.rollError.set(err.error?.message || 'No se pudo hacer el sorteo')
    });
  }

  finish(): void {
    const customer = this.associated();
    if (!customer) return;
    this.ref.close({ customer, raffleResult: this.raffle() ?? { type: 'NO_PRIZE', label: '' } });
  }

  /** Asocia el cliente sin que valga el premio ganado. */
  skip(): void {
    const customer = this.associated();
    if (!customer) return;
    this.ref.close({ customer, raffleResult: { type: 'NO_PRIZE', label: '' } });
  }

  /** La bienvenida no es del sorteo (la define el cliente nuevo), así que no se omite desde acá. */
  canSkip(): boolean {
    const type = this.raffle()?.type;
    return !!type && type !== 'NO_PRIZE' && type !== 'WELCOME';
  }

  accumulable(result: RaffleResult): boolean {
    return ACCUMULABLE_RAFFLE_PRIZES.includes(result.type);
  }

  isPhysicalPrize(result: RaffleResult): boolean {
    return ['ALFAJOR', 'CANDLE', 'SPARKLER', 'TOPPERS'].includes(result.type);
  }

  isWin(result: RaffleResult): boolean {
    return result.type !== 'NO_PRIZE';
  }

  ngOnDestroy(): void {
    clearTimeout(this.revealTimer);
  }

  private digits(value: string): string {
    return (value ?? '').replace(/\D/g, '');
  }
}
