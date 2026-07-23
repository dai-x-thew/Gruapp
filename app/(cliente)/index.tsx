import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/Card';
import { LocationPicker, type PickedLocation } from '@/components/LocationPicker';
import type { MapMarker } from '@/components/OsmMap';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/lib/alert';
import { searchAddress } from '@/lib/geocoding';
import { supabase } from '@/lib/supabase';
import { estimatePrice, sortTalleresByDistance } from '@/lib/utils';
import { Taller, TallerWithDistance } from '@/types/database';

const TALLER_CONF_KEY = 'gruapp_taller_confianza';
const DEFAULT: PickedLocation = {
  lat: 13.6929,
  lng: -89.2182,
  address: 'San Salvador, El Salvador',
};

type DestinoMode = 'confianza' | 'cercano';

export default function ClientePedirScreen() {
  const { profile } = useAuth();
  const [origen, setOrigen] = useState<PickedLocation>(DEFAULT);
  const [talleres, setTalleres] = useState<TallerWithDistance[]>([]);
  const [tallerConfianza, setTallerConfianza] = useState<Taller | null>(null);
  const [destinoMode, setDestinoMode] = useState<DestinoMode>('cercano');
  const [selectedTaller, setSelectedTaller] = useState<Taller | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Búsqueda de dirección para taller de confianza / cercanos
  const [tallerQuery, setTallerQuery] = useState('');
  const [tallerSearchLoading, setTallerSearchLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('talleres').select('*');
      if (data) {
        const sorted = sortTalleresByDistance(data, origen.lat, origen.lng);
        setTalleres(sorted);
        setSelectedTaller((prev) => {
          if (prev && sorted.some((t) => t.id === prev.id)) {
            return sorted.find((t) => t.id === prev.id) ?? sorted[0] ?? null;
          }
          return sorted[0] ?? null;
        });
      }

      const savedId = await AsyncStorage.getItem(TALLER_CONF_KEY);
      if (savedId && data) {
        const saved = data.find((t) => t.id === savedId) ?? null;
        setTallerConfianza(saved);
        if (saved) setDestinoMode('confianza');
      }
    };
    load();
  }, [origen.lat, origen.lng]);

  const guardarTallerConfianza = useCallback(async (taller: Taller) => {
    await AsyncStorage.setItem(TALLER_CONF_KEY, taller.id);
    setTallerConfianza(taller);
    setDestinoMode('confianza');
    showAlert('Guardado', `${taller.nombre_taller} es ahora tu taller de confianza.`);
  }, []);

  /** Busca una dirección OSM y selecciona el taller más cercano a ese punto. */
  const buscarTallerPorDireccion = async () => {
    if (tallerQuery.trim().length < 3) {
      showAlert('Dirección', 'Escribe al menos 3 caracteres para buscar.');
      return;
    }
    setTallerSearchLoading(true);
    try {
      const results = await searchAddress(tallerQuery, { countrycodes: 'sv', limit: 1 });
      if (results.length === 0) {
        showAlert('Sin resultados', 'No encontramos esa dirección en OpenStreetMap.');
        return;
      }
      const point = results[0];
      const { data } = await supabase.from('talleres').select('*');
      if (!data?.length) {
        showAlert('Sin talleres', 'Aún no hay talleres registrados.');
        return;
      }
      const sorted = sortTalleresByDistance(data, point.lat, point.lng);
      const nearest = sorted[0];
      setTalleres(sorted);
      setSelectedTaller(nearest);
      await guardarTallerConfianza(nearest);
      showAlert(
        'Taller cercano encontrado',
        `Según OpenStreetMap (“${point.label.slice(0, 60)}…”), el más cercano es ${nearest.nombre_taller} (${nearest.distancia_km.toFixed(1)} km).`,
      );
    } catch (e) {
      showAlert('Error', e instanceof Error ? e.message : 'No se pudo buscar.');
    } finally {
      setTallerSearchLoading(false);
    }
  };

  const handlePedir = async () => {
    if (!profile) {
      const msg = 'Tu sesión no está lista. Cierra sesión e inicia de nuevo.';
      setFormError(msg);
      showAlert('Error', msg);
      return;
    }
    const tallerDestino =
      destinoMode === 'confianza' ? tallerConfianza : selectedTaller;
    if (!tallerDestino) {
      const msg = 'Selecciona un taller de destino.';
      setFormError(msg);
      showAlert('Error', msg);
      return;
    }

    const distancia =
      tallerDestino.lat != null && tallerDestino.lng != null
        ? sortTalleresByDistance([tallerDestino], origen.lat, origen.lng)[0].distancia_km
        : 5;

    setLoading(true);
    setFormError(null);
    try {
      const { data, error } = await supabase
        .from('solicitudes')
        .insert({
          cliente_id: profile.id,
          origen_lat: origen.lat,
          origen_lng: origen.lng,
          destino_lat: tallerDestino.lat,
          destino_lng: tallerDestino.lng,
          taller_destino_id: tallerDestino.id,
          precio_total: estimatePrice(distancia),
          estado: 'pendiente',
        })
        .select()
        .single();

      if (error) throw error;
      router.push(`/(cliente)/seguimiento/${data.id}`);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'No se pudo crear la solicitud.';
      setFormError(msg);
      showAlert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const tallerDestino =
    destinoMode === 'confianza' ? tallerConfianza : selectedTaller;

  const tallerMarkers: MapMarker[] = useMemo(
    () =>
      talleres.slice(0, 12).map((t) => ({
        id: t.id,
        lat: t.lat ?? 0,
        lng: t.lng ?? 0,
        label: `${t.nombre_taller} · ${t.distancia_km.toFixed(1)} km`,
        color:
          selectedTaller?.id === t.id || tallerConfianza?.id === t.id
            ? '#16a34a'
            : '#f59e0b',
      })).filter((m) => m.lat !== 0 && m.lng !== 0),
    [talleres, selectedTaller, tallerConfianza],
  );

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerClassName="p-4 pb-10">
      <ScreenHeader
        title="Pedir grúa"
        subtitle="GPS + dirección OpenStreetMap · talleres cercanos en el mapa"
      />

      <LocationPicker
        label="¿Dónde estás? (origen)"
        value={origen}
        onChange={setOrigen}
        autoLocate
        extraMarkers={tallerMarkers}
        searchPlaceholder="Ej. Metrocentro, San Salvador"
        height={250}
      />

      <Text className="text-sm font-medium text-gray-700 mb-2">Destino</Text>
      <View className="flex-row gap-2 mb-4">
        <Pressable
          onPress={() => setDestinoMode('confianza')}
          disabled={!tallerConfianza}
          className={`flex-1 p-3 rounded-xl border ${destinoMode === 'confianza' ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white'} ${!tallerConfianza ? 'opacity-40' : ''}`}
        >
          <Text className="font-medium text-center text-sm">Mi taller de confianza</Text>
        </Pressable>
        <Pressable
          onPress={() => setDestinoMode('cercano')}
          className={`flex-1 p-3 rounded-xl border ${destinoMode === 'cercano' ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white'}`}
        >
          <Text className="font-medium text-center text-sm">Taller cercano</Text>
        </Pressable>
      </View>

      <Text className="text-sm font-medium text-gray-700 mb-2">
        Buscar dirección del taller (OpenStreetMap)
      </Text>
      <View className="flex-row gap-2 mb-3">
        <TextInput
          className="flex-1 border border-gray-200 rounded-xl px-3 py-3 bg-white text-base"
          value={tallerQuery}
          onChangeText={setTallerQuery}
          placeholder="Dirección o zona del taller de confianza"
          placeholderTextColor="#9ca3af"
        />
        <Pressable
          onPress={buscarTallerPorDireccion}
          disabled={tallerSearchLoading}
          className="px-4 rounded-xl bg-brand-600 items-center justify-center"
        >
          {tallerSearchLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-white font-semibold">Buscar</Text>
          )}
        </Pressable>
      </View>
      <Text className="text-xs text-gray-500 mb-4">
        Buscamos la dirección en OSM y guardamos el taller registrado más cercano como de confianza.
      </Text>

      {destinoMode === 'confianza' && tallerConfianza ? (
        <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-4">
          <Text className="font-semibold text-gray-900">{tallerConfianza.nombre_taller}</Text>
          <Text className="text-gray-500 text-sm">{tallerConfianza.direccion ?? 'Sin dirección'}</Text>
        </View>
      ) : (
        <View className="mb-4">
          <Text className="text-xs text-gray-500 mb-2">
            Ordenados por cercanía a tu origen (marcados en el mapa)
          </Text>
          {talleres.map((taller) => (
            <Pressable
              key={taller.id}
              onPress={() => setSelectedTaller(taller)}
              onLongPress={() => guardarTallerConfianza(taller)}
              className={`p-4 rounded-xl border mb-2 ${selectedTaller?.id === taller.id ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white'}`}
            >
              <View className="flex-row justify-between">
                <Text className="font-semibold text-gray-900 flex-1">{taller.nombre_taller}</Text>
                <Text className="text-brand-600 font-medium">
                  {taller.distancia_km.toFixed(1)} km
                </Text>
              </View>
              <Text className="text-gray-500 text-sm mt-1">
                {taller.direccion ?? 'San Salvador'}
              </Text>
              <Text className="text-gray-400 text-xs mt-1">
                Mantén presionado para guardar como taller de confianza
              </Text>
            </Pressable>
          ))}
          {talleres.length === 0 ? (
            <Text className="text-gray-500 text-center py-4">
              No hay talleres registrados aún.
            </Text>
          ) : null}
        </View>
      )}

      {tallerDestino ? (
        <View className="bg-brand-50 rounded-2xl p-4 mb-6">
          <Text className="text-brand-900 font-semibold">Precio estimado</Text>
          <Text className="text-2xl font-bold text-brand-700 mt-1">
            $
            {estimatePrice(
              tallerDestino.lat != null && tallerDestino.lng != null
                ? sortTalleresByDistance([tallerDestino], origen.lat, origen.lng)[0]
                    .distancia_km
                : 5,
            ).toFixed(2)}
          </Text>
          <Text className="text-brand-600 text-sm mt-1">Origen: {origen.address}</Text>
        </View>
      ) : null}

      {formError ? (
        <Text className="text-red-600 text-sm mb-3 bg-red-50 border border-red-100 rounded-xl p-3">
          {formError}
        </Text>
      ) : null}

      <Button title="Solicitar grúa ahora" onPress={handlePedir} loading={loading} />
    </ScrollView>
  );
}
