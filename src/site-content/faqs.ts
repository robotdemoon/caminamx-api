import { BadRequestException } from '@nestjs/common';

export interface FaqItem {
  /** Categoría: 1 Reservas · 2 El tour · 3 Pagos · 4 Viajar a GDL */
  c: number;
  q: { es: string; en: string };
  a: { es: string; en: string };
  cta?: { es: string; en: string };
  href?: string;
}

const str = (v: unknown, max: number): string => (typeof v === 'string' && v.length <= max ? v : '');
const loc = (v: unknown, max: number) => {
  const o = (v ?? {}) as Record<string, unknown>;
  return { es: str(o.es, max).trim(), en: str(o.en, max).trim() };
};

/** Valida y limpia la lista de preguntas frecuentes que llega del panel. */
export function normalizeFaqs(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw) || raw.length > 60) throw new BadRequestException('Lista de preguntas inválida (máximo 60)');
  const out: FaqItem[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const q = loc(r?.q, 300), a = loc(r?.a, 2000);
    if (!q.es || !a.es) throw new BadRequestException('Cada pregunta necesita pregunta y respuesta en español');
    const c = Number(r.c);
    const item: FaqItem = { c: Number.isInteger(c) && c >= 1 && c <= 4 ? c : 1, q: { es: q.es, en: q.en || q.es }, a: { es: a.es, en: a.en || a.es } };
    const cta = loc(r.cta, 60);
    if (cta.es) {
      item.cta = { es: cta.es, en: cta.en || cta.es };
      // Solo anclas internas del sitio (#dia) o rutas propias: nunca enlaces externos arbitrarios
      const href = str(r.href, 80);
      item.href = /^(#[\w-]+|\/[\w\-/#]*)$/.test(href) ? href : '#dia';
    }
    out.push(item);
  }
  return out;
}
