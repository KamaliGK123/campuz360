import { Badge, Button, CampusToastForm, Card, Input, Label, Select } from '@campuz360/ui';
import {
  createRoomAction,
  setBuildingActiveAction,
  setRoomActiveAction,
  updateBuildingAction,
  updateRoomAction,
} from '@/app/facilities/actions';
import { RESIDENCE_ACCENT } from '@/lib/nav';
import { formatRoomCapacity, type ResidenceRoomTypeRow } from '@/lib/room-types';

export interface FacilityRoomRow {
  id: string;
  building_id: string;
  room_number: string;
  room_type_id: string | null;
  capacity: number | null;
  status: string;
  is_active: boolean;
}

export interface FacilityBuildingRow {
  id: string;
  name: string;
  is_active: boolean;
  residence_rooms?: FacilityRoomRow[];
}

interface RoomCatalogFormsProps {
  buildings: FacilityBuildingRow[];
  roomTypes: ResidenceRoomTypeRow[];
}

export const RoomCatalogForms = ({ buildings, roomTypes }: RoomCatalogFormsProps) => {
  const activeBuildings = buildings.filter((b) => b.is_active);
  const activeTypes = roomTypes.filter((t) => t.is_active);
  const typeNameById = new Map(roomTypes.map((t) => [t.id, t.name]));

  return (
    <div className="space-y-6">
      <Card className="space-y-4 rounded-[28px] shadow-sm" accent={RESIDENCE_ACCENT}>
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Add room</h2>
          <p className="mt-1 text-sm text-mut">Leave capacity blank if seating capacity is unknown.</p>
        </div>
        {!activeBuildings.length || !activeTypes.length ? (
          <p className="text-sm text-mut">Create at least one active building and active room type first.</p>
        ) : (
          <CampusToastForm
            action={createRoomAction}
            className="grid w-full grid-cols-1 gap-3 md:grid-cols-2"
            loading="Adding room..."
            success={{ title: 'Room added' }}
            error={{ title: 'Could not add room', description: 'Check the details and try again.' }}
          >
            <div className="space-y-1">
              <Label htmlFor="room-building">Building</Label>
              <Select id="room-building" name="buildingId" required className="w-full">
                {activeBuildings.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="room-type">Room type</Label>
              <Select id="room-type" name="roomTypeId" required className="w-full">
                {activeTypes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="room-number">Room number</Label>
              <Input id="room-number" name="roomNumber" placeholder="e.g. 101" required maxLength={40} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="room-capacity">Capacity (optional)</Label>
              <Input id="room-capacity" name="capacity" type="number" min={1} step={1} placeholder="Unknown" />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="w-full sm:w-auto">Add room</Button>
            </div>
          </CampusToastForm>
        )}
      </Card>

      {buildings.map((building) => (
        <Card key={building.id} className="space-y-4 rounded-[28px] shadow-sm" accent={RESIDENCE_ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold tracking-tight">{building.name}</h3>
            <Badge tone={building.is_active ? 'success' : 'warn'}>{building.is_active ? 'active' : 'inactive'}</Badge>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <CampusToastForm
              action={updateBuildingAction}
              className="flex w-full flex-1 flex-col gap-2 sm:flex-row"
              loading="Updating building..."
              success={{ title: 'Building updated' }}
              error={{ title: 'Could not update building' }}
            >
              <input type="hidden" name="id" value={building.id} />
              <Input name="name" defaultValue={building.name} aria-label={`Rename ${building.name}`} required />
              <Button type="submit" size="sm" variant="outline" className="w-full sm:w-auto">Rename</Button>
            </CampusToastForm>
            <CampusToastForm action={setBuildingActiveAction} className="w-full sm:w-auto" loading="Updating..." success={{ title: 'Building updated' }} error={{ title: 'Could not update building' }}>
              <input type="hidden" name="id" value={building.id} />
              <input type="hidden" name="isActive" value={String(!building.is_active)} />
              <Button type="submit" size="sm" variant={building.is_active ? 'danger' : 'outline'} className="w-full sm:w-auto">
                {building.is_active ? 'Deactivate' : 'Reactivate'}
              </Button>
            </CampusToastForm>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(building.residence_rooms ?? []).map((room) => (
              <div key={room.id} className="space-y-3 rounded-xl border border-line bg-bg/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>Room {room.room_number}</b>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge>{room.room_type_id ? (typeNameById.get(room.room_type_id) ?? 'Unknown type') : 'Unclassified'}</Badge>
                    <Badge tone={room.is_active ? 'success' : 'warn'}>{room.is_active ? 'active' : 'inactive'}</Badge>
                  </div>
                </div>
                <p className="text-xs text-mut">{formatRoomCapacity(room.capacity)}</p>
                <CampusToastForm action={updateRoomAction} className="w-full space-y-2" loading="Saving room..." success={{ title: 'Room updated' }} error={{ title: 'Could not update room' }}>
                  <input type="hidden" name="roomId" value={room.id} />
                  <input type="hidden" name="buildingId" value={building.id} />
                  <Input name="roomNumber" defaultValue={room.room_number} aria-label={`Room number ${room.room_number}`} required />
                  <Select name="roomTypeId" defaultValue={room.room_type_id ?? ''} aria-label={`Type for room ${room.room_number}`} className="w-full">
                    <option value="">Select active type</option>
                    {roomTypes.filter((t) => t.is_active || t.id === room.room_type_id).map((t) => (
                      <option key={t.id} value={t.id}>{t.name}{t.is_active ? '' : ' (inactive)'}</option>
                    ))}
                  </Select>
                  <Input name="capacity" type="number" min={1} step={1} defaultValue={room.capacity ?? ''} placeholder="Capacity (blank = unknown)" aria-label={`Capacity for room ${room.room_number}`} />
                  <Button type="submit" size="sm" variant="outline" className="w-full sm:w-auto">Save room</Button>
                </CampusToastForm>
                <CampusToastForm action={setRoomActiveAction} className="w-full" loading="Updating..." success={{ title: 'Room updated' }} error={{ title: 'Could not update room' }}>
                  <input type="hidden" name="roomId" value={room.id} />
                  <input type="hidden" name="isActive" value={String(!room.is_active)} />
                  <Button type="submit" size="sm" variant={room.is_active ? 'danger' : 'outline'} className="w-full sm:w-auto">
                    {room.is_active ? 'Deactivate' : 'Reactivate'}
                  </Button>
                </CampusToastForm>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
};
