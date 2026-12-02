/**
 * FoodMap — Part 4
 * Interactive Leaflet + OpenStreetMap map showing providers, NGOs,
 * and active surplus food listings from real database coordinates.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Layers, RefreshCw, Info } from 'lucide-react';
import { analytics as analyticsApi } from '../../services/api';
import DashboardStatusBanner from '../dashboard/DashboardStatusBanner';

// Leaflet is loaded via CDN to keep bundle size optimal.
// We inject the CSS link once and use window.L.
let leafletLoaded = false;
function ensureLeaflet() {
  if (leafletLoaded || (typeof window !== 'undefined' && window.L)) {
    leafletLoaded = true;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    // CSS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    // JS
    if (!document.getElementById('leaflet-js')) {
      const script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => { leafletLoaded = true; resolve(); };
      script.onerror = reject;
      document.head.appendChild(script);
    } else {
      resolve();
    }
  });
}

const LEGEND_ITEMS = [
  { color: '#176B45', label: 'Food Provider' },
  { color: '#F29D38', label: 'NGO / Charity' },
  { color: '#E74C3C', label: 'Surplus Food' },
];

export default function FoodMap({ height = 480 }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const [mapData, setMapData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [layers, setLayers] = useState({ providers: true, ngos: true, surplus: true });
  const markerRefs = useRef({ providers: [], ngos: [], surplus: [] });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.mapData();
      setMapData(res);
    } catch (err) {
      setError(err.message || 'Failed to load map data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    ensureLeaflet().then(() => {
      if (!mapRef.current || mapInstance.current) return;
      const L = window.L;
      const map = L.map(mapRef.current, { zoomControl: true }).setView([30.3753, 69.3451], 5);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);
      mapInstance.current = map;
    }).catch(() => setError('Failed to load Leaflet map library.'));
    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  // Add/remove markers when data or layer toggles change
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !mapData || !window.L) return;
    const L = window.L;

    const makeIcon = (color, size = 10) =>
      L.divIcon({
        className: '',
        html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

    // Clear existing markers
    Object.values(markerRefs.current).flat().forEach((m) => map.removeLayer(m));
    markerRefs.current = { providers: [], ngos: [], surplus: [] };

    if (layers.providers) {
      (mapData.providers || []).forEach((p) => {
        const m = L.marker([p.latitude, p.longitude], { icon: makeIcon('#176B45', 12) })
          .addTo(map)
          .bindPopup(`<b>🏭 ${p.name}</b><br/>${p.city || ''}<br/>${p.address || ''}<br/><span style="color:#176B45">Provider</span>`);
        markerRefs.current.providers.push(m);
      });
    }
    if (layers.ngos) {
      (mapData.ngos || []).forEach((n) => {
        const m = L.marker([n.latitude, n.longitude], { icon: makeIcon('#F29D38', 12) })
          .addTo(map)
          .bindPopup(`<b>🤝 ${n.name}</b><br/>${n.city || ''}<br/>Capacity: ${n.capacity || 'N/A'}<br/><span style="color:#F29D38">NGO</span>`);
        markerRefs.current.ngos.push(m);
      });
    }
    if (layers.surplus) {
      (mapData.surplus_listings || []).forEach((s) => {
        const m = L.marker([s.latitude, s.longitude], { icon: makeIcon('#E74C3C', 14) })
          .addTo(map)
          .bindPopup(
            `<b>🍱 ${s.food_name}</b><br/>Category: ${s.category}<br/>Qty: ${s.quantity} ${s.unit}<br/>` +
            `${s.pickup_location || ''}<br/>Expires: ${s.expiry_datetime ? s.expiry_datetime.slice(0, 10) : 'N/A'}<br/>` +
            `<span style="color:#E74C3C">Active Surplus</span>`
          );
        markerRefs.current.surplus.push(m);
      });
    }
  }, [mapData, layers]);

  const totalPoints = (mapData?.providers?.length || 0) + (mapData?.ngos?.length || 0) + (mapData?.surplus_listings?.length || 0);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <Layers className="text-green-700 w-5 h-5" />
        {Object.entries(layers).map(([key, on]) => (
          <button
            key={key}
            onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              on ? 'bg-green-700 text-white border-green-700' : 'bg-white text-gray-500 border-gray-200'
            }`}
          >
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
        <button onClick={loadData} className="ml-auto flex items-center gap-1 text-sm text-green-700 hover:text-green-900 font-medium">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <DashboardStatusBanner loading={loading} error={error} onRetry={loadData} />

      {/* Map */}
      <div className="relative rounded-xl overflow-hidden border border-green-100" style={{ height }}>
        <div ref={mapRef} style={{ width: '100%', height: '100%', zIndex: 1 }} />

        {/* Legend */}
        <div className="absolute bottom-3 left-3 bg-white bg-opacity-95 rounded-lg p-3 shadow-md z-10">
          {LEGEND_ITEMS.map(({ color, label }) => (
            <div key={label} className="flex items-center gap-2 mb-1 last:mb-0">
              <div className="w-3 h-3 rounded-full border border-white shadow-sm flex-shrink-0" style={{ background: color }} />
              <span className="text-xs text-gray-600">{label}</span>
            </div>
          ))}
        </div>

        {/* Attribution / no data notice */}
        {!loading && !error && totalPoints === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-70 z-10">
            <div className="text-center p-6">
              <MapPin className="w-10 h-10 mx-auto mb-2 text-gray-300" />
              <p className="text-sm text-gray-500">No geolocated records found.</p>
              <p className="text-xs text-gray-400 mt-1">
                Map markers appear when provider/NGO profiles have latitude/longitude coordinates.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Stats row */}
      {!loading && !error && mapData && (
        <div className="flex flex-wrap gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-700" />{mapData.providers?.length ?? 0} Providers with coordinates</span>
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-orange-400" />{mapData.ngos?.length ?? 0} NGOs with coordinates</span>
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" />{mapData.surplus_listings?.length ?? 0} Active surplus listings</span>
          <span className="flex items-center gap-1 ml-auto text-gray-400"><Info className="w-3 h-3" /> OpenStreetMap · Leaflet</span>
        </div>
      )}
    </div>
  );
}
