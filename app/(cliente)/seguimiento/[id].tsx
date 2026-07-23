import { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { OsmMap, type MapMarker } from '@/components/OsmMap';
import { ProgressSteps, StatusBadge } from '@/components/StatusBadge';
import { useSolicitudRealtime } from '@/hooks/useSolicitudRealtime';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function SeguimientoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { solicitud, loading } = useSolicitudRealtime(id ?? null);

  const markers: MapMarker[] = useMemo(() => {
    if (!solicitud) return [];
    const list: MapMarker[] = [
      {
        id: 'origen',
        lat: solicitud.origen_lat,
        lng: solicitud.origen_lng,
        label: 'Origen',
        color: '#2563eb',
      },
    ];
    if (solicitud.destino_lat != null && solicitud.destino_lng != null) {
      list.push({
        id: 'destino',
        lat: solicitud.destino_lat,
        lng: solicitud.destino_lng,
        label: 'Destino (taller)',
        color: '#16a34a',
      });
    }
    return list;
  }, [solicitud]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!solicitud) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50 p-6">
        <Text className="text-gray-500 text-center">Solicitud no encontrada.</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerClassName="p-4">
      <View className="bg-white rounded-2xl p-5 border border-gray-100 mb-4">
        <View className="flex-row justify-between items-center mb-4">
          <Text className="text-xl font-bold text-gray-900">Seguimiento en vivo</Text>
          <StatusBadge estado={solicitud.estado} />
        </View>

        <View className="flex-row items-center mb-2">
          <View className="w-2 h-2 rounded-full bg-green-500 mr-2" />
          <Text className="text-green-700 text-sm font-medium">Actualización en tiempo real</Text>
        </View>

        <ProgressSteps estado={solicitud.estado} />

        <Text className="text-sm font-medium text-gray-700 mb-2 mt-2">Mapa del servicio</Text>
        <OsmMap
          center={{ lat: solicitud.origen_lat, lng: solicitud.origen_lng }}
          markers={markers}
          height={240}
        />

        <View className="gap-3 mt-4">
          <InfoRow label="ID" value={solicitud.id.slice(0, 8)} />
          <InfoRow label="Creada" value={formatDate(solicitud.created_at)} />
          <InfoRow label="Actualizada" value={formatDate(solicitud.updated_at)} />
          <InfoRow label="Precio" value={formatCurrency(solicitud.precio_total)} />
          <InfoRow
            label="Origen"
            value={`${solicitud.origen_lat.toFixed(4)}, ${solicitud.origen_lng.toFixed(4)}`}
          />
          {solicitud.grua_id ? (
            <InfoRow label="Grúa asignada" value={solicitud.grua_id.slice(0, 8)} />
          ) : (
            <Text className="text-amber-600 text-sm">
              Esperando que una grúa acepte tu solicitud…
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between">
      <Text className="text-gray-500">{label}</Text>
      <Text className="text-gray-900 font-medium">{value}</Text>
    </View>
  );
}
