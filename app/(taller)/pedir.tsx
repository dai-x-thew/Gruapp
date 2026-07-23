import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { ScreenHeader } from '@/components/Card';
import { LocationPicker, type PickedLocation } from '@/components/LocationPicker';
import type { MapMarker } from '@/components/OsmMap';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/lib/alert';
import { supabase } from '@/lib/supabase';
import { estimatePrice, haversineKm } from '@/lib/utils';

const DEFAULT: PickedLocation = {
  lat: 13.6929,
  lng: -89.2182,
  address: 'San Salvador, El Salvador',
};

export default function TallerPedirScreen() {
  const { taller, refreshProfile } = useAuth();
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [origen, setOrigen] = useState<PickedLocation>(DEFAULT);
  const [ubicacionTaller, setUbicacionTaller] = useState<PickedLocation>(DEFAULT);
  const [loading, setLoading] = useState(false);
  const [savingTallerLoc, setSavingTallerLoc] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (taller?.lat != null && taller?.lng != null) {
      setUbicacionTaller({
        lat: taller.lat,
        lng: taller.lng,
        address: taller.direccion ?? 'Ubicación del taller',
      });
    }
  }, [taller]);

  const guardarUbicacionTaller = async () => {
    if (!taller) return;
    setSavingTallerLoc(true);
    setFormError(null);
    try {
      const { error } = await supabase
        .from('talleres')
        .update({
          lat: ubicacionTaller.lat,
          lng: ubicacionTaller.lng,
          direccion: ubicacionTaller.address,
        })
        .eq('id', taller.id);
      if (error) throw error;
      await refreshProfile();
      showAlert('Guardado', 'La ubicación de tu taller se actualizó en el mapa.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se pudo guardar.';
      setFormError(msg);
      showAlert('Error', msg);
    } finally {
      setSavingTallerLoc(false);
    }
  };

  const handlePedir = async () => {
    if (!taller) {
      const msg = 'No se encontró tu perfil de taller.';
      setFormError(msg);
      showAlert('Error', msg);
      return;
    }
    if (!clienteNombre.trim()) {
      const msg = 'Ingresa el nombre del cliente.';
      setFormError(msg);
      showAlert('Error', msg);
      return;
    }

    const destLat = ubicacionTaller.lat;
    const destLng = ubicacionTaller.lng;
    const distancia = haversineKm(origen.lat, origen.lng, destLat, destLng);

    setLoading(true);
    setFormError(null);
    try {
      const { error: updateError } = await supabase
        .from('talleres')
        .update({
          lat: destLat,
          lng: destLng,
          direccion: ubicacionTaller.address,
        })
        .eq('id', taller.id);
      if (updateError) throw updateError;

      const { data, error } = await supabase
        .from('solicitudes')
        .insert({
          taller_referente_id: taller.id,
          taller_destino_id: taller.id,
          cliente_nombre_externo: clienteNombre.trim(),
          origen_lat: origen.lat,
          origen_lng: origen.lng,
          destino_lat: destLat,
          destino_lng: destLng,
          precio_total: estimatePrice(distancia),
          estado: 'pendiente',
        })
        .select()
        .single();

      if (error) throw error;

      showAlert(
        'Solicitud creada',
        `Referencia #${data.id.slice(0, 8)}. Una grúa la verá en pendientes.`,
        [{ text: 'Ver solicitudes', onPress: () => router.push('/(taller)') }],
      );

      setClienteNombre('');
      setClienteTelefono('');
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'No se pudo crear la solicitud.';
      setFormError(msg);
      showAlert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const tallerMarker: MapMarker = {
    id: 'taller-destino',
    lat: ubicacionTaller.lat,
    lng: ubicacionTaller.lng,
    label: taller?.nombre_taller ?? 'Tu taller',
    color: '#16a34a',
  };

  const origenMarker: MapMarker = {
    id: 'origen-cliente',
    lat: origen.lat,
    lng: origen.lng,
    label: 'Origen del vehículo',
    color: '#f59e0b',
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-gray-50"
    >
      <ScrollView contentContainerClassName="p-4 pb-10" keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title="Pedir grúa para mi cliente"
          subtitle="GPS + OpenStreetMap · destino = tu taller"
        />

        <Input
          label="Nombre del cliente *"
          value={clienteNombre}
          onChangeText={setClienteNombre}
          placeholder="Ej. Juan Pérez"
        />
        <Input
          label="Teléfono del cliente"
          value={clienteTelefono}
          onChangeText={setClienteTelefono}
          keyboardType="phone-pad"
          placeholder="7000-0000"
        />

        <LocationPicker
          label="Origen del vehículo del cliente"
          value={origen}
          onChange={setOrigen}
          autoLocate
          extraMarkers={[tallerMarker]}
          searchPlaceholder="Dirección donde está el vehículo"
          height={230}
        />

        <LocationPicker
          label="Dirección / ubicación de tu taller (destino)"
          value={ubicacionTaller}
          onChange={setUbicacionTaller}
          autoLocate={false}
          extraMarkers={[origenMarker]}
          searchPlaceholder="Buscar dirección del taller en OSM"
          height={220}
        />
        <Button
          title="Guardar ubicación del taller"
          variant="secondary"
          onPress={guardarUbicacionTaller}
          loading={savingTallerLoc}
          className="mb-6"
        />

        <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-6">
          <Text className="text-gray-500 text-sm">Resumen destino</Text>
          <Text className="font-semibold text-gray-900 mt-1">
            {taller?.nombre_taller ?? 'Tu taller'}
          </Text>
          <Text className="text-gray-500 text-sm">{ubicacionTaller.address}</Text>
        </View>

        {formError ? (
          <Text className="text-red-600 text-sm mb-3 bg-red-50 border border-red-100 rounded-xl p-3">
            {formError}
          </Text>
        ) : null}

        <Button title="Crear solicitud referida" onPress={handlePedir} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
