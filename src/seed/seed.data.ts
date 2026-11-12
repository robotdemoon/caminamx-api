const IK = 'https://ik.imagekit.io/2eoojt9yw/wp-content/uploads';
type L = { es: string; en: string };
import { blogTemplate } from './blog.template.js';
const l = (es: string, en: string): L => ({ es, en });

const defaultItinerary = [
  { time: '+0:00', text: l('Encuentro en el punto de salida', 'Meet at the starting point') },
  { time: '+0:15', text: l('Primera parada y contexto histórico', 'First stop and historical context') },
  { time: '+1:00', text: l('Recorrido por los lugares clave', 'Walk through the key places') },
  { time: '+1:45', text: l('Degustación o parada final', 'Tasting or final stop') },
];
const tequilaItinerary = [
  { time: '8:00', text: l('Pickup en tu hotel', 'Hotel pickup') },
  { time: '9:00', text: l('Atanasio: demostración de jimador, desayuno y cata en los campos de agave', 'Atanasio: jimador demonstration, breakfast and tasting in the agave fields') },
  { time: '11:00', text: l('Destilería Tequileño: recorrido y cata experta', 'Tequileño Distillery: tour and expert tasting') },
  { time: '13:30', text: l('Comida de tres tiempos en Casa Salles', '3-course lunch at Casa Salles') },
  { time: '15:30', text: l('Salida de Tequila', 'Depart Tequila') },
  { time: '17:00', text: l('Regreso al hotel', 'Back at the hotel') },
];
const excludes = { es: ['Propinas', 'Gastos personales', 'Bebidas adicionales'], en: ['Gratuities', 'Personal expenses', 'Additional drinks'] };

