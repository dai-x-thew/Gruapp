import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Button } from '@/components/Button';
import { OsmMap, type MapMarker } from '@/components/OsmMap';
import { ProgressSteps, StatusBadge } from '@/components/StatusBadge';
import { useSolicitudRealtime } from '@/hooks/useSolicitudRealtime';
import { supabase } from '@/lib/supabase';
import { formatCurrency, formatDate } from '@/lib/utils';
import { EstadoSolicitud } from '@/types/database';

const NEXT_STATE: Partial<Record<EstadoSolicitud, EstadoSolicitud>> = {
  aceptada: 'en_camino',
  en_camino: 'completada',
};

const ACTION_LABELS: Partial<Record<EstadoSolicitud, string>> = {
  aceptada: 'Marcar en camino',
  en_camino: 'Completar servicio',
};

export default function GruaSolicitudScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { solicitud, loading } = useSolicitudRealtime(id ?? null);
  const [updating, setUpdating] = useState(false);

  const markers: MapMarker[] = useMemo(() => {
    if (!solicitud) return [];
    const list: MapMarker[] = [
      {
        id: 'origen',
        lat: solicitud.origen_lat,
        lng: solicitud.origen_lng,
        label: 'Recoger vehículo',
        color: '#2563eb',
      },
    ];
    if (solicitud.destino_lat != null && solicitud.destino_lng != null) {
      list.push({
        id: 'destino',
        lat: solicitud.destino_lat,
        lng: solicitud.destino_lng,
        label: 'Llevar a taller',
        color: '#16a34a',
      });
    }
    return list;
  }, [solicitud]);

  const avanzarEstado = async () => {
    if (!solicitud) return;
    const next = NEXT_STATE[solicitud.estado];
    if (!next) return;

    setUpdating(true);
    try {
      const { error } = await supabase
        .from('solicitudes')
        .update({ estado: next })
        .eq('id', solicitud.id);

      if (error) throw error;

      if (next === 'completada') {
        Alert.alert('Servicio completado', '¡Buen trabajo!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'No se pudo actualizar el estado.',
      );
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!solicitud) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <Text className="text-gray-500">Solicitud no encontrada.</Text>
      </View>
    );
  }

  const canAdvance = solicitud.estado in NEXT_STATE;

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerClassName="p-4">
      <View className="bg-white rounded-2xl p-5 border border-gray-100">
        <View className="flex-row justify-between items-center mb-4">
          <Text className="text-xl font-bold text-gray-900">Servicio activo</Text>
          <StatusBadge estado={solicitud.estado} />
        </View>

        <ProgressSteps estado={solicitud.estado} />

        <Text className="text-sm font-medium text-gray-700 mb-2">Ruta en el mapa</Text>
        <OsmMap
          center={{ lat: solicitud.origen_lat, lng: solicitud.origen_lng }}
          markers={markers}
          height={240}
        />

        <View className="gap-2 my-4">
          <Text className="text-gray-500">
            Origen: {solicitud.origen_lat.toFixed(4)}, {solicitud.origen_lng.toFixed(4)}
          </Text>
          <Text className="text-gray-500">Creada: {formatDate(solicitud.created_at)}</Text>
          <Text className="text-brand-700 font-bold text-xl">
            {formatCurrency(solicitud.precio_total)}
          </Text>
        </View>

        {canAdvance ? (
          <Button
            title={ACTION_LABELS[solicitud.estado] ?? 'Avanzar'}
            onPress={avanzarEstado}
            loading={updating}
          />
        ) : solicitud.estado === 'completada' ? (
          <Text className="text-green-600 font-medium text-center">
            Este servicio ya fue completado.
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}
