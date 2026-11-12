import { describe, expect, it } from 'vitest';
import { normalizeFaqs } from './faqs.js';

describe('normalizeFaqs', () => {
  it('limpia, completa el inglés con el español y restringe los enlaces', () => {
    const [f] = normalizeFaqs([{ c: 9, q: { es: ' ¿Hola? ' }, a: { es: 'Sí' }, cta: { es: 'Ir' }, href: 'https://malo.example' }]);
    expect(f).toEqual({ c: 1, q: { es: '¿Hola?', en: '¿Hola?' }, a: { es: 'Sí', en: 'Sí' }, cta: { es: 'Ir', en: 'Ir' }, href: '#dia' });
    expect(normalizeFaqs([{ c: 2, q: { es: 'q' }, a: { es: 'a' }, cta: { es: 'x' }, href: '/es/tours' }])[0].href).toBe('/es/tours');
  });
  it('rechaza listas inválidas o preguntas sin respuesta', () => {
    expect(() => normalizeFaqs('no')).toThrow();
    expect(() => normalizeFaqs([{ q: { es: 'solo pregunta' }, a: { es: '' } }])).toThrow();
  });
});
