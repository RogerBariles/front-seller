import { RaffleResult, activeRafflePrize, isExclusiveRaffle } from './index';

const prize = (type: RaffleResult['type'], discountPercent?: number): RaffleResult =>
  ({ type, label: type, discountPercent });

describe('premios del sorteo', () => {
  it('aplica solo premios con descuento y sin bloqueos', () => {
    expect(activeRafflePrize(prize('DISCOUNT_15', 15), false)?.type).toBe('DISCOUNT_15');
    expect(activeRafflePrize(prize('DISCOUNT_15', 15), true)).toBeNull();
    expect(activeRafflePrize(prize('CANDLE'), false)).toBeNull();
    expect(activeRafflePrize(prize('NO_PRIZE'), false)).toBeNull();
    expect(activeRafflePrize(null, false)).toBeNull();
  });

  it('la bienvenida tiene su propio circuito', () => {
    expect(activeRafflePrize(prize('WELCOME', 5), false)).toBeNull();
  });

  it('solo 3% y 4% se acumulan; cumpleaños y 10% a 25% reemplazan otros descuentos', () => {
    expect(isExclusiveRaffle(prize('DISCOUNT_3', 3))).toBeFalse();
    expect(isExclusiveRaffle(prize('DISCOUNT_4', 4))).toBeFalse();
    for (const type of ['BIRTHDAY', 'DISCOUNT_10', 'DISCOUNT_15', 'DISCOUNT_20', 'DISCOUNT_25'] as const) {
      expect(isExclusiveRaffle(prize(type, 10))).toBeTrue();
    }
    expect(isExclusiveRaffle(null)).toBeFalse();
  });
});
