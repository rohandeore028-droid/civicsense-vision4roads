import type { Detection } from '../types';

interface DetectionOverlayProps {
  imageUrl: string;
  detections: Detection[];
  alt?: string;
}

export function DetectionOverlay({
  imageUrl,
  detections,
  alt = 'Civic issue detection preview',
}: DetectionOverlayProps) {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[#E6E4DD] bg-[#F7F6F2]">
      <img
        src={imageUrl}
        alt={alt}
        className="block w-full max-h-[380px] object-contain mx-auto"
      />
      {detections.map((det, idx) => {
        const [nx1, ny1, nx2, ny2] = det.norm_bbox || [0.15, 0.2, 0.75, 0.8];
        const left = `${(nx1 * 100).toFixed(2)}%`;
        const top = `${(ny1 * 100).toFixed(2)}%`;
        const width = `${((nx2 - nx1) * 100).toFixed(2)}%`;
        const height = `${((ny2 - ny1) * 100).toFixed(2)}%`;
        const color = det.color || '#1B3B2B';

        return (
          <div
            key={`${det.class_id}-${idx}`}
            style={{
              left,
              top,
              width,
              height,
              borderColor: color,
              boxShadow: `0 0 0 1px rgba(255,255,255,0.85), inset 0 0 10px ${color}22`,
            }}
            className="pointer-events-none absolute border-2 rounded-md"
          >
            <div
              style={{ backgroundColor: color }}
              className="absolute -top-6 left-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm"
            >
              <span>{det.class_name}</span>
              <span className="opacity-90">{Math.round(det.confidence * 100)}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
