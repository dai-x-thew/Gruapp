import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/Card';
import { LocationPicker, type PickedLocation } from '@/components/LocationPicker';
import type { MapMarker } from '@/components/OsmMap';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/lib/alert';
import { supabase } from '@/lib/supabase';
import { estimatePrice, haversineKm, sortTalleresByDistance } from '@/lib/utils';
import { TallerWithDistance } from '@/types/database';

const TALLER_CONF_KEY = 'gruapp_taller_confianza_libre';
const DEFAULT: PickedLocation = {
  lat: 13.6929,
  lng: -89.2182,
  address: 'San Salvador, El Salvador',
};

type DestinoMode = 'confianza' | 'cercano';

export default function ClientePedirScreen() {
  const { profile } = useAuth();
  const [origen, setOrigen] = useState<PickedLocation>(DEFAULT);
  const [destinoConfianza, setDestinoConfianza] = useState<PickedLocation>(DEFAULT);
  const [tieneConfianza, setTieneConfianza] = useState(false);
  const [talleres, setTalleres] = useState<TallerWithDistance[]>([]);
  const [destinoMode, setDestinoMode] = useState<DestinoMode>('cercano');
  const [selectedTaller, setSelectedTaller] = useState<TallerWithDistance | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const loadConfianza = async () => {
      const raw = await AsyncStorage.getItem(TALLER_CONF_KEY);
      if (!raw) return;
      try {
        const saved = JSON.parse(raw) as PickedLocation;
        if (saved?.lat != null && saved?.lng != null) {
          setDestinoConfianza(saved);
          setTieneConfianza(true);
          setDestinoMode('confianza');
        }
      } catch {
        // ignore corrupt storage
      }
    };
    loadConfianza();
  }, []);

  useEffect(() => {
    const loadTalleres = async () => {
      const { data } = await supabase.from('talleres').select('*');
      if (!data) return;
      const sorted = sortTalleresByDistance(data, origen.lat, origen.lng);
      setTalleres(sorted);
      setSelectedTaller((prev) => {
        if (prev && sorted.some((t) => t.id === prev.id)) {
          return sorted.find((t) => t.id === prev.id) ?? sorted[0] ?? null;
        }
        return sorted[0] ?? null;
      });
    };
    loadTalleres();
  }, [origen.lat, origen.lng]);

  const onChangeConfianza = useCallback(async (next: PickedLocation) => {
    setDestinoConfianza(next);
    setTieneConfianza(true);
    await AsyncStorage.setItem(TALLER_CONF_KEY, JSON.stringify(next));
  }, []);

  const handlePedir = async () => {
    if (!profile) {
      const msg = 'Tu sesión no está lista. Cierra sesión e inicia de nuevo.';
      setFormError(msg);
      showAlert('Error', msg);
      return;
    }

    let destinoLat: number;
    let destinoLng: number;
    let tallerDestinoId: string | null = null;
    let distancia: number;

    if (destinoMode === 'confianza') {
      if (!tieneConfianza) {
        const msg = 'Marca en el mapa tu taller de confianza (libre, donde quieras).';
        setFormError(msg);
        showAlert('Error', msg);
        return;
      }
      destinoLat = destinoConfianza.lat;
      destinoLng = destinoConfianza.lng;
      distancia = haversineKm(origen.lat, origen.lng, destinoLat, destinoLng);
      // Destino libre: no se vincula a un taller registrado de la app
      tallerDestinoId = null;
    } else {
      if (!selectedTaller) {
        const msg = 'Selecciona un taller cercano de la lista.';
        setFormError(msg);
        showAlert('Error', msg);
        return;
      }
      destinoLat = selectedTaller.lat ?? origen.lat;
      destinoLng = selectedTaller.lng ?? origen.lng;
      tallerDestinoId = selectedTaller.id;
      distancia = selectedTaller.distancia_km;
    }

    setLoading(true);
    setFormError(null);
    try {
      const { data, error } = await supabase
        .from('solicitudes')
        .insert({
          cliente_id: profile.id,
          origen_lat: origen.lat,
          origen_lng: origen.lng,
          destino_lat: destinoLat,
          destino_lng: destinoLng,
          taller_destino_id: tallerDestinoId,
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

  const confianzaMarker: MapMarker = {
    id: 'destino-confianza',
    lat: destinoConfianza.lat,
    lng: destinoConfianza.lng,
    label: destinoConfianza.address || 'Taller de confianza',
    color: '#16a34a',
  };

  const tallerMarkers: MapMarker[] = useMemo(
    () =>
      talleres
        .slice(0, 12)
        .map((t) => ({
          id: t.id,
          lat: t.lat ?? 0,
          lng: t.lng ?? 0,
          label: `${t.nombre_taller} · ${t.distancia_km.toFixed(1)} km`,
          color: selectedTaller?.id === t.id ? '#16a34a' : '#f59e0b',
        }))
        .filter((m) => m.lat !== 0 && m.lng !== 0),
    [talleres, selectedTaller],
  );

  const origenExtraMarkers =
    destinoMode === 'confianza' && tieneConfianza
      ? [confianzaMarker]
      : destinoMode === 'cercano'
        ? tallerMarkers
        : [];

  const precioEstimado =
    destinoMode === 'confianza' && tieneConfianza
      ? estimatePrice(
          haversineKm(origen.lat, origen.lng, destinoConfianza.lat, destinoConfianza.lng),
        )
      : selectedTaller
        ? estimatePrice(selectedTaller.distancia_km)
        : null;

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerClassName="p-4 pb-10">
      <ScreenHeader
        title="Pedir grúa"
        subtitle="Elige origen y destino: taller de confianza libre o taller cercano"
      />

      <LocationPicker
        label="¿Dónde estás? (origen)"
        value={origen}
        onChange={setOrigen}
        autoLocate
        extraMarkers={origenExtraMarkers}
        searchPlaceholder="Ej. Metrocentro, San Salvador"
        height={240}
      />

      <Text className="text-sm font-medium text-gray-700 mb-2">Destino</Text>
      <View className="flex-row gap-2 mb-4">
        <Pressable
          onPress={() => setDestinoMode('confianza')}
          className={`flex-1 p-3 rounded-xl border ${destinoMode === 'confianza' ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white'}`}
        >
          <Text className="font-medium text-center text-sm">Mi taller de confianza</Text>
          <Text className="text-gray-400 text-center text-[10px] mt-1">
            Libre en el mapa
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setDestinoMode('cercano')}
          className={`flex-1 p-3 rounded-xl border ${destinoMode === 'cercano' ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white'}`}
        >
          <Text className="font-medium text-center text-sm">Taller cercano</Text>
          <Text className="text-gray-400 text-center text-[10px] mt-1">
            Lista de la app
          </Text>
        </Pressable>
      </View>

      {destinoMode === 'confianza' ? (
        <View className="mb-4">
          <Text className="text-xs text-gray-500 mb-2">
            Independiente de la lista de talleres. Coloca el pin donde quieras (tu taller
            de confianza real).
          </Text>
          <LocationPicker
            label="Ubicación de tu taller de confianza"
            value={destinoConfianza}
            onChange={onChangeConfianza}
            autoLocate={false}
            extraMarkers={[
              {
                id: 'origen-cliente',
                lat: origen.lat,
                lng: origen.lng,
                label: 'Tu ubicación',
                color: '#f59e0b',
              },
            ]}
            searchPlaceholder="Dirección de tu taller de confianza"
            height={240}
          />
        </View>
      ) : (
        <View className="mb-4">
          <Text className="text-xs text-gray-500 mb-2">
            Talleres registrados en Gruapp, ordenados por cercanía a tu origen
          </Text>
          {talleres.map((taller) => (
            <Pressable
              key={taller.id}
              onPress={() => setSelectedTaller(taller)}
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
            </Pressable>
          ))}
          {talleres.length === 0 ? (
            <Text className="text-gray-500 text-center py-4">
              No hay talleres registrados aún. Usa “taller de confianza” libre.
            </Text>
          ) : null}
        </View>
      )}

      {precioEstimado != null ? (
        <View className="bg-brand-50 rounded-2xl p-4 mb-6">
          <Text className="text-brand-900 font-semibold">Precio estimado</Text>
          <Text className="text-2xl font-bold text-brand-700 mt-1">
            ${precioEstimado.toFixed(2)}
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
