import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking } from '../bookings/booking.schema.js';
import { parseHours } from '../email/ics.js';
import { NotificationsService } from '../email/notifications.service.js';
import { Tour } from '../tours/tour.schema.js';
import { AssignDto } from './dto/guide.dto.js';
import { Assignment, Guide } from './guide.schema.js';

const minutes = (hour: string) => {
  const [h, m = 0] = hour.split(':').map(Number);
  return h * 60 + m;
};

export interface AssignResult {
  assignment: { tourCode: string; date: string; guideCode: string } | null;
  /** Avisos que no bloquean (fuera de su día habitual, idioma que no habla). */
  warnings: { code: 'DAY_OFF' | 'LANGUAGE'; message: string }[];
}

@Injectable()
export class AssignmentsService {
  private readonly logger = new Logger(AssignmentsService.name);

  constructor(
    @InjectModel(Assignment.name) private readonly assignments: Model<Assignment>,
    @InjectModel(Guide.name) private readonly guides: Model<Guide>,
    @InjectModel(Tour.name) private readonly tours: Model<Tour>,
    @InjectModel(Booking.name) private readonly bookings: Model<Booking>,
    private readonly notify: NotificationsService,
  ) {}

  list(from?: string, to?: string) {
    const f: Record<string, unknown> = {};
    if (from || to) f.date = { ...(from ? { $gte: String(from) } : {}), ...(to ? { $lte: String(to) } : {}) };
    return this.assignments.find(f).sort({ date: 1 }).lean().exec();
  }

  /** Salidas próximas del guía que inició sesión (se une por correo): grupo, idiomas y niños, sin datos de pago. */
  async myRuns(email: string) {
    const guide = await this.guides.findOne({ email: email.toLowerCase() }).lean().exec();
    if (!guide) return [];
    const list = await this.assignments.find({ guideCode: guide.code, date: { $gte: this.today() } }).sort({ date: 1 }).limit(60).lean().exec();
    const out: { tourCode: string; date: string; pax: number; kids: number; langs: string[] }[] = [];
    for (const a of list) {
      const bs = await this.runBookings(a.tourCode, a.date);
      out.push({
        tourCode: a.tourCode, date: a.date, pax: bs.reduce((n, b) => n + b.adults + b.kids, 0), kids: bs.reduce((n, b) => n + b.kids, 0),
        langs: [...new Set(bs.map((b) => (b.customer.tourLang === 'en' ? 'EN' : 'ES')))],
      });
    }
    return out;
  }

  private today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
  }

  /** Asigna (o quita) el guía de una salida. Bloquea choques de horario y fechas no disponibles. */
  async set(dto: AssignDto, actorId?: string): Promise<AssignResult> {
    const d = new Date(`${dto.date}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dto.date) throw new BadRequestException('Fecha inválida');
    if (dto.date < this.today()) throw new BadRequestException('No se asignan guías a fechas pasadas');

    const tour = await this.tours.findOne({ code: dto.tourCode }).lean().exec();
    if (!tour) throw new NotFoundException('Tour no encontrado');

    if (!dto.guideCode) {
      await this.assignments.deleteOne({ tourCode: dto.tourCode, date: dto.date });
      return { assignment: null, warnings: [] };
    }

    const guide = await this.guides.findOne({ code: dto.guideCode }).lean().exec();
    if (!guide) throw new NotFoundException('Guía no encontrado');
    if (guide.status === 'inactive') throw new ConflictException({ message: `${guide.name} está inactivo`, code: 'GUIDE_INACTIVE' });
    const off = guide.unavailable.find((u) => u.from <= dto.date && dto.date <= u.to);
    if (off || (guide.status === 'vacation' && guide.unavailable.length === 0)) {
      throw new ConflictException({ message: `${guide.name} no está disponible ese día${off?.reason ? ` (${off.reason})` : ''}`, code: 'GUIDE_UNAVAILABLE' });
    }

    // Choque de horario con otra salida del mismo guía ese día
    const others = await this.assignments.find({ guideCode: guide.code, date: dto.date, tourCode: { $ne: dto.tourCode } }).lean().exec();
    if (others.length) {
      const otherTours = await this.tours.find({ code: { $in: others.map((o) => o.tourCode) } }).lean().exec();
      const s1 = minutes(tour.hour), e1 = s1 + parseHours(tour.duration) * 60;
      const clash = otherTours.find((t) => {
        const s2 = minutes(t.hour), e2 = s2 + parseHours(t.duration) * 60;
        return s1 < e2 && s2 < e1;
      });
      if (clash) throw new ConflictException({ message: `${guide.name} ya tiene «${clash.name.es}» a esa hora`, code: 'GUIDE_BUSY', tour: clash.code });
    }

    const warnings: AssignResult['warnings'] = [];
    const dow = (new Date(`${dto.date}T12:00:00Z`).getUTCDay() + 6) % 7; // lunes = 0
    if (guide.days[dow] === false) warnings.push({ code: 'DAY_OFF', message: `${guide.name} normalmente no trabaja ese día` });
    const runBookings = await this.runBookings(dto.tourCode, dto.date);
    const needed = [...new Set(runBookings.map((b) => (b.customer.tourLang === 'en' ? 'EN' : 'ES')))];
    const lacking = needed.filter((l) => !guide.languages.includes(l));
    if (lacking.length) warnings.push({ code: 'LANGUAGE', message: `${guide.name} no habla ${lacking.join(', ')} y hay clientes que lo piden` });

    const previous = await this.assignments.findOne({ tourCode: dto.tourCode, date: dto.date }).lean().exec();
    await this.assignments.updateOne({ tourCode: dto.tourCode, date: dto.date }, { $set: { guideCode: guide.code, assignedBy: actorId } }, { upsert: true });

    if (dto.notify !== false && previous?.guideCode !== guide.code && runBookings.length) {
      const prevGuide = previous ? await this.guides.findOne({ code: previous.guideCode }).select('name').lean().exec() : null;
      void this.notify
        .guideAssigned({ guide, tour, date: dto.date, bookings: runBookings, changedFrom: prevGuide?.name })
        .catch((e) => this.logger.error(`Aviso de asignación falló: ${(e as Error).message}`));
    }
    return { assignment: { tourCode: dto.tourCode, date: dto.date, guideCode: guide.code }, warnings };
  }

  /** Reservas pagadas de una salida (las que el guía debe atender). */
  private runBookings(tourCode: string, date: string) {
    return this.bookings.find({ date, status: 'paid', 'items.tourCode': tourCode }).lean().exec();
  }
}
