import { redirect } from 'next/navigation';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { Button, EmptyState, ModuleChrome, PageIntro } from '@campuz360/ui';
import { RoomCatalogForms, type FacilityBuildingRow } from '@/components/RoomCatalogForms';
import { RoomTypesPanel } from '@/components/RoomTypesPanel';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { RESIDENCE_ACCENT, RESIDENCE_NAV } from '@/lib/nav';
import type { ResidenceRoomTypeRow } from '@/lib/room-types';

export default async function FacilitiesPage() {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));

  const [permissions, isAdmin] = await Promise.all([
    getUserPermissions(user.id),
    userHasPermission(user.id, 'residence.admin'),
  ]);
  if (!isAdmin) redirect('/residence');

  const supabase = await createClient();
  const [inbox, { data: roomTypeRows, error: typeError }, { data: buildingRows, error: buildingError }] =
    await Promise.all([
      loadCampusInboxPreview(user.id),
      supabase
        .from('residence_room_types')
        .select('id, name, is_active, created_at')
        .order('name'),
      supabase
        .from('residence_buildings')
        .select('id, name, is_active, residence_rooms(id, building_id, room_number, room_type_id, capacity, status, is_active)')
        .order('name'),
    ]);

  const hasError = Boolean(typeError || buildingError);
  const roomTypes = (roomTypeRows ?? []) as ResidenceRoomTypeRow[];
  const buildings = (buildingRows ?? []) as FacilityBuildingRow[];

  return (
    <ModuleChrome
      title="Residence"
      moduleId="residence"
      color={RESIDENCE_ACCENT}
      homeHref="/residence"
      currentPath="/residence"
      nav={RESIDENCE_NAV}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Residence"
        title="Facilities & room types"
        description="Manage campus-wide room types, buildings, rooms, and optional seating capacity. Deactivating preserves allocations, maintenance, and Pulse bookings."
        actions={
          <Button asChild size="sm" variant="outline">
            <a href="/residence">Back to Housing</a>
          </Button>
        }
      />
      {hasError ? (
        <EmptyState
          title="Could not load facilities"
          description="Ensure the RES-07 room types migration has been applied and refresh."
        />
      ) : (
        <>
          <RoomTypesPanel roomTypes={roomTypes} />
          <RoomCatalogForms buildings={buildings} roomTypes={roomTypes} />
        </>
      )}
    </ModuleChrome>
  );
}
