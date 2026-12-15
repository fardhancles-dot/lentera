import { describe, expect, it } from 'vitest';
import { validateInput } from '../../backend/src/http/validate';
import { gameplayRoutes } from '../../backend/src/modules/gameplay.routes';

function quickSlotRoute(method: 'PUT' | 'DELETE') {
  const route = gameplayRoutes.find(
    (entry) => entry.method === method && entry.path === '/me/quick-items/:slot',
  );
  if (!route) throw new Error(`Route ${method} /me/quick-items/:slot tidak ditemukan`);
  return route;
}

function validateSlot(method: 'PUT' | 'DELETE', slot: string): Record<string, unknown> {
  return validateInput(quickSlotRoute(method).params ?? [], {
    params: { slot },
    query: new URLSearchParams(),
    body: method === 'PUT' ? { itemId: 'item-1' } : {},
  });
}

describe('quick slot route validation', () => {
  it('accepts slots 1 through 4 for PUT and DELETE', () => {
    for (const method of ['PUT', 'DELETE'] as const) {
      for (const slot of ['1', '2', '3', '4']) {
        expect(validateSlot(method, slot)).toMatchObject({ p_slot: Number(slot) });
      }
    }
  });

  it('rejects slots outside 1 through 4', () => {
    for (const method of ['PUT', 'DELETE'] as const) {
      for (const slot of ['0', '5']) {
        expect(() => validateSlot(method, slot)).toThrow(/slot (minimal 1|maksimal 4)/);
      }
    }
  });
});
