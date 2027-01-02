import { describe, expect, it } from 'vitest';
import {
  formatRoomCapacity,
  parseOptionalCapacity,
  roomTypeNameSchema,
  validateRoomInput,
} from './room-types';

const BUILDING_ID = '11111111-1111-4111-8111-111111111111';
const TYPE_ID = '22222222-2222-4222-8222-222222222222';
const ROOM_ID = '33333333-3333-4333-8333-333333333333';

function makeForm(entries: Record<string, string>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe('parseOptionalCapacity', () => {
  it('maps blank values to null (unknown capacity)', () => {
    expect(parseOptionalCapacity('')).toEqual({ ok: true, capacity: null });
    expect(parseOptionalCapacity('   ')).toEqual({ ok: true, capacity: null });
    expect(parseOptionalCapacity(null)).toEqual({ ok: true, capacity: null });
    expect(parseOptionalCapacity(undefined)).toEqual({ ok: true, capacity: null });
  });

  it('accepts positive whole integers only', () => {
    expect(parseOptionalCapacity('1')).toEqual({ ok: true, capacity: 1 });
    expect(parseOptionalCapacity(' 120 ')).toEqual({ ok: true, capacity: 120 });
    expect(parseOptionalCapacity('0').ok).toBe(false);
    expect(parseOptionalCapacity('-5').ok).toBe(false);
    expect(parseOptionalCapacity('12.5').ok).toBe(false);
    expect(parseOptionalCapacity('abc').ok).toBe(false);
  });
});

describe('formatRoomCapacity', () => {
  it('renders unknown when capacity is null or undefined', () => {
    expect(formatRoomCapacity(null)).toBe('Capacity unknown');
    expect(formatRoomCapacity(undefined)).toBe('Capacity unknown');
    expect(formatRoomCapacity(40)).toBe('Capacity 40');
  });
});

describe('roomTypeNameSchema', () => {
  it('trims valid names and rejects short/empty/oversized values', () => {
    expect(roomTypeNameSchema.parse('  Seminar Hall  ')).toBe('Seminar Hall');
    expect(roomTypeNameSchema.safeParse('').success).toBe(false);
    expect(roomTypeNameSchema.safeParse('A').success).toBe(false);
    expect(roomTypeNameSchema.safeParse('A'.repeat(81)).success).toBe(false);
  });
});

describe('validateRoomInput', () => {
  it('accepts a room with blank capacity as null', () => {
    const result = validateRoomInput(
      makeForm({
        buildingId: BUILDING_ID,
        roomTypeId: TYPE_ID,
        roomNumber: ' 204 ',
        capacity: '',
      }),
    );
    expect(result).toEqual({
      ok: true,
      data: {
        buildingId: BUILDING_ID,
        roomTypeId: TYPE_ID,
        roomNumber: '204',
        capacity: null,
      },
    });
  });

  it('rejects invalid UUIDs, empty room numbers, and invalid capacity', () => {
    expect(validateRoomInput(makeForm({ buildingId: 'bad', roomTypeId: TYPE_ID, roomNumber: '1' })).ok).toBe(false);
    expect(validateRoomInput(makeForm({ buildingId: BUILDING_ID, roomTypeId: '', roomNumber: '1' })).ok).toBe(false);
    expect(validateRoomInput(makeForm({ buildingId: BUILDING_ID, roomTypeId: TYPE_ID, roomNumber: '  ' })).ok).toBe(false);
    expect(
      validateRoomInput(makeForm({ buildingId: BUILDING_ID, roomTypeId: TYPE_ID, roomNumber: '1', capacity: '0' })).ok,
    ).toBe(false);
    expect(
      validateRoomInput(makeForm({ roomId: ROOM_ID, buildingId: BUILDING_ID, roomTypeId: TYPE_ID, roomNumber: '1', capacity: '50' }), { requireId: true }),
    ).toMatchObject({ ok: true, data: { id: ROOM_ID, capacity: 50 } });
  });
});
