import { describe, expect, it } from 'vitest';
import { quote, type PricedTour } from './pricing.js';

const walk: PricedTour = { code: 'walk', slug: 'walk', hour: '10:00', priceUsd: 19, name: { es: 'Walking Tour', en: 'Walking Tour' } };
const tlaq: PricedTour = { code: 'tlaq', slug: 'tlaq', hour: '16:00', priceUsd: 44, name: { es: 'Tlaquepaque', en: 'Tlaquepaque' } };
const sum = (q: ReturnType<typeof quote>) => q.lines.reduce((a, l) => a + l.unitCents * l.qty, 0);

describe('quote', () => {
  it('un tour, solo adultos', () => {
    const q = quote({ tours: [walk], adults: 2, kids: 0, merch: [], ship: 'tour' });
    expect(q.totalUsd).toBe(38);
    expect(sum(q)).toBe(3800);
  });

  it('el día completo suma los tours y los niños pagan el 65 % del total del día (redondeado)', () => {
    const q = quote({ tours: [walk, tlaq], adults: 2, kids: 1, merch: [], ship: 'tour' });
    expect(q.adultsUsd).toBe(126); // (19+44) × 2
    expect(q.kidsUsd).toBe(41); // round(63 × 0.65)
    expect(q.totalUsd).toBe(167);
    expect(sum(q)).toBe(16700);
  });

  it('merch, kit y envío a domicilio', () => {
    const q = quote({ tours: [walk], adults: 1, kids: 0, merch: [{ id: 'kit', qty: 1 }, { id: 'tee', qty: 1, size: 'M' }], ship: 'home' });
    expect(q.merchUsd).toBe(80); // 56 + 24
    expect(q.shippingUsd).toBe(9);
    expect(q.totalUsd).toBe(19 + 80 + 9);
    expect(sum(q)).toBe(q.totalUsd * 100);
  });

  it('sin merch no hay envío aunque se pida a domicilio', () => {
    expect(quote({ tours: [walk], adults: 1, kids: 0, merch: [], ship: 'home' }).shippingUsd).toBe(0);
  });

  it('rechaza artículos desconocidos, tallas inválidas y repetidos', () => {
    const base = { tours: [walk], adults: 1, kids: 0, ship: 'tour' as const };
    expect(() => quote({ ...base, merch: [{ id: 'hack', qty: 1 }] })).toThrow();
    expect(() => quote({ ...base, merch: [{ id: 'tee', qty: 1 }] })).toThrow(); // falta talla
    expect(() => quote({ ...base, merch: [{ id: 'tee', qty: 1, size: 'XXL' }] })).toThrow();
    expect(() => quote({ ...base, merch: [{ id: 'umb', qty: 1 }, { id: 'umb', qty: 2 }] })).toThrow();
  });
});
