import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/** INTEGRATIONS_KEY: 32 bytes en hexadecimal (`openssl rand -hex 32`). */
export const INTEGRATIONS_KEY_RE = /^[0-9a-fA-F]{64}$/;

/**
 * Cifrado autenticado (AES-256-GCM) de las llaves de integraciones.
 * `context` (proveedor.campo) queda ligado al dato: un valor cifrado no sirve si se copia a otro campo.
 */
export class SecretBox {
  private readonly key: Buffer;

  constructor(hexKey: string) {
    if (!INTEGRATIONS_KEY_RE.test(hexKey)) throw new Error('INTEGRATIONS_KEY debe tener 64 caracteres hexadecimales');
    this.key = Buffer.from(hexKey, 'hex');
  }

  seal(plain: string, context: string): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv).setAAD(Buffer.from(context));
    const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
    return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), data.toString('base64')].join('.');
  }

  /** Lanza si la clave no es la misma con la que se cifró o si el dato fue alterado. */
  open(sealed: string, context: string): string {
    const [v, iv, tag, data] = sealed.split('.');
    if (v !== 'v1' || !iv || !tag || !data) throw new Error('Formato de secreto desconocido');
    const d = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64'), { authTagLength: 16 })
      .setAAD(Buffer.from(context))
      .setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  }
}
