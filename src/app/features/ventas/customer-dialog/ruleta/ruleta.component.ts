import { Component, Input, signal } from '@angular/core';
import { RafflePrizeType, RaffleResult } from '../../../../models';

interface Slice {
  type: RafflePrizeType;
  label: string;
  color: string;
  path: string;
  /** Ángulo (grados, en sentido horario desde arriba) del centro del sector. */
  mid: number;
}

const DEFINITIONS: { type: RafflePrizeType; label: string; color: string }[] = [
  { type: 'WELCOME', label: 'Bienvenida', color: '#ffd6a5' },
  { type: 'DISCOUNT_25', label: '25%', color: '#fad2e1' },
  { type: 'ALFAJOR', label: 'Alfajor', color: '#e2ece9' },
  { type: 'DISCOUNT_15', label: '15%', color: '#bee1e6' },
  { type: 'CANDLE', label: 'Vela', color: '#fde2e4' },
  { type: 'DISCOUNT_10', label: '10%', color: '#dfe7fd' },
  { type: 'SPARKLER', label: 'Bengala', color: '#e2ece9' },
  { type: 'DISCOUNT_4', label: '4%', color: '#cddafd' },
  { type: 'TOPPERS', label: 'Toppers', color: '#fde2e4' },
  { type: 'DISCOUNT_3', label: '3%', color: '#bee1e6' },
  { type: 'NO_PRIZE', label: 'Siga participando', color: '#f0efeb' },
  { type: 'DISCOUNT_20', label: '20%', color: '#dfe7fd' },
  { type: 'BIRTHDAY', label: 'Cumple 25%', color: '#ffd6a5' }
];

const CENTER = 100;
const RADIUS = 96;
const FULL_TURNS = 5;
export const SPIN_MS = 3600;

function polar(angle: number): { x: number; y: number } {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: CENTER + RADIUS * Math.cos(rad), y: CENTER + RADIUS * Math.sin(rad) };
}

const STEP = 360 / DEFINITIONS.length;

const SLICES: Slice[] = DEFINITIONS.map((def, i) => {
  const start = polar(i * STEP);
  const end = polar((i + 1) * STEP);
  return {
    ...def,
    mid: i * STEP + STEP / 2,
    path: `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y} Z`
  };
});

/** Rueda visual: al recibir el resultado gira y frena con el sector ganador bajo la flecha. */
@Component({
  selector: 'app-ruleta',
  standalone: true,
  template: `
    <div class="wheel-wrap">
      <div class="pointer" aria-hidden="true"></div>
      <svg viewBox="0 0 200 200" class="wheel" role="img" aria-label="Ruleta del sorteo"
        [style.transform]="'rotate(' + rotation() + 'deg)'" [style.transition-duration.ms]="spinMs">
        @for (slice of slices; track slice.type) {
          <path [attr.d]="slice.path" [attr.fill]="slice.color" stroke="#ffffff" stroke-width="1" />
          <text [attr.transform]="'rotate(' + (slice.mid - 90) + ' 100 100)'" x="188" y="103"
            text-anchor="end" [attr.font-size]="slice.label.length > 10 ? 7 : 9" font-weight="600" fill="#3a3a3a">{{ slice.label }}</text>
        }
        <circle cx="100" cy="100" r="9" fill="#ffffff" stroke="#bbbbbb" />
      </svg>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .wheel-wrap { position: relative; width: min(280px, 70vw); margin: 8px auto 4px; }
    .wheel {
      display: block; width: 100%; border-radius: 50%;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
      transition-property: transform; transition-timing-function: cubic-bezier(0.17, 0.67, 0.12, 1);
    }
    .pointer {
      position: absolute; top: -6px; left: 50%; transform: translateX(-50%); z-index: 1;
      width: 0; height: 0; border-left: 11px solid transparent; border-right: 11px solid transparent;
      border-top: 20px solid var(--danger-text, #c0392b); filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.3));
    }
    @media (prefers-reduced-motion: reduce) { .wheel { transition-duration: 1ms !important; } }
  `]
})
export class RuletaComponent {
  readonly slices = SLICES;
  readonly spinMs = SPIN_MS;
  readonly rotation = signal(0);

  @Input() set result(value: RaffleResult | null) {
    if (!value) return;
    const index = SLICES.findIndex(s => s.type === value.type);
    if (index < 0) return;
    // Un poco de azar dentro del sector para que no frene siempre en el centro exacto.
    const jitter = (Math.random() - 0.5) * (STEP - 8);
    this.rotation.set(360 * FULL_TURNS - SLICES[index].mid + jitter);
  }
}
