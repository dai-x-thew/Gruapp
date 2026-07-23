import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { SolicitudCard } from '@/components/SolicitudCard';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatCurrency } from '@/lib/utils';
import { Solicitud } from '@/types/database';

export default function TallerComisionesScreen() {
  const { taller } = useAuth();
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!taller) return [];
    const { data } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('taller_destino_id', taller.id)
      .eq('estado', 'completada')
      .order('updated_at', { ascending: false });
    return data ?? [];
  }, [taller]);

  useEffect(() => {
    let mounted = true;

    load().then((data) => {
      if (mounted) {
        setSolicitudes(data);
        setLoading(false);
      }
    });

    const channel = supabase
      .channel('taller-comisiones')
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
  }, [load]);

  const totalComisiones = useMemo(
    () => solicitudes.reduce((sum, s) => sum + (s.comision_taller ?? 0), 0),
    [solicitudes],
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <View className="bg-green-600 mx-4 mt-4 rounded-2xl p-5">
        <Text className="text-green-100 text-sm">Comisiones acumuladas</Text>
        <Text className="text-white text-3xl font-bold mt-1">
          {formatCurrency(totalComisiones)}
        </Text>
        <Text className="text-green-100 text-xs mt-2">
          {solicitudes.length} servicio{solicitudes.length === 1 ? '' : 's'} completado
          {solicitudes.length === 1 ? '' : 's'}
        </Text>
      </View>

      <FlatList
        data={solicitudes}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4"
        ListHeaderComponent={
          <Text className="text-gray-500 mb-2">Servicios completados con comisión</Text>
        }
        ListEmptyComponent={
          <Text className="text-gray-500 text-center mt-10">
            Aún no tienes comisiones. Se calculan al completar servicios con destino a tu taller.
          </Text>
        }
        renderItem={({ item }) => (
          <SolicitudCard
            solicitud={item}
            subtitle={`Comisión: ${formatCurrency(item.comision_taller)}`}
          />
        )}
      />
    </View>
  );
}
