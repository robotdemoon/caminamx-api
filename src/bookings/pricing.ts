import { BadRequestException } from '@nestjs/common';
import { KIDS_RATE, KIT, MERCH, SHIPPING_HOME_USD } from './merch.catalog.js';

export interface PricedTour { code: string; slug: string; hour: string; priceUsd: number; name: { es: string; en: string } }
export interface MerchRequest { id: string; qty: number; size?: string }
export interface QuoteInput { tours: PricedTour[]; adults: number; kids: number; merch: MerchRequest[]; ship: 'tour' | 'home' }

export interface Quote {
  adultsUsd: number; kidsUsd: number; merchUsd: number; shippingUsd: number; totalUsd: number;
  merchLines: { id: string; name: { es: string; en: string }; size?: string; qty: number; unitUsd: number }[];
  /** Líneas para Stripe Checkout (importes en centavos). La suma coincide siempre con totalUsd. */
  lines: { name: { es: string; en: string }; unitCents: number; qty: number }[];
}

/** Calcula el total en el servidor con las mismas reglas que la plantilla (precio del día × adultos; niños al 65 %). */
export function quote({ tours, adults, kids, merch, ship }: QuoteInput): Quote {
  const dayTotal = tours.reduce((a, t) => a + t.priceUsd, 0);
  const kidUnit = Math.round(dayTotal * KIDS_RATE);

  const lines: Quote['lines'] = [];
  for (const t of tours) lines.push({ name: { es: `${t.name.es} · adulto`, en: `${t.name.en} · adult` }, unitCents: Math.round(t.priceUsd * 100), qty: adults });
  if (kids > 0) {
    const label = tours.map((t) => t.name);
    lines.push({
      name: { es: `Niños 6–12 · ${label.map((n) => n.es).join(' + ')}`, en: `Children 6–12 · ${label.map((n) => n.en).join(' + ')}` },
      unitCents: kidUnit * 100,
      qty: kids,
    });
  }

  // Merch: se une por id+talla; el kit tiene su propio precio.
  const merchLines: Quote['merchLines'] = [];
  const seen = new Set<string>();
  for (const m of merch) {
    const key = `${m.id}:${m.size ?? ''}`;
    if (seen.has(key)) throw new BadRequestException(`Artículo repetido: ${m.id}`);
    seen.add(key);
    if (m.id === KIT.id) {
      merchLines.push({ id: KIT.id, name: KIT.name, qty: m.qty, unitUsd: KIT.priceUsd });
      continue;
    }
    const item = MERCH.find((x) => x.id === m.id);
    if (!item) throw new BadRequestException(`Artículo desconocido: ${m.id}`);
    if (item.sizes && !(m.size && item.sizes.includes(m.size))) throw new BadRequestException(`Talla inválida para ${m.id}`);
    merchLines.push({ id: item.id, name: item.name, size: m.size, qty: m.qty, unitUsd: item.priceUsd });
  }
  for (const m of merchLines) {
    lines.push({
      name: { es: m.name.es + (m.size ? ` (${m.size})` : ''), en: m.name.en + (m.size ? ` (${m.size})` : '') },
      unitCents: m.unitUsd * 100,
      qty: m.qty,
    });
  }

  const adultsUsd = dayTotal * adults;
  const kidsUsd = kidUnit * kids;
  const merchUsd = merchLines.reduce((a, m) => a + m.unitUsd * m.qty, 0);
  const shippingUsd = merchLines.length > 0 && ship === 'home' ? SHIPPING_HOME_USD : 0;
  if (shippingUsd) lines.push({ name: { es: 'Envío a domicilio', en: 'Home delivery' }, unitCents: shippingUsd * 100, qty: 1 });

  return { adultsUsd, kidsUsd, merchUsd, shippingUsd, totalUsd: adultsUsd + kidsUsd + merchUsd + shippingUsd, merchLines, lines };
}
