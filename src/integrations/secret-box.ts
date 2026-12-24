import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Cifrado autenticado (AES-256-GCM) de las llaves de integraciones.
 * La clave se deriva de JWT_SECRET (no se usa tal cual): no hay que configurar nada más en el servidor.
 * `context` (proveedor.campo) queda ligado al dato: un valor cifrado no sirve si se copia a otro campo.
 */
export class SecretBox {
  private readonly key: Buffer;
  /** Huella de la clave: separa lo guardado por servidores que comparten base pero no JWT_SECRET. No revela la clave. */
  readonly server: string;

  constructor(secret: string) {
    const derive = (use: string, bytes: number) => Buffer.from(hkdfSync('sha256', secret, '', `camina/integrations/${use}`, bytes));
    this.key = derive('key', 32);
    this.server = derive('server', 8).toString('hex');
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
