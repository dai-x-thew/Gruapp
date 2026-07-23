import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { OsmMap, type MapMarker } from '@/components/OsmMap';
import { SolicitudCard } from '@/components/SolicitudCard';
import { useAuth } from '@/context/AuthContext';
import { getCurrentLocation } from '@/lib/location';
import { supabase } from '@/lib/supabase';
import { haversineKm } from '@/lib/utils';
import { Solicitud } from '@/types/database';

export default function GruaPendientesScreen() {
  const { grua } = useAuth();
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('estado', 'pendiente')
      .is('grua_id', null)
      .order('created_at', { ascending: false });
    return data ?? [];
  }, []);

  useEffect(() => {
    let mounted = true;

    getCurrentLocation()
      .then((coords) => {
        if (mounted) setMyPos({ lat: coords.lat, lng: coords.lng });
      })
      .catch(() => {
        if (mounted && grua?.lat != null && grua?.lng != null) {
          setMyPos({ lat: grua.lat, lng: grua.lng });
        }
      });

    load().then((data) => {
      if (mounted) {
        setSolicitudes(data);
        setLoading(false);
      }
    });

    const channel = supabase
      .channel('grua-pendientes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'solicitudes' },
        async () => {
          const data = await load();
          if (mounted) setSolicitudes(data);
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [load, grua]);

  const handleAceptar = async (solicitud: Solicitud) => {
    if (!grua) {
      Alert.alert('Error', 'No se encontró tu perfil de grúa.');
      return;
    }

    setAcceptingId(solicitud.id);
    try {
      if (myPos) {
        await supabase
          .from('gruas')
          .update({ lat: myPos.lat, lng: myPos.lng })
          .eq('id', grua.id);
      }

      const { error } = await supabase
        .from('solicitudes')
        .update({ grua_id: grua.id, estado: 'aceptada' })
        .eq('id', solicitud.id)
        .eq('estado', 'pendiente');

      if (error) throw error;
      router.push(`/(grua)/solicitud/${solicitud.id}`);
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'No se pudo aceptar la solicitud.',
      );
    } finally {
      setAcceptingId(null);
    }
  };

  const refLat = myPos?.lat ?? grua?.lat ?? null;
  const refLng = myPos?.lng ?? grua?.lng ?? null;

  const distanciaTexto = (s: Solicitud) => {
    if (refLat == null || refLng == null) return 'Activa ubicación para ver distancia';
    const km = haversineKm(refLat, refLng, s.origen_lat, s.origen_lng);
    return `A ~${km.toFixed(1)} km de ti`;
  };

  const center = useMemo(() => {
    if (myPos) return myPos;
    if (solicitudes[0]) {
      return { lat: solicitudes[0].origen_lat, lng: solicitudes[0].origen_lng };
    }
    return { lat: grua?.lat ?? 13.6929, lng: grua?.lng ?? -89.2182 };
  }, [solicitudes, grua, myPos]);

  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = [];
    if (myPos) {
      list.push({
        id: 'yo',
        lat: myPos.lat,
        lng: myPos.lng,
        label: 'Tu ubicación GPS',
        color: '#7c3aed',
      });
    }
    solicitudes.forEach((s) => {
      list.push({
        id: s.id,
        lat: s.origen_lat,
        lng: s.origen_lng,
        label: `Pendiente #${s.id.slice(0, 6)}`,
        color: '#f59e0b',
      });
    });
    return list;
  }, [solicitudes, myPos]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <FlatList
        data={solicitudes}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4"
        ListHeaderComponent={
          <View className="mb-4">
            <Text className="text-gray-500 mb-2">
              Tu GPS + solicitudes pendientes (OpenStreetMap)
            </Text>
            <OsmMap center={center} markers={markers} height={220} />
          </View>
        }
        ListEmptyComponent={
          <Text className="text-gray-500 text-center mt-10">
            No hay solicitudes pendientes por ahora.
          </Text>
        }
        renderItem={({ item }) => (
          <SolicitudCard
            solicitud={item}
            subtitle={distanciaTexto(item)}
            action={
              <Button
                title="Aceptar servicio"
                onPress={() => handleAceptar(item)}
                loading={acceptingId === item.id}
              />
            }
          />
        )}
      />
    </View>
  );
}
