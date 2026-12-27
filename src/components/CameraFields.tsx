import { RESOLUTIONS, type ResolutionId } from '@/features/camera/constraints';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { Select, Switch } from './fields';

/** Phones expose front and rear cameras by direction, which survives without a device list. */
const FACING = { front: 'facing:user', rear: 'facing:environment' } as const;

const RESOLUTION_OPTIONS = (Object.keys(RESOLUTIONS) as ResolutionId[]).map((id) => ({
  value: id,
  label: `${RESOLUTIONS[id].label} (${RESOLUTIONS[id].width} × ${RESOLUTIONS[id].height})`,
}));

export function CameraFields({ disabled = false }: { disabled?: boolean }) {
  const devices = useSession((s) => s.devices);
  const camera = useSession((s) => s.camera);
  const { deviceId, facingMode, resolution, mirror, update } = useSettings();
  const actual = camera.status === 'live' ? camera.settings : null;

  const isHandheld = matchMedia('(pointer: coarse)').matches;
  const options = [
    { value: '', label: 'Default camera' },
    ...(isHandheld
      ? [
          { value: FACING.front, label: 'Front camera' },
          { value: FACING.rear, label: 'Rear camera' },
        ]
      : []),
    ...devices.map((device) => ({ value: device.deviceId, label: device.label })),
  ];
  const selected =
    deviceId ??
    (facingMode === 'environment' ? FACING.rear : facingMode === 'user' ? FACING.front : '');

  const chooseCamera = (value: string) => {
    if (value === FACING.rear) {
      update({ deviceId: undefined, facingMode: 'environment', mirror: false });
    } else if (value === FACING.front) {
      update({ deviceId: undefined, facingMode: 'user', mirror: true });
    } else {
      update({ deviceId: value || undefined, facingMode: undefined });
    }
  };

  const wanted = RESOLUTIONS[resolution];
  const isLower = actual !== null && actual.height < wanted.height && actual.width < wanted.width;

  return (
    <>
      <Select
        label="Camera"
        value={options.some((o) => o.value === selected) ? selected : ''}
        options={options}
        onChange={chooseCamera}
        disabled={disabled}
      />
      <Select
        label="Resolution"
        value={resolution}
        options={RESOLUTION_OPTIONS}
        onChange={(value) => update({ resolution: value })}
        disabled={disabled}
      />
      {actual && (
        <p className="text-sm leading-snug text-muted">
          The camera is sending{' '}
          <span className="tabular text-ink">
            {actual.width} × {actual.height}
            {actual.frameRate ? ` at ${Math.round(actual.frameRate)} FPS` : ''}
          </span>
          {isLower && '. It does not offer the resolution you chose.'}
        </p>
      )}
      <Switch
        label="Mirror the picture"
        checked={mirror}
        onChange={(value) => update({ mirror: value })}
      />
    </>
  );
}
