import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { SolicitudCard } from '@/components/SolicitudCard';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Solicitud } from '@/types/database';

export default function TallerSolicitudesScreen() {
  const { taller } = useAuth();
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!taller) return [];
    const { data } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('taller_referente_id', taller.id)
      .order('created_at', { ascending: false });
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
      .channel('taller-solicitudes')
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
          <Text className="text-gray-500 mb-4">
            Solicitudes que referiste a tus clientes
          </Text>
        }
        ListEmptyComponent={
          <Text className="text-gray-500 text-center mt-10">
            Aún no has referido solicitudes. Usa la pestaña "Pedir" para crear una.
          </Text>
        }
        renderItem={({ item }) => (
          <SolicitudCard
            solicitud={item}
            subtitle={
              item.cliente_nombre_externo
                ? `Cliente: ${item.cliente_nombre_externo}`
                : undefined
            }
          />
        )}
      />
    </View>
  );
}
