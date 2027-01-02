'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusNowIso, campusOk } from '@campuz360/ui';
import { buildingEditSchema, roomTypeNameSchema, validateRoomInput } from '@/lib/room-types';

const uuidSchema = z.string().uuid();

async function requireResidenceAdmin() {
  const user = await getUser();
  if (!user) return { ok: false as const, result: campusFail('Sign in required') };
  const allowed = await userHasPermission(user.id, 'residence.admin');
  if (!allowed) return { ok: false as const, result: campusFail('Access denied', 'Only residence admins can manage facilities.') };
  return { ok: true as const, user };
}

function revalidateFacilities() {
  revalidatePath('/residence/facilities');
  revalidatePath('/residence');
}

function isDuplicateError(error: { code?: string } | null | undefined) {
  return error?.code === '23505';
}

export async function createRoomTypeAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const parsed = roomTypeNameSchema.safeParse(formData.get('name'));
  if (!parsed.success) return campusFail('Could not add room type', parsed.error.issues[0]?.message);
  const supabase = await createClient();
  const { error } = await supabase.from('residence_room_types').insert({ name: parsed.data });
  if (error) return campusFail('Could not add room type', isDuplicateError(error) ? 'A room type with that name already exists.' : undefined);
  revalidateFacilities();
  return campusOk('Room type added', { description: parsed.data });
}

export async function updateRoomTypeAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const id = String(formData.get('id') ?? '').trim();
  if (!uuidSchema.safeParse(id).success) return campusFail('Could not update room type', 'Invalid room type.');
  const parsed = roomTypeNameSchema.safeParse(formData.get('name'));
  if (!parsed.success) return campusFail('Could not update room type', parsed.error.issues[0]?.message);
  const supabase = await createClient();
  const { error } = await supabase.from('residence_room_types').update({ name: parsed.data, updated_at: campusNowIso() }).eq('id', id);
  if (error) return campusFail('Could not update room type', isDuplicateError(error) ? 'A room type with that name already exists.' : undefined);
  revalidateFacilities();
  return campusOk('Room type updated', { description: parsed.data });
}

export async function setRoomTypeActiveAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const id = String(formData.get('id') ?? '').trim();
  const isActive = formData.get('isActive') === 'true';
  if (!uuidSchema.safeParse(id).success) return campusFail('Could not update room type', 'Invalid room type.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_room_types').update({ is_active: isActive, updated_at: campusNowIso() }).eq('id', id);
  if (error) return campusFail('Could not update room type');
  revalidateFacilities();
  return campusOk(isActive ? 'Room type reactivated' : 'Room type deactivated', {
    description: isActive ? 'This type can be assigned to rooms again.' : 'Existing rooms and bookings keep their history.',
    tone: isActive ? 'success' : 'warning',
  });
}

export async function updateBuildingAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const parsed = buildingEditSchema.safeParse({ id: formData.get('id'), name: formData.get('name') });
  if (!parsed.success) return campusFail('Could not update building', parsed.error.issues[0]?.message);
  const supabase = await createClient();
  const { error } = await supabase.from('residence_buildings').update({ name: parsed.data.name }).eq('id', parsed.data.id);
  if (error) return campusFail('Could not update building', isDuplicateError(error) ? 'A building with that name already exists.' : undefined);
  revalidateFacilities();
  return campusOk('Building updated', { description: parsed.data.name });
}

export async function setBuildingActiveAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const id = String(formData.get('id') ?? '').trim();
  const isActive = formData.get('isActive') === 'true';
  if (!uuidSchema.safeParse(id).success) return campusFail('Could not update building', 'Invalid building.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_buildings').update({ is_active: isActive }).eq('id', id);
  if (error) return campusFail('Could not update building');
  revalidateFacilities();
  return campusOk(isActive ? 'Building reactivated' : 'Building deactivated', { tone: isActive ? 'success' : 'warning' });
}

async function verifyActiveRefs(
  supabase: Awaited<ReturnType<typeof createClient>>,
  buildingId: string,
  roomTypeId: string,
  unchangedRoomTypeId?: string | null,
) {
  const [{ data: building }, { data: roomType }] = await Promise.all([
    supabase.from('residence_buildings').select('id, is_active').eq('id', buildingId).maybeSingle(),
    supabase.from('residence_room_types').select('id, is_active').eq('id', roomTypeId).maybeSingle(),
  ]);
  if (!building) return 'Selected building does not exist.';
  if (!roomType) return 'Selected room type does not exist.';
  if (!building.is_active) return 'Selected building is inactive.';
  if (!roomType.is_active && roomTypeId !== unchangedRoomTypeId) return 'Inactive room types cannot be assigned to rooms.';
  return null;
}

export async function createRoomAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const input = validateRoomInput(formData);
  if (!input.ok) return campusFail('Could not add room', input.error);
  const supabase = await createClient();
  const refError = await verifyActiveRefs(supabase, input.data.buildingId, input.data.roomTypeId);
  if (refError) return campusFail('Could not add room', refError);
  const { error } = await supabase.from('residence_rooms').insert({
    building_id: input.data.buildingId,
    room_type_id: input.data.roomTypeId,
    room_number: input.data.roomNumber,
    capacity: input.data.capacity,
  });
  if (error) return campusFail('Could not add room', isDuplicateError(error) ? 'That room number already exists in the building.' : undefined);
  revalidateFacilities();
  return campusOk('Room added', { description: `Room ${input.data.roomNumber}` });
}

export async function updateRoomAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const input = validateRoomInput(formData, { requireId: true });
  if (!input.ok) return campusFail('Could not update room', input.error);
  const supabase = await createClient();
  const { data: existing } = await supabase.from('residence_rooms').select('id, room_type_id').eq('id', input.data.id!).maybeSingle();
  if (!existing) return campusFail('Room not found');
  const refError = await verifyActiveRefs(supabase, input.data.buildingId, input.data.roomTypeId, existing.room_type_id);
  if (refError) return campusFail('Could not update room', refError);
  const { error } = await supabase.from('residence_rooms').update({
    building_id: input.data.buildingId,
    room_type_id: input.data.roomTypeId,
    room_number: input.data.roomNumber,
    capacity: input.data.capacity,
  }).eq('id', input.data.id!);
  if (error) return campusFail('Could not update room', isDuplicateError(error) ? 'That room number already exists in the building.' : undefined);
  revalidateFacilities();
  return campusOk('Room updated', { description: `Room ${input.data.roomNumber}` });
}

export async function setRoomActiveAction(formData: FormData) {
  const auth = await requireResidenceAdmin();
  if (!auth.ok) return auth.result;
  const id = String(formData.get('roomId') ?? '').trim();
  const isActive = formData.get('isActive') === 'true';
  if (!uuidSchema.safeParse(id).success) return campusFail('Could not update room', 'Invalid room.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_rooms').update({ is_active: isActive }).eq('id', id);
  if (error) return campusFail('Could not update room');
  revalidateFacilities();
  return campusOk(isActive ? 'Room reactivated' : 'Room deactivated', { tone: isActive ? 'success' : 'warning' });
}
