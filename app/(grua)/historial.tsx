import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SolicitudCard } from '@/components/SolicitudCard';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatCurrency } from '@/lib/utils';
import { Solicitud } from '@/types/database';

export default function GruaHistorialScreen() {
  const { grua } = useAuth();
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!grua) return [];
    const { data } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('grua_id', grua.id)
      .order('created_at', { ascending: false });
    return data ?? [];
  }, [grua]);

  useEffect(() => {
    let mounted = true;

    load().then((data) => {
      if (mounted) {
        setSolicitudes(data);
        setLoading(false);
      }
    });

    const channel = supabase
      .channel('grua-historial')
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

  const ganancias = useMemo(
    () =>
      solicitudes
        .filter((s) => s.estado === 'completada')
        .reduce((sum, s) => sum + (s.precio_total ?? 0), 0),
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
      <View className="bg-brand-600 mx-4 mt-4 rounded-2xl p-5">
        <Text className="text-brand-100 text-sm">Ganancias totales (demo)</Text>
        <Text className="text-white text-3xl font-bold mt-1">{formatCurrency(ganancias)}</Text>
        <Text className="text-brand-100 text-xs mt-2">
          {solicitudes.filter((s) => s.estado === 'completada').length} servicios completados
        </Text>
      </View>

      <FlatList
        data={solicitudes}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4"
        ListEmptyComponent={
          <Text className="text-gray-500 text-center mt-10">
            Aún no has completado servicios.
          </Text>
        }
        renderItem={({ item }) => (
          <SolicitudCard
            solicitud={item}
            onPress={() =>
              item.estado !== 'pendiente'
                ? router.push(`/(grua)/solicitud/${item.id}`)
                : undefined
            }
          />
        )}
      />
    </View>
  );
}
