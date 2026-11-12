/**
 * Catálogo de merch y reglas de precio. Es la fuente de verdad del servidor:
 * el navegador solo envía ids y cantidades, nunca precios (espejo del catálogo de la plantilla).
 */
export interface MerchItem { id: string; name: { es: string; en: string }; priceUsd: number; sizes?: string[] }

export const MERCH: MerchItem[] = [
  { id: 'umb', name: { es: 'Paraguas amarillo Camina', en: 'Camina yellow umbrella' }, priceUsd: 28 },
  { id: 'tee', name: { es: 'Playera Camina GDL', en: 'Camina GDL tee' }, priceUsd: 24, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'tote', name: { es: 'Tote bag Jalisco', en: 'Jalisco tote bag' }, priceUsd: 15 },
  { id: 'shot', name: { es: 'Set de caballitos tequileros', en: 'Tequila shot glass set' }, priceUsd: 22 },
  { id: 'mask', name: { es: 'Máscara de luchador', en: 'Lucha libre mask' }, priceUsd: 18 },
  { id: 'cant', name: { es: 'Cantarito de barro', en: 'Clay cantarito cup' }, priceUsd: 12 },
  { id: 'post', name: { es: 'Postales ilustradas GDL (6)', en: 'Illustrated GDL postcards (6)' }, priceUsd: 8 },
];

/** Kit Tapatío (paraguas + playera + tote) con 15 % de descuento. */
export const KIT = { id: 'kit', name: { es: 'Kit Tapatío', en: 'Tapatío kit' }, priceUsd: 56 };
/** Envío a domicilio (solo si hay merch y se elige «home»). */
export const SHIPPING_HOME_USD = 9;
/** Tarifa de niños (6–12): 65 % del total del día por adulto, redondeado. */
export const KIDS_RATE = 0.65;
