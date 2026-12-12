import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { CivicReport } from '../types';

function createPinIcon(color: string, size = 28) {
  return L.divIcon({
    className: 'cs-custom-pin',
    html: `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.65));">
      <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" stroke="#060D17" stroke-width="1.8">
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
        <circle cx="12" cy="9" r="2.6" fill="#060D17"/>
      </svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

const TILE_LAYERS = {
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    className: '',
  },
  dark: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    className: 'v4r-dark-gis-tiles',
  },
};

interface LocationPickerMapProps {
  coordinates: { lat: number; lng: number } | null;
  zoomTrigger?: number;
  onSelectCoordinates: (lat: number, lng: number) => void;
}

export function LocationPickerMap({
  coordinates,
  zoomTrigger = 0,
  onSelectCoordinates,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const callbackRef = useRef(onSelectCoordinates);
  const [layerMode, setLayerMode] = useState<'satellite' | 'dark'>('satellite');
  callbackRef.current = onSelectCoordinates;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = coordinates?.lat ?? 12.9716;
    const initialLng = coordinates?.lng ?? 77.5946;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: coordinates ? 16 : 12,
    });

    const tile = L.tileLayer(TILE_LAYERS.satellite.url, {
      attribution: TILE_LAYERS.satellite.attribution,
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      callbackRef.current(lat, lng);
    });

    mapRef.current = map;
    tileRef.current = tile;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);
    const initTimer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(initTimer);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !tileRef.current) return;
    map.removeLayer(tileRef.current);
    const cfg = TILE_LAYERS[layerMode];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      className: cfg.className,
      maxZoom: 19,
    }).addTo(map);
  }, [layerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coordinates) return;

    const pos: [number, number] = [coordinates.lat, coordinates.lng];
    if (!markerRef.current) {
      const marker = L.marker(pos, {
        icon: createPinIcon('#EA580C', 32),
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        callbackRef.current(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
      });

      markerRef.current = marker;
      map.setView(pos, Math.max(map.getZoom(), 16), { animate: true });
    } else {
      markerRef.current.setLatLng(pos);
      if (zoomTrigger > 0) {
        map.setView(pos, Math.max(map.getZoom(), 16), { animate: true });
      } else {
        map.panTo(pos, { animate: true });
      }
    }
  }, [coordinates?.lat, coordinates?.lng, zoomTrigger]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060D17]">
      <div className="absolute right-2.5 top-2.5 z-[400] flex rounded-lg border border-[#1C2E45] bg-[#0A1320]/90 p-0.5 text-[10px] backdrop-blur">
        <button
          type="button"
          onClick={() => setLayerMode('satellite')}
          className={`rounded-md px-2 py-1 font-medium transition ${
            layerMode === 'satellite' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
          }`}
        >
          Satellite
        </button>
        <button
          type="button"
          onClick={() => setLayerMode('dark')}
          className={`rounded-md px-2 py-1 font-medium transition ${
            layerMode === 'dark' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
          }`}
        >
          Dark GIS
        </button>
      </div>
      <div ref={containerRef} className="h-full min-h-[220px] w-full z-0" />
      <div className="absolute bottom-2 left-2.5 right-2.5 z-[400] flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1C2E45] bg-[#0A1320]/90 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur">
        <span>Click map or drag cyan pin to set exact spot</span>
        {coordinates && (
          <span className="font-mono text-cyan-400 font-medium">
            {coordinates.lat}, {coordinates.lng}
          </span>
        )}
      </div>
    </div>
  );
}

interface MunicipalIssuesMapProps {
  reports: CivicReport[];
  heightClass?: string;
  onSelectReport?: (report: CivicReport) => void;
  fitTrigger?: number;
}

const SEVERITY_COLORS: Record<string, string> = {
  Critical: '#EF4444',
  High: '#F97316',
  Medium: '#F59E0B',
  Low: '#10B981',
};

export function MunicipalIssuesMap({
  reports,
  heightClass = 'h-80',
  onSelectReport,
  fitTrigger = 0,
}: MunicipalIssuesMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const selectRef = useRef(onSelectReport);
  const hasFittedRef = useRef(false);
  const lastSignatureRef = useRef('');
  const [layerMode, setLayerMode] = useState<'satellite' | 'dark'>('satellite');
  selectRef.current = onSelectReport;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.9716, 77.5946],
      zoom: 12,
    });

    const tile = L.tileLayer(TILE_LAYERS.satellite.url, {
      attribution: TILE_LAYERS.satellite.attribution,
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileRef.current = tile;
    layerGroupRef.current = group;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
      hasFittedRef.current = false;
      lastSignatureRef.current = '';
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !tileRef.current) return;
    map.removeLayer(tileRef.current);
    const cfg = TILE_LAYERS[layerMode];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      className: cfg.className,
      maxZoom: 19,
    }).addTo(map);
  }, [layerMode]);

  // Allow explicit re-fit when filters change or user clicks Fit All Pins
  useEffect(() => {
    if (fitTrigger > 0) {
      hasFittedRef.current = false;
      lastSignatureRef.current = '';
    }
  }, [fitTrigger]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    const validReports = reports.filter(
      (r) => r.coordinates && Number.isFinite(r.coordinates.lat) && Number.isFinite(r.coordinates.lng)
    );

    const signature = validReports
      .map((r) => `${r.id}:${r.coordinates!.lat}:${r.coordinates!.lng}:${r.severity}:${r.status}`)
      .join('|');

    if (signature === lastSignatureRef.current && hasFittedRef.current) {
      return;
    }
    lastSignatureRef.current = signature;

    group.clearLayers();
    if (validReports.length === 0) return;

    const bounds: [number, number][] = [];

    for (const rep of validReports) {
      const lat = rep.coordinates!.lat;
      const lng = rep.coordinates!.lng;
      bounds.push([lat, lng]);

      const pinColor = SEVERITY_COLORS[rep.severity] || '#22D3EE';
      const marker = L.marker([lat, lng], {
        icon: createPinIcon(pinColor, 30),
      }).addTo(group);

      const container = document.createElement('div');
      container.style.minWidth = '210px';
      container.style.fontFamily = 'Inter, system-ui, sans-serif';
      container.innerHTML = `
        <div style="font-size:11px;font-weight:700;color:#22D3EE;margin-bottom:2px;">${rep.id} · P-${rep.priorityScore ?? 50} (${rep.severity})</div>
        <div style="font-size:13px;font-weight:600;color:#F8FAFC;margin-bottom:4px;">${rep.primaryClassName}</div>
        <div style="font-size:11px;color:#CBD5E1;margin-bottom:3px;">${rep.location}</div>
        <div style="font-size:11px;color:#94A3B8;margin-bottom:8px;">${rep.ward} · ${rep.status}</div>
      `;

      if (selectRef.current) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Inspect & Dispatch';
        btn.style.cssText =
          'background:#06B6D4;color:#060D17;border:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;width:100%;';
        btn.onclick = () => selectRef.current?.(rep);
        container.appendChild(btn);
      }

      marker.bindPopup(container);
    }

    // Only fit bounds on initial load or explicit filter/reset, never on idle background polling
    if (!hasFittedRef.current) {
      hasFittedRef.current = true;
      if (bounds.length === 1) {
        map.setView(bounds[0], 16);
      } else {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      }
    }
  }, [reports]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060D17]">
      <div className="absolute right-3 top-3 z-[400] flex rounded-lg border border-[#1C2E45] bg-[#0A1320]/90 p-0.5 text-[11px] backdrop-blur shadow-lg">
        <button
          type="button"
          onClick={() => setLayerMode('satellite')}
          className={`rounded-md px-2.5 py-1 font-medium transition ${
            layerMode === 'satellite' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Satellite
        </button>
        <button
          type="button"
          onClick={() => setLayerMode('dark')}
          className={`rounded-md px-2.5 py-1 font-medium transition ${
            layerMode === 'dark' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Dark GIS
        </button>
      </div>
      <div ref={containerRef} className={`${heightClass} w-full z-0`} />
    </div>
  );
}