export const tours = [
  { slug: 'guadalajara-walking-tour', code: 'walk', slot: 1, hour: '10:00', duration: '2 h', maxGroup: 20, priceUsd: 19, image: `${IK}/2025/09/image000121_9939ebce1_ede894-820x520.jpg`,
    name: l('Guadalajara Walking Tour', 'Guadalajara Walking Tour'), place: l('Centro Histórico', 'Historic Center'),
    description: l('Catedral, Hospicio Cabañas, murales de Orozco y las historias que no cuentan las placas.', 'Cathedral, Hospicio Cabañas, Orozco murals and the stories the plaques leave out.'),
    meetingPoint: l('Plaza de Armas, frente a Palacio de Gobierno. Busca el paraguas amarillo.', 'Plaza de Armas, in front of Palacio de Gobierno. Look for the yellow umbrella.'),
    includes: { es: ['Guía certificado bilingüe', 'Catedral, Teatro Degollado y Hospicio Cabañas', 'Degustación de dulces típicos'], en: ['Certified bilingual guide', 'Cathedral, Teatro Degollado and Hospicio Cabañas', 'Tasting of traditional sweets'] },
    itinerary: defaultItinerary, relatedSlugs: ['tlaquepaque-pueblo-magico', 'arquitectura-y-cerveza'] },
  { slug: 'tlaquepaque-pueblo-magico', code: 'tlaq', slot: 2, hour: '16:00', duration: '2 h', maxGroup: 20, priceUsd: 44, image: `${IK}/2025/10/1_vxljxl_6028a5-820x520.jpg`,
    name: l('Tlaquepaque, Pueblo Mágico', 'Tlaquepaque, Magical Town'), place: l('Tlaquepaque', 'Tlaquepaque'),
    description: l('Talleres de artesanos, El Parián y mariachi al aire libre.', 'Artisan workshops, El Parián and open-air mariachi.'),
    meetingPoint: l('Jardín Hidalgo, Tlaquepaque.', 'Jardín Hidalgo, Tlaquepaque.'),
    includes: { es: ['Guía certificado', 'Visita a talleres de artesanos', 'Cantarito en El Parián'], en: ['Certified guide', 'Artisan workshop visits', 'A cantarito at El Parián'] },
    itinerary: defaultItinerary, relatedSlugs: ['guadalajara-walking-tour'] },
  { slug: 'arquitectura-y-cerveza', code: 'arch', slot: 2, hour: '17:00', duration: '3 h', maxGroup: 20, priceUsd: 39, image: `${IK}/2025/10/1_lv98gg_fda097-820x520.jpg`,
    name: l('Arquitectura & Cerveza', 'Architecture & Beer'), place: l('Colonia Americana', 'Colonia Americana'),
    description: l('Casonas porfirianas y cerveza artesanal en el barrio más cool del mundo.', 'Porfirian mansions and craft beer in the coolest neighborhood in the world.'),
    meetingPoint: l('Templo Expiatorio, Colonia Americana.', 'Templo Expiatorio, Colonia Americana.'),
    includes: { es: ['Guía especializado en arquitectura', 'Tres cervezas artesanales', 'Casonas porfirianas y art déco'], en: ['Architecture specialist guide', 'Three craft beers', 'Porfirian mansions and art déco'] },
    itinerary: defaultItinerary, relatedSlugs: ['guadalajara-walking-tour'] },
  { slug: 'vamos-a-las-luchas', code: 'lucha', slot: 3, hour: '20:30', duration: '3 h', maxGroup: 20, priceUsd: 57, image: `${IK}/2025/10/1_ai5xmw_e2455f-820x520.jpg`,
    name: l('¡Vamos a las luchas!', "Let's go to the Wrestlings!"), place: l('Arena Coliseo', 'Arena Coliseo'),
    description: l('Máscaras, tacos y una noche de lucha libre en primera fila.', 'Masks, tacos and a front-row night of lucha libre.'),
    meetingPoint: l('Plaza de las 9 Esquinas.', 'Plaza de las 9 Esquinas.'),
    includes: { es: ['Boleto de lucha libre', 'Máscara de recuerdo', 'Tacos y bebida antes de la función'], en: ['Lucha libre ticket', 'Souvenir mask', 'Tacos and a drink before the show'] },
    itinerary: defaultItinerary, relatedSlugs: ['cantinas-y-fiesta-mexicana'] },
  { slug: 'cantinas-y-fiesta-mexicana', code: 'pubs', slot: 3, hour: '20:00', duration: '2.5 h', maxGroup: 20, priceUsd: 33, image: `${IK}/2025/10/1_l669rq_08cc6f-820x520.jpg`,
    name: l('Cantinas y fiesta mexicana', 'Mexican Pubs & Fiesta'), place: l('Mexicaltzingo', 'Mexicaltzingo'),
    description: l('Tres cantinas históricas, botanas y música en vivo.', 'Three historic cantinas, snacks and live music.'),
    meetingPoint: l('Jardín Mexicaltzingo.', 'Jardín Mexicaltzingo.'),
    includes: { es: ['Tres cantinas históricas', 'Botanas y una bebida por cantina', 'Guía tapatío con muy buen humor'], en: ['Three historic cantinas', 'Snacks and one drink per cantina', 'A Tapatío guide with great humor'] },
    itinerary: defaultItinerary, relatedSlugs: ['vamos-a-las-luchas'] },
  { slug: 'tequila-full-experience', code: 'teq', slot: 4, hour: '8:00', duration: '7 h', maxGroup: 13, priceUsd: 183, image: `${IK}/2025/10/1_myu2b3_82d32d-820x520.jpg`,
    name: l('Tequila Full Experience', 'Tequila Full Experience'), place: l('Tequila, Jal.', 'Tequila, Jal.'),
    description: l('Campos de agave, dos destilerías, cata experta y comida en Casa Salles.', 'Agave fields, two distilleries, expert tasting and lunch at Casa Salles.'),
    meetingPoint: l('Pickup en tu hotel a las 8:00 (zona metropolitana).', 'Hotel pickup at 8:00am (metro area).'),
    includes: { es: ['Transporte privado ida y vuelta', 'Dos destilerías con catas', 'Desayuno en el agave y comida en Casa Salles'], en: ['Private round-trip transport', 'Two distilleries with tastings', 'Breakfast in the agave and lunch at Casa Salles'] },
    itinerary: tequilaItinerary, relatedSlugs: ['guadalajara-walking-tour'] },
].map((t, i) => ({ ...t, excludes, published: true, order: i }));

const BODY_ES = 'Este es un texto de ejemplo para la plantilla de artículo. El contenido real lo escribirán las guías desde el panel de administración.';
const BODY_EN = 'This is sample text for the article template. The real content will be written by the guides from the admin panel.';

