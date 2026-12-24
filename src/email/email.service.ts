import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sgMail from '@sendgrid/mail';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { IntegrationsService } from '../integrations/integrations.service.js';

export interface Attachment { filename: string; content: string; type: string }
export interface Mail { to: string | string[]; subject: string; html: string; text: string; replyTo?: string; attachments?: Attachment[] }
export interface SentMail extends Mail { at: Date }

/**
 * Envío de correo con SendGrid. La llave sale de Camina OS → Integraciones o, si no hay, de SENDGRID_API_KEY.
 * Sin llave no se envía nada: en producción falla con un aviso claro y en desarrollo cada correo se guarda como archivo HTML en `.email-preview/` para revisarlo en el navegador.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  readonly fromName: string;
  readonly replyTo?: string;
  readonly team: string[];
  private readonly prod: boolean;
  private readonly previewDir: string;
  /** Últimos correos «enviados» en modo vista previa (para pruebas). */
  readonly outbox: SentMail[] = [];

  constructor(config: ConfigService, private readonly integrations: IntegrationsService) {
    this.fromName = config.get<string>('EMAIL_FROM_NAME') || 'Camina México';
    this.replyTo = config.get<string>('EMAIL_REPLY_TO') || undefined;
    this.team = (config.get<string>('EMAIL_TEAM_TO') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    this.prod = config.get<string>('NODE_ENV') === 'prod';
    this.previewDir = config.get<string>('EMAIL_PREVIEW_DIR') || '.email-preview';
    if (!this.team.length) this.logger.warn('EMAIL_TEAM_TO vacío: no se avisará al equipo de reservas ni de leads.');
  }

  private get apiKey() {
    return this.integrations.value('sendgrid', 'apiKey');
  }

  get from() {
    return this.integrations.value('sendgrid', 'from') ?? 'contact@caminamexico.com';
  }

  get live() {
    return !!this.apiKey;
  }

  async send(mail: Mail): Promise<void> {
    const to = (Array.isArray(mail.to) ? mail.to : [mail.to]).filter(Boolean);
    if (!to.length) return;

    const apiKey = this.apiKey;
    if (!apiKey) {
      if (this.prod) {
        this.logger.error(`Correo NO enviado (falta la llave de SendGrid): «${mail.subject}»`);
        throw new ServiceUnavailableException('El correo no está configurado: falta la llave de SendGrid');
      }
      this.outbox.push({ ...mail, to, at: new Date() });
      if (this.outbox.length > 50) this.outbox.shift();
      this.logger.log(`[vista previa] «${mail.subject}» → ${to.join(', ')}`);
      this.writePreview(mail, to);
      return;
    }

    try {
      sgMail.setApiKey(apiKey);
      await sgMail.send({
        to,
        from: { email: this.from, name: this.fromName },
        ...(mail.replyTo || this.replyTo ? { replyTo: mail.replyTo ?? this.replyTo } : {}),
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(mail.attachments?.length ? { attachments: mail.attachments.map((a) => ({ content: a.content, filename: a.filename, type: a.type, disposition: 'attachment' })) } : {}),
      });
      this.logger.log(`Correo enviado «${mail.subject}» → ${to.join(', ')}`);
    } catch (e) {
      const body = (e as { response?: { body?: { errors?: { message: string }[] } } }).response?.body;
      const detail = body?.errors?.map((x) => x.message).join('; ') ?? (e as Error).message;
      this.logger.error(`SendGrid falló «${mail.subject}» → ${to.join(', ')}: ${detail}`);
      throw new Error(`No se pudo enviar el correo: ${detail}`);
    }
  }

  private writePreview(mail: Mail, to: string[]) {
    try {
      const dir = this.previewDir;
      mkdirSync(dir, { recursive: true });
      const slug = mail.subject.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).toLowerCase();
      const base = `${new Date().toISOString().replace(/[:.]/g, '-')}-${slug}`;
      const banner = `<div style="font:12px monospace;background:#fff6b3;color:#141414;padding:8px 12px;border-bottom:1px solid #e6d98a">VISTA PREVIA · Para: ${to.join(', ')} · Asunto: ${mail.subject.replace(/</g, '&lt;')}</div>`;
      writeFileSync(join(dir, `${base}.html`), banner + mail.html);
      for (const a of mail.attachments ?? []) writeFileSync(join(dir, `${base}-${a.filename}`), Buffer.from(a.content, 'base64'));
    } catch (e) {
      this.logger.warn(`No se pudo guardar la vista previa: ${(e as Error).message}`);
    }
  }
}
