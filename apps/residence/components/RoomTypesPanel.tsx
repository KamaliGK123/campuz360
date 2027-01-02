import { Badge, Button, CampusToastForm, Card, Input, Label } from '@campuz360/ui';
import {
  createRoomTypeAction,
  setRoomTypeActiveAction,
  updateRoomTypeAction,
} from '@/app/facilities/actions';
import { RESIDENCE_ACCENT } from '@/lib/nav';
import type { ResidenceRoomTypeRow } from '@/lib/room-types';

interface RoomTypesPanelProps {
  roomTypes: ResidenceRoomTypeRow[];
}

export const RoomTypesPanel = ({ roomTypes }: RoomTypesPanelProps) => (
  <Card className="mb-6 space-y-4 rounded-[28px] shadow-sm" accent={RESIDENCE_ACCENT}>
    <div>
      <h2 className="text-xl font-extrabold tracking-tight">Room types</h2>
      <p className="mt-1 text-sm text-mut">
        Campus-wide room classifications. Deactivate types instead of deleting them to keep history intact.
      </p>
    </div>

    <CampusToastForm
      action={createRoomTypeAction}
      className="flex w-full flex-col gap-2 sm:flex-row sm:items-end"
      loading="Adding room type..."
      success={{ title: 'Room type added' }}
      error={{ title: 'Could not add room type', description: 'Please check the name and try again.' }}
    >
      <div className="w-full flex-1 space-y-1">
        <Label htmlFor="new-room-type">New room type</Label>
        <Input id="new-room-type" name="name" placeholder="e.g. Seminar Hall" required minLength={2} maxLength={80} />
      </div>
      <Button type="submit" className="w-full sm:w-auto">Add room type</Button>
    </CampusToastForm>

    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {roomTypes.map((type) => (
        <div key={type.id} className="space-y-3 rounded-xl border border-line bg-bg/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-sm text-ink">{type.name}</b>
            <Badge tone={type.is_active ? 'success' : 'warn'}>
              {type.is_active ? 'active' : 'inactive'}
            </Badge>
          </div>
          <CampusToastForm
            action={updateRoomTypeAction}
            className="flex w-full flex-col gap-2 sm:flex-row"
            loading="Saving room type..."
            success={{ title: 'Room type updated' }}
            error={{ title: 'Could not update room type', description: 'Please check the name and try again.' }}
          >
            <input type="hidden" name="id" value={type.id} />
            <Input
              name="name"
              defaultValue={type.name}
              aria-label={`Rename room type ${type.name}`}
              required
              minLength={2}
              maxLength={80}
            />
            <Button type="submit" size="sm" variant="outline" className="w-full sm:w-auto">
              Save
            </Button>
          </CampusToastForm>
          <CampusToastForm
            action={setRoomTypeActiveAction}
            className="w-full"
            loading={type.is_active ? 'Deactivating...' : 'Reactivating...'}
            success={{ title: type.is_active ? 'Room type deactivated' : 'Room type reactivated' }}
            error={{ title: 'Could not update room type' }}
          >
            <input type="hidden" name="id" value={type.id} />
            <input type="hidden" name="isActive" value={String(!type.is_active)} />
            <Button
              type="submit"
              size="sm"
              variant={type.is_active ? 'danger' : 'outline'}
              className="w-full sm:w-auto"
            >
              {type.is_active ? 'Deactivate' : 'Reactivate'}
            </Button>
          </CampusToastForm>
        </div>
      ))}
    </div>
  </Card>
);
