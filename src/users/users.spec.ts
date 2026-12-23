import { describe, expect, it, vi } from 'vitest';
import { Role, ROLES_KEY } from '../common/roles.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

const ME = '64b000000000000000000001';
const req = { user: { id: ME } };

describe('usuarios', () => {
  it('solo el superadmin (it) administra cuentas', () => {
    expect(Reflect.getMetadata(ROLES_KEY, UsersController)).toEqual([Role.It]);
  });

  it('nadie se desactiva ni se quita el rol a sí mismo', async () => {
    const update = vi.fn().mockResolvedValue({});
    const c = new UsersController({ update } as unknown as UsersService);
    await expect(c.update(ME, { active: false }, req)).rejects.toThrow();
    await expect(c.update(ME, { role: Role.Owner }, req)).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
    await c.update(ME, { name: 'Otro' }, req);
    expect(update).toHaveBeenCalledOnce();
  });

  it('crea el superadmin del entorno solo si no existe', async () => {
    const env: Record<string, string> = { SEED_SUPERADMIN_EMAIL: 'ti@example.com', SEED_SUPERADMIN_PASSWORD: 'solo-para-pruebas' };
    const s = new UsersService({} as never, { get: (k: string) => env[k] } as never);
    const create = vi.spyOn(s, 'create').mockResolvedValue({} as never);
    const find = vi.spyOn(s, 'findByEmailWithHash').mockResolvedValue({} as never);
    await s.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
    find.mockResolvedValue(null as never);
    await s.onApplicationBootstrap();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ role: Role.It }));
  });
});