/** Artículos de la plantilla de blog (Blog Templates). Se siembran desde blog.template.ts (generado). */
const blogSlugs = ['ser-emprendedor-en-mexico', 'la-leyenda-de-la-torta-ahogada', 'guia-local-del-mundial-guadalajara', 'lo-que-tienes-que-saber-antes-de-venir', 'martes-de-luchas', 'como-llegar-a-tequila-desde-guadalajara'];
const blogDates = ['2026-04-24', '2026-04-05', '2026-03-27', '2026-03-12', '2026-02-20', '2026-02-02'];
export const posts = (blogTemplate.meta as Array<{ tpl: number; cat: string; title: string; ex: string; meta: string; img: string }>).map((m, i) => {
  const [author, mins] = m.meta.split('·').map((x) => x.trim());
  const d = new Date(`${blogDates[i]}T12:00:00Z`);
  return {
    slug: blogSlugs[i], category: m.cat, layout: m.tpl, featured: i === 0, published: true, publishedAt: d, editedAt: d,
    title: l(m.title, m.title), excerpt: l(m.ex, m.ex), author, readMinutes: parseInt(mins, 10) || 5,
    image: m.img, content: { txt: blogTemplate.txt[String(m.tpl)] ?? {}, ...blogTemplate.arrays }, contentEn: {},
  };
});
/** Artículos de ejemplo anteriores: se despublican (no se borran). */
export const legacyPostSlugs = ['tequila-el-pueblo-guia-completa', 'como-llegar-a-tequila', 'murales-de-orozco', 'que-comer-en-guadalajara', 'itinerario-3-dias'];

export const reviews = [
  { text: l('Vimos Guadalajara con ojos de tapatío, no de turista.', "We saw Guadalajara through local eyes, not a tourist's."), author: 'Mariana, CDMX', source: 'google', tourSlugs: [] as string[] },
  { text: l('La cata con el maestro destilador fue lo mejor de nuestro viaje.', 'The tasting with the master distiller was the high point of our trip.'), author: 'James, Austin', source: 'tripadvisor', tourSlugs: ['tequila-full-experience'] },
  { text: l('Puntuales, impecables y con muy buen humor.', 'Punctual, flawless and great humor.'), author: 'Sofía, Monterrey', source: 'viator', tourSlugs: [] as string[] },
  { text: l('Georgia conoce cada patio escondido de la ciudad.', 'Georgia knows every hidden courtyard in the city.'), author: 'Claire, London', source: 'google', tourSlugs: ['guadalajara-walking-tour'] },
] as const;

// Guías (equipo actual de la plantilla de Camina OS). Sin correo ni teléfono a propósito: los datos de contacto
// reales se capturan en Camina OS; un guía sin correo no recibe avisos (nunca se escribe a direcciones inventadas).
const TI = 'https://ik.imagekit.io/2eoojt9yw/wp-content/uploads';
export const guides = [
  { code: 'val', name: 'Valeria', status: 'owner', sinceYear: 2018, languages: ['ES', 'EN'], skills: ['Tequila', 'Centro', 'Grupos DMC'], ratePerTour: 0, photo: `${TI}/2021/09/VALERIA-500x500.jpg` },
  { code: 'nay', name: 'Nayeli', status: 'active', sinceYear: 2019, languages: ['ES', 'EN'], skills: ['Centro', 'Tlaquepaque', 'Cantinas'], ratePerTour: 35, photo: `${TI}/2021/09/NAYELI-500x500.jpg` },
  { code: 'geo', name: 'Georgia', status: 'active', sinceYear: 2021, languages: ['EN', 'ES'], skills: ['Centro', 'Americana', 'Luchas'], ratePerTour: 40, photo: `${TI}/2026/05/IMG_1716-1-1-4-500x500.jpg` },
  { code: 'ale', name: 'Alexandra', status: 'active', sinceYear: 2022, languages: ['EN', 'FR', 'ES'], skills: ['Arquitectura', 'Arte', 'Centro'], ratePerTour: 40, photo: `${TI}/2024/02/WhatsApp-Image-2024-02-08-at-22.21.23-500x500.jpeg` },
  { code: 'yam', name: 'Yamilett', status: 'active', sinceYear: 2024, languages: ['ES', 'EN'], skills: ['Tlaquepaque', 'Cantinas'], ratePerTour: 30, photo: `${TI}/2025/12/yamilett_guia_9432d2-500x500.jpg` },
  { code: 'die', name: 'Diego', status: 'active', sinceYear: 2020, languages: ['ES', 'EN'], skills: ['Tequila', 'Luchas'], ratePerTour: 35, photo: '' },
];
