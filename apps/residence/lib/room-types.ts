import { z } from 'zod';

export interface ResidenceRoomTypeRow {
  id: string;
  name: string;
  is_active: boolean;
  created_at?: string;
}

/**
 * Server-side contract consumed by Pulse (PLS-07 / PLS-08) when offering
 * bookable spaces. Pulse reads from Residence tables without duplicating them.
 */
export interface ResidenceSpaceContract {
  id: string;
  building_id: string;
  building_name: string;
  room_number: string;
  room_type_id: string | null;
  room_type_name: string | null;
  capacity: number | null;
  status: string;
  is_active: boolean;
}

export const roomTypeNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter a room type name (2–80 characters).')
  .max(80, 'Enter a room type name (2–80 characters).');

export const buildingEditSchema = z.object({
  id: z.string().uuid('Select a valid building.'),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a building name.')
    .max(120, 'Keep the building name under 120 characters.'),
});

export function parseOptionalCapacity(
  raw: unknown,
): { ok: true; capacity: number | null } | { ok: false; error: string } {
  const value = String(raw ?? '').trim();
  if (!value) return { ok: true, capacity: null };
  if (!/^\d+$/.test(value)) {
    return { ok: false, error: 'Capacity must be a positive whole number or left blank.' };
  }
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return { ok: false, error: 'Capacity must be a positive whole number or left blank.' };
  }
  return { ok: true, capacity: num };
}

export function formatRoomCapacity(capacity: number | null | undefined): string {
  return capacity === null || capacity === undefined ? 'Capacity unknown' : `Capacity ${capacity}`;
}

export function validateRoomInput(
  formData: FormData,
  options: { requireId?: boolean } = {},
):
  | {
      ok: true;
      data: {
        id?: string;
        buildingId: string;
        roomTypeId: string;
        roomNumber: string;
        capacity: number | null;
      };
    }
  | { ok: false; error: string } {
  const id = String(formData.get('roomId') ?? '').trim();
  if (options.requireId && !z.string().uuid().safeParse(id).success) {
    return { ok: false, error: 'Select a valid room.' };
  }
  const buildingId = String(formData.get('buildingId') ?? '').trim();
  if (!z.string().uuid().safeParse(buildingId).success) {
    return { ok: false, error: 'Select a valid building.' };
  }
  const roomTypeId = String(formData.get('roomTypeId') ?? '').trim();
  if (!z.string().uuid().safeParse(roomTypeId).success) {
    return { ok: false, error: 'Select an active room type.' };
  }
  const roomNumber = String(formData.get('roomNumber') ?? '').trim();
  if (!roomNumber || roomNumber.length > 40) {
    return { ok: false, error: 'Enter a room number (1–40 characters).' };
  }
  const capacityResult = parseOptionalCapacity(formData.get('capacity'));
  if (!capacityResult.ok) return capacityResult;

  return {
    ok: true,
    data: {
      ...(options.requireId ? { id } : {}),
      buildingId,
      roomTypeId,
      roomNumber,
      capacity: capacityResult.capacity,
    },
  };
}
