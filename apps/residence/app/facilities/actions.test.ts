import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import {
  createRoomAction,
  createRoomTypeAction,
  setRoomTypeActiveAction,
} from './actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@campuz360/auth/server', () => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  userHasPermission: vi.fn(),
}));
vi.mock('@campuz360/ui', () => ({
  campusOk: (title: string, extras: Record<string, unknown> = {}) => ({ ok: true, title, ...extras }),
  campusFail: (title: string, description?: string) => ({ ok: false, title, description }),
  campusNowIso: () => '2027-01-02T10:00:00.000Z',
}));

const BUILDING_ID = '11111111-1111-4111-8111-111111111111';
const TYPE_ID = '22222222-2222-4222-8222-222222222222';

function makeForm(entries: Record<string, string>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe('facilities actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUser).mockResolvedValue({ id: 'admin-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(true);
  });

  it('denies non-admin and unauthenticated callers before touching Supabase', async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    expect(await createRoomTypeAction(makeForm({ name: 'Lab' }))).toMatchObject({ ok: false, title: 'Sign in required' });
    expect(createClient).not.toHaveBeenCalled();

    vi.mocked(getUser).mockResolvedValue({ id: 'resident-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(false);
    expect(await createRoomTypeAction(makeForm({ name: 'Lab' }))).toMatchObject({ ok: false, title: 'Access denied' });
    expect(userHasPermission).toHaveBeenCalledWith('resident-1', 'residence.admin');
    expect(createClient).not.toHaveBeenCalled();
  });

  it('creates a room type and handles duplicate names safely', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(createClient).mockResolvedValue({ from: vi.fn().mockReturnValue({ insert }) } as never);
    expect(await createRoomTypeAction(makeForm({ name: '  Seminar Hall  ' }))).toMatchObject({ ok: true });
    expect(insert).toHaveBeenCalledWith({ name: 'Seminar Hall' });

    insert.mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate key' } });
    expect(await createRoomTypeAction(makeForm({ name: 'Seminar Hall' }))).toMatchObject({
      ok: false,
      description: expect.stringMatching(/already exists/i),
    });
  });

  it('persists blank room capacity as null when building and type are active', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn((table: string) => {
      if (table === 'residence_buildings') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: BUILDING_ID, is_active: true } }) }) }) };
      }
      if (table === 'residence_room_types') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: TYPE_ID, is_active: true } }) }) }) };
      }
      return { insert };
    });
    vi.mocked(createClient).mockResolvedValue({ from } as never);

    const result = await createRoomAction(
      makeForm({ buildingId: BUILDING_ID, roomTypeId: TYPE_ID, roomNumber: 'A-101', capacity: '' }),
    );
    expect(result.ok).toBe(true);
    expect(insert).toHaveBeenCalledWith({
      building_id: BUILDING_ID,
      room_type_id: TYPE_ID,
      room_number: 'A-101',
      capacity: null,
    });
  });

  it('rejects assigning an inactive room type to a new room', async () => {
    const insert = vi.fn();
    const from = vi.fn((table: string) => {
      if (table === 'residence_buildings') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: BUILDING_ID, is_active: true } }) }) }) };
      }
      if (table === 'residence_room_types') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: TYPE_ID, is_active: false } }) }) }) };
      }
      return { insert };
    });
    vi.mocked(createClient).mockResolvedValue({ from } as never);

    const result = await createRoomAction(
      makeForm({ buildingId: BUILDING_ID, roomTypeId: TYPE_ID, roomNumber: 'A-102', capacity: '30' }),
    );
    expect(result).toMatchObject({ ok: false, description: expect.stringMatching(/inactive/i) });
    expect(insert).not.toHaveBeenCalled();
  });

  it('deactivates room types via UPDATE instead of DELETE', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    const del = vi.fn();
    vi.mocked(createClient).mockResolvedValue({ from: vi.fn().mockReturnValue({ update, delete: del }) } as never);

    const result = await setRoomTypeActiveAction(makeForm({ id: TYPE_ID, isActive: 'false' }));
    expect(result).toMatchObject({ ok: true, title: 'Room type deactivated', tone: 'warning' });
    expect(update).toHaveBeenCalledWith({ is_active: false, updated_at: '2027-01-02T10:00:00.000Z' });
    expect(del).not.toHaveBeenCalled();
  });
});
