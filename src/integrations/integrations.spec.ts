import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Role, ROLES_KEY, RolesGuard } from '../common/roles.js';
import { IntegrationsController } from './integrations.controller.js';
import { IntegrationsService } from './integrations.service.js';
import { SecretBox } from './secret-box.js';

const KEY = 'ab'.repeat(32);
const SK = 'sk_test_PANEL0001111';
const user = { id: 'u1', name: 'Ana TI' };

type Doc = { server: string; provider: string; fields: Record<string, { value: string; last4?: string }>; updatedBy?: string };

/** Mongo en memoria con lo mínimo que usa el servicio. */
function setup(env: Record<string, string> = { JWT_SECRET: KEY }, store: { docs: Doc[]; logs: { action: string; userName: string }[] } = { docs: [], logs: [] }) {
  const query = <T,>(v: T) => { const q = { sort: () => q, limit: () => q, select: () => q, lean: () => q, exec: async () => structuredClone(v) }; return q; };
  const model = {
    find: ({ server }: { server: string }) => query(store.docs.filter((d) => d.server === server)),
    updateOne: async ({ server, provider }: { server: string; provider: string }, u: { $set: Record<string, unknown> }) => {
      let d = store.docs.find((x) => x.server === server && x.provider === provider);
      if (!d) store.docs.push((d = { server, provider, fields: {} }));
      for (const [k, v] of Object.entries(u.$set)) {
        if (k.startsWith('fields.')) d.fields[k.slice(7)] = v as Doc['fields'][string];
        else Object.assign(d, { [k]: v });
      }
    },
    deleteOne: async ({ server, provider }: { server: string; provider: string }) => { const n = store.docs.length; store.docs = store.docs.filter((d) => d.server !== server || d.provider !== provider); return { deletedCount: n - store.docs.length }; },
  };
  const tester = { test: vi.fn(async () => ({ ok: true, message: 'ok' })) };
  const logs = { create: async (l: { action: string; userName: string }) => { store.logs.push(l); }, find: () => query(store.logs) };
  const svc = new IntegrationsService({ get: (k: string) => env[k], getOrThrow: (k: string) => env[k] } as unknown as ConfigService, model as never, logs as never, { find: () => query([]) } as never, tester as never);
  return { svc, store, tester };
}

describe('cifrado de llaves', () => {
  const box = new SecretBox(KEY);
  it('ida y vuelta, y el mismo valor nunca se cifra igual', () => {
    const a = box.seal(SK, 'stripe.secretKey');
    expect(a).not.toContain(SK);
    expect(box.open(a, 'stripe.secretKey')).toBe(SK);
    expect(box.seal(SK, 'stripe.secretKey')).not.toBe(a);
  });
  it('no abre con otra clave, en otro campo ni si fue alterado', () => {
    const a = box.seal(SK, 'stripe.secretKey');
    expect(() => new SecretBox('cd'.repeat(32)).open(a, 'stripe.secretKey')).toThrow();
    expect(() => box.open(a, 'stripe.webhookSecret')).toThrow();
    const p = a.split('.'); p[3] = Buffer.from('x'.repeat(20)).toString('base64');
    expect(() => box.open(p.join('.'), 'stripe.secretKey')).toThrow();
  });
});

describe('llaves de integraciones', () => {
  it('guarda cifrado, aplica de inmediato, registra quién fue y no devuelve el secreto', async () => {
    const { svc, store } = setup({ JWT_SECRET: KEY, STRIPE_SECRET_KEY: 'sk_test_ENV' });
    expect(svc.value('stripe', 'secretKey')).toBe('sk_test_ENV');
    const r = await svc.save('stripe', { secretKey: ` ${SK} `, webhookSecret: 'whsec_abc1234' }, user);
    expect(svc.value('stripe', 'secretKey')).toBe(SK);
    expect(r).toMatchObject({ status: 'connected', mode: 'test' });
    for (const out of [store, r, await svc.list(), await svc.history()]) expect(JSON.stringify(out)).not.toMatch(/PANEL0001111|whsec_abc/);
    expect(JSON.stringify(await svc.list())).toContain('1111');
    expect(store.logs).toMatchObject([{ userName: 'Ana TI', action: 'cambió Secret key y Webhook signing secret de Stripe' }]);
  });
  it('no guarda una llave que el proveedor rechaza', async () => {
    const { svc, store, tester } = setup();
    tester.test.mockResolvedValue({ ok: false, message: 'Stripe rechazó la llave' });
    await expect(svc.save('stripe', { secretKey: SK }, user)).rejects.toThrow('No se guardó');
    expect(store.docs).toHaveLength(0);
    expect(store.logs).toHaveLength(0);
  });
  it('valida formato, campo del proveedor y que haya cambios', async () => {
    const { svc, tester } = setup();
    await expect(svc.save('stripe', { secretKey: 'pk_test_abc' }, user)).rejects.toThrow('formato incorrecto');
    await expect(svc.save('stripe', { apiKey: 'SG.abc' }, user)).rejects.toThrow('no usa ese campo');
    await expect(svc.save('stripe', { secretKey: '  ' }, user)).rejects.toThrow('No hay cambios');
    expect(tester.test).not.toHaveBeenCalled();
  });
  it('un servidor con otro JWT_SECRET en la misma base no ve, no pisa ni borra estas llaves', async () => {
    const { svc, store } = setup();
    await svc.save('stripe', { secretKey: SK }, user);
    const other = setup({ JWT_SECRET: 'cd'.repeat(32) }, store).svc;
    expect((await other.list()).items[0].status).toBe('off');
    await other.save('stripe', { secretKey: 'sk_live_OTRO9999' }, user);
    await other.remove('stripe', user);
    await svc.list();
    expect(svc.value('stripe', 'secretKey')).toBe(SK);
  });
  it('si el dato guardado está dañado avisa el error y no cae en la llave del servidor', async () => {
    const { svc, store } = setup({ JWT_SECRET: KEY, STRIPE_SECRET_KEY: 'sk_live_OTRA' });
    await svc.save('stripe', { secretKey: SK }, user);
    store.docs[0].fields.secretKey.value = 'v1.AAAA.AAAA.AAAA';
    expect((await svc.list()).items[0].status).toBe('error');
    expect(svc.value('stripe', 'secretKey')).toBeUndefined();
  });
  it('al quitarlas vuelven las del servidor', async () => {
    const { svc, store } = setup({ JWT_SECRET: KEY, STRIPE_SECRET_KEY: 'sk_test_ENV' });
    await svc.save('stripe', { secretKey: SK }, user);
    await svc.remove('stripe', user);
    expect(svc.value('stripe', 'secretKey')).toBe('sk_test_ENV');
    expect(store.logs.at(-1)?.action).toBe('quitó las llaves de Stripe');
  });
});

describe('permisos', () => {
  it('solo el superadmin', () => {
    expect(Reflect.getMetadata(ROLES_KEY, IntegrationsController)).toEqual([Role.It]);
    const guard = new RolesGuard(new Reflector());
    const can = (role: Role) => guard.canActivate({ getHandler: () => IntegrationsController.prototype.save, getClass: () => IntegrationsController, switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }) } as never);
    expect(Object.values(Role).filter(can)).toEqual([Role.It]);
  });
});
