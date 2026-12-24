import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { Role, ROLES_KEY } from '../common/roles.js';
import { LeadsController } from './leads.controller.js';

describe('leads', () => {
  it('un socio de grupos no ve ni cambia los leads (son de todas las empresas)', () => {
    for (const method of ['list', 'setStatus'] as const) {
      const roles = Reflect.getMetadata(ROLES_KEY, LeadsController.prototype[method]) as Role[];
      expect(roles).toEqual([Role.Owner, Role.Sales, Role.It]);
    }
  });
});
