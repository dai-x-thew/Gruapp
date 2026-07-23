import { useEffect, useState } from 'react';
import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Solicitud } from '@/types/database';

export function useSolicitudRealtime(solicitudId: string | null) {
  const [solicitud, setSolicitud] = useState<Solicitud | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!solicitudId) {
      setSolicitud(null);
      setLoading(false);
      return;
    }

    let mounted = true;

    const fetchSolicitud = async () => {
      const { data, error } = await supabase
        .from('solicitudes')
        .select('*')
        .eq('id', solicitudId)
        .single();

      if (mounted) {
        if (!error) setSolicitud(data);
        setLoading(false);
      }
    };

    fetchSolicitud();

    const channel = supabase
      .channel(`solicitud-${solicitudId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'solicitudes',
          filter: `id=eq.${solicitudId}`,
        },
        (payload: RealtimePostgresChangesPayload<Solicitud>) => {
          if (payload.eventType === 'DELETE') {
            setSolicitud(null);
          } else if (payload.new) {
            setSolicitud(payload.new as Solicitud);
          }
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [solicitudId]);

  return { solicitud, loading, setSolicitud };
}

export function useSolicitudesListRealtime(
  fetchList: () => Promise<Solicitud[]>,
  channelName: string,
) {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);
      const data = await fetchList();
      if (mounted) {
        setSolicitudes(data);
        setLoading(false);
      }
    };

    load();

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'solicitudes' },
        () => {
          setRefreshKey((k) => k + 1);
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [fetchList, channelName, refreshKey]);

  return { solicitudes, loading, refresh: () => setRefreshKey((k) => k + 1) };
}
