import { useEffect, useMemo } from 'react';
import { Text, View } from 'react-native';

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  color?: string;
};

type OsmMapProps = {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  /** Si es true, el usuario puede tocar el mapa para elegir coordenadas */
  selectable?: boolean;
  onSelect?: (coords: { lat: number; lng: number }) => void;
  height?: number;
  className?: string;
};

function buildHtml(
  center: { lat: number; lng: number },
  zoom: number,
  markers: MapMarker[],
  selectable: boolean,
) {
  const markersJson = JSON.stringify(markers);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin:0; padding:0; height:100%; width:100%; background:#e5e7eb; }
    .leaflet-control-attribution { font-size: 10px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const center = [${center.lat}, ${center.lng}];
    const markers = ${markersJson};
    const selectable = ${selectable ? 'true' : 'false'};
    const map = L.map('map', { zoomControl: true }).setView(center, ${zoom});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    function renderMarkers(list) {
      layer.clearLayers();
      list.forEach(function(m) {
        const color = m.color || '#2563eb';
        const icon = L.divIcon({
          className: '',
          html: '<div style="background:' + color + ';width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        });
        const marker = L.marker([m.lat, m.lng], { icon: icon }).addTo(layer);
        if (m.label) marker.bindPopup(m.label);
      });
    }
    renderMarkers(markers);

    if (selectable) {
      let pickMarker = null;
      map.on('click', function(e) {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        if (pickMarker) map.removeLayer(pickMarker);
        pickMarker = L.marker([lat, lng]).addTo(map);
        // Web: comunicar al padre del iframe (no hay ReactNativeWebView)
        window.parent.postMessage(JSON.stringify({ type: 'select', lat: lat, lng: lng }), '*');
      });
    }

    setTimeout(function() { map.invalidateSize(); }, 200);
  </script>
</body>
</html>`;
}

/**
 * Versión web de OsmMap: usa iframe + Leaflet/OSM (misma API que OsmMap.tsx).
 * Metro/Expo resuelve automáticamente este archivo en plataforma web.
 */
export function OsmMap({
  center,
  zoom = 13,
  markers = [],
  selectable = false,
  onSelect,
  height = 220,
  className,
}: OsmMapProps) {
  const html = useMemo(
    () => buildHtml(center, zoom, markers, selectable),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      center.lat,
      center.lng,
      zoom,
      selectable,
      JSON.stringify(markers.map((m) => [m.id, m.lat, m.lng, m.label, m.color])),
    ],
  );

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      try {
        const raw = event.data;
        const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (data?.type === 'select' && typeof data.lat === 'number' && typeof data.lng === 'number') {
          onSelect?.({ lat: data.lat, lng: data.lng });
        }
      } catch {
        // ignore malformed messages
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onSelect]);

  return (
    <View
      className={`overflow-hidden rounded-2xl border border-gray-200 bg-gray-100 ${className ?? ''}`}
      style={{ height }}
    >
      {/* iframe nativo del navegador — evita react-native-webview en web */}
      <iframe
        title="OpenStreetMap"
        srcDoc={html}
        style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
        sandbox="allow-scripts allow-same-origin"
      />
      <Text className="absolute bottom-1 right-2 text-[9px] text-gray-500 bg-white/80 px-1 rounded">
        © OpenStreetMap
      </Text>
    </View>
  );
}
