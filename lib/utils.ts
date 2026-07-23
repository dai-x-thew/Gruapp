import { Taller } from '@/types/database';

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function sortTalleresByDistance(
  talleres: Taller[],
  originLat: number,
  originLng: number,
) {
  return talleres
    .map((taller) => ({
      ...taller,
      distancia_km:
        taller.lat != null && taller.lng != null
          ? haversineKm(originLat, originLng, taller.lat, taller.lng)
          : 999,
    }))
    .sort((a, b) => a.distancia_km - b.distancia_km);
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '—';
  return `$${amount.toFixed(2)}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('es-SV', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ESTADO_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  aceptada: 'Aceptada',
  en_camino: 'En camino',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

export const ESTADO_COLORS: Record<string, string> = {
  pendiente: 'bg-amber-100 text-amber-800',
  aceptada: 'bg-blue-100 text-blue-800',
  en_camino: 'bg-indigo-100 text-indigo-800',
  completada: 'bg-green-100 text-green-800',
  cancelada: 'bg-red-100 text-red-800',
};

/** Ubicaciones simuladas en San Salvador para el prototipo */
export const UBICACIONES_DEMO = [
  { label: 'Metrocentro San Salvador', lat: 13.6997, lng: -89.2244 },
  { label: 'Plaza Mundo', lat: 13.6769, lng: -89.2795 },
  { label: 'Multiplaza', lat: 13.6745, lng: -89.2532 },
  { label: 'Centro Histórico', lat: 13.6929, lng: -89.2182 },
];

export const PRECIO_BASE = 35;

export function estimatePrice(distanceKm: number): number {
  return Math.round((PRECIO_BASE + distanceKm * 2.5) * 100) / 100;
}
