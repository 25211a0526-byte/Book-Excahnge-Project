import { useState } from 'react';
import { LocateFixed, MapPin, Navigation } from 'lucide-react';
import { DeliveryOrder } from '../types';
import { formatInr, formatTimeShort } from '../utils/storage';

interface LocationTrackerProps {
  order: DeliveryOrder;
  onUpdateLocation: (
    orderId: string,
    payload: { progress?: number; lat?: number; lng?: number; label?: string }
  ) => Promise<void>;
}

const CHECKPOINTS = [
  { progress: 10, label: 'Picked up' },
  { progress: 45, label: 'In transit' },
  { progress: 78, label: 'Near drop-off' },
  { progress: 100, label: 'At destination' },
];

export function LocationTracker({
  order,
  onUpdateLocation,
}: LocationTrackerProps) {
  const [updating, setUpdating] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const isReturnPhase =
    order.stage === 'return_transit' || order.stage === 'returned';
  const startLabel = isReturnPhase
    ? order.deliveryAddress
    : order.pickupCoords.label || 'Pickup point';
  const endLabel = isReturnPhase
    ? order.pickupCoords.label || 'Owner shelf'
    : order.dropoffCoords.label || 'Drop-off';

  const progress = Math.min(100, Math.max(0, order.routeProgress ?? 0));

  // Route SVG geometry (clean quadratic curve from x=56,y=92 to x=544,y=54)
  const x0 = 56;
  const y0 = 96;
  const cx = 300;
  const cy = 22;
  const x2 = 544;
  const y2 = 64;

  const t = progress / 100;
  const markerX =
    (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x2;
  const markerY =
    (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y2;

  const pathD = `M ${x0} ${y0} Q ${cx} ${cy} ${x2} ${y2}`;

  const handleCheckpoint = async (pct: number, label: string) => {
    setUpdating(true);
    setGpsNotice(null);
    try {
      await onUpdateLocation(order.id, { progress: pct, label });
    } finally {
      setUpdating(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsNotice('Location services are unavailable in this browser.');
      return;
    }
    setUpdating(true);
    setGpsNotice('Reading device GPS coordinates…');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await onUpdateLocation(order.id, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            progress: Math.min(95, Math.max(15, progress)),
            label: 'Live GPS pin',
          });
          setGpsNotice('Courier pin updated from your device location.');
        } catch {
          setGpsNotice('Unable to update location.');
        } finally {
          setUpdating(false);
        }
      },
      () => {
        setUpdating(false);
        setGpsNotice('Location permission declined. Use route checkpoints below.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="mt-5 rounded-md border border-line bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <Navigation className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
          <span className="font-semibold text-ink">Live location trace</span>
          <span className="text-ink-subtle" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-ink-muted">
            {order.distanceKm.toFixed(1)} km
          </span>
          <span className="text-ink-subtle" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-ink-muted">
            {formatInr(order.deliveryFeeInr)} delivery (₹0 book)
          </span>
        </div>

        <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
          Updated {formatTimeShort(order.lastLocationUpdate)}
        </span>
      </div>

      {/* Vector Route Map */}
      <div className="mt-3 overflow-hidden rounded-md border border-line bg-surface">
        <svg
          viewBox="0 0 600 140"
          className="h-[132px] w-full"
          role="img"
          aria-label={`Live courier route from ${startLabel} to ${endLabel}, ${progress}% complete`}
        >
          {/* Subtle architectural coordinate grid */}
          <defs>
            <pattern
              id={`grid-${order.id}`}
              width="30"
              height="30"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 30 0 L 0 0 0 30"
                fill="none"
                stroke="#ecece7"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="600" height="140" fill={`url(#grid-${order.id})`} />

          {/* Planned route */}
          <path
            d={pathD}
            fill="none"
            stroke="#d0d0ca"
            strokeWidth="3"
            strokeDasharray="6 5"
            strokeLinecap="round"
          />

          {/* Completed route segment (approximated via pathLength) */}
          <path
            d={pathD}
            fill="none"
            stroke="#1b4332"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${progress} 100`}
          />

          {/* Pickup Node */}
          <circle cx={x0} cy={y0} r="6" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
          <text
            x={x0}
            y={y0 + 20}
            fontSize="10"
            fill="#575752"
            textAnchor="start"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            {startLabel.slice(0, 22)}
          </text>

          {/* Destination Node */}
          <circle cx={x2} cy={y2} r="6" fill="#ffffff" stroke="#1b4332" strokeWidth="2.5" />
          <text
            x={x2}
            y={y2 + 20}
            fontSize="10"
            fill="#575752"
            textAnchor="end"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            {endLabel.slice(0, 22)}
          </text>

          {/* Live Courier Marker */}
          <circle
            cx={markerX}
            cy={markerY}
            r="11"
            fill="#1b4332"
            opacity="0.16"
          />
          <circle
            cx={markerX}
            cy={markerY}
            r="6.5"
            fill="#1b4332"
            stroke="#ffffff"
            strokeWidth="2"
          />
          <text
            x={markerX}
            y={markerY - 14}
            fontSize="10"
            fontWeight="600"
            fill="#18181b"
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
          >
            {progress}%
          </text>
        </svg>
      </div>

      {/* Coordinates & Interactive Update Controls */}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ink-muted">
          <MapPin className="h-3.5 w-3.5 text-forest shrink-0" aria-hidden="true" />
          <span>
            {order.courierCoords.lat.toFixed(4)}, {order.courierCoords.lng.toFixed(4)}
          </span>
          {order.courierCoords.label && (
            <span className="font-sans text-ink-subtle">
              ({order.courierCoords.label})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {order.stage !== 'returned' && (
            <>
              {CHECKPOINTS.map((cp) => (
                <button
                  key={cp.progress}
                  type="button"
                  disabled={updating}
                  onClick={() => handleCheckpoint(cp.progress, cp.label)}
                  className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-50 ${
                    Math.abs(progress - cp.progress) <= 8
                      ? 'border-forest bg-forest-soft text-forest'
                      : 'border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {cp.label}
                </button>
              ))}
              <button
                type="button"
                disabled={updating}
                onClick={handleUseGps}
                className="inline-flex items-center gap-1 rounded border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink cursor-pointer hover:bg-surface-muted disabled:opacity-50"
              >
                <LocateFixed className="h-3 w-3" aria-hidden="true" />
                Use GPS
              </button>
            </>
          )}
        </div>
      </div>

      {gpsNotice && (
        <p className="mt-2 text-[11px] text-ink-muted">{gpsNotice}</p>
      )}
    </div>
  );
}
