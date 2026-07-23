import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SolicitudCard } from '@/components/SolicitudCard';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Solicitud } from '@/types/database';

export default function ClienteHistorialScreen() {
  const { profile } = useAuth();
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile) return [];
    const { data } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('cliente_id', profile.id)
      .order('created_at', { ascending: false });
    return data ?? [];
  }, [profile]);

  useEffect(() => {
    let mounted = true;

    load().then((data) => {
      if (mounted) {
        setSolicitudes(data);
        setLoading(false);
      }
    });

    const channel = supabase
      .channel('cliente-historial')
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
        ListEmptyComponent={
          <Text className="text-gray-500 text-center mt-10">
            Aún no tienes servicios anteriores.
          </Text>
        }
        renderItem={({ item }) => (
          <SolicitudCard
            solicitud={item}
            onPress={() => router.push(`/(cliente)/seguimiento/${item.id}`)}
          />
        )}
      />
    </View>
  );
}
