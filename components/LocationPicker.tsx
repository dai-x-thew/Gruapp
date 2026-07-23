import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { OsmMap, type MapMarker } from '@/components/OsmMap';
import { reverseGeocode, searchAddress, type GeoResult } from '@/lib/geocoding';
import { getCurrentLocation } from '@/lib/location';

export type PickedLocation = {
  lat: number;
  lng: number;
  address: string;
};

type LocationPickerProps = {
  label: string;
  value: PickedLocation;
  onChange: (next: PickedLocation) => void;
  /** Markers extra (ej. talleres cercanos / el otro punto) */
  extraMarkers?: MapMarker[];
  /** Pedir GPS al montar el componente */
  autoLocate?: boolean;
  height?: number;
  searchPlaceholder?: string;
};

export function LocationPicker({
  label,
  value,
  onChange,
  extraMarkers = [],
  autoLocate = false,
  height = 240,
  searchPlaceholder = 'Escribe una dirección…',
}: LocationPickerProps) {
  const reactId = useId();
  const selectedMarkerId = `selected-${reactId.replace(/:/g, '')}`;
  const [query, setQuery] = useState(value.address);
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didAutoLocate = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const applyCoords = useCallback(async (lat: number, lng: number, preferredLabel?: string) => {
    let address = preferredLabel;
    if (!address) {
      try {
        address = await reverseGeocode(lat, lng);
      } catch {
        address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      }
    }
    const next = { lat, lng, address };
    onChangeRef.current(next);
    setQuery(address);
    setResults([]);
    setError(null);
  }, []);

  const useGps = useCallback(async () => {
    setLocating(true);
    setError(null);
    try {
      const coords = await getCurrentLocation();
      await applyCoords(coords.lat, coords.lng);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo obtener la ubicación.');
    } finally {
      setLocating(false);
    }
  }, [applyCoords]);

  useEffect(() => {
    if (!autoLocate || didAutoLocate.current) return;
    didAutoLocate.current = true;
    useGps();
  }, [autoLocate, useGps]);

  useEffect(() => {
    if (value.address && value.address !== query && results.length === 0) {
      setQuery(value.address);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.address]);

  const onQueryChange = (text: string) => {
    setQuery(text);
    setError(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (text.trim().length < 3) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchAddress(text, { countrycodes: 'sv', limit: 5 });
        setResults(found);
        if (found.length === 0) {
          setError('No se encontraron resultados en El Salvador.');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al buscar.');
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);
  };

  const markers: MapMarker[] = [
    {
      id: selectedMarkerId,
      lat: value.lat,
      lng: value.lng,
      label: value.address || 'Seleccionado',
      color: '#2563eb',
    },
    ...extraMarkers.filter((m) => m.id !== selectedMarkerId),
  ];

  return (
    <View className="mb-4">
      <Text className="text-sm font-medium text-gray-700 mb-2">{label}</Text>

      <View className="flex-row gap-2 mb-2">
        <View className="flex-1 border border-gray-200 rounded-xl bg-white px-3 py-2 flex-row items-center">
          <TextInput
            className="flex-1 text-base text-gray-900"
            value={query}
            onChangeText={onQueryChange}
            placeholder={searchPlaceholder}
            placeholderTextColor="#9ca3af"
            autoCorrect={false}
          />
          {searching ? <ActivityIndicator size="small" color="#2563eb" /> : null}
        </View>
        <Pressable
          onPress={useGps}
          disabled={locating}
          className="px-3 rounded-xl bg-brand-600 items-center justify-center active:bg-brand-700"
        >
          {locating ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-white font-semibold text-xs text-center">Mi{'\n'}ubicación</Text>
          )}
        </Pressable>
      </View>

      {results.length > 0 ? (
        <View className="mb-2 rounded-xl border border-gray-200 bg-white overflow-hidden">
          {results.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => applyCoords(item.lat, item.lng, item.label)}
              className="px-3 py-3 border-b border-gray-100 active:bg-brand-50"
            >
              <Text className="text-sm text-gray-800" numberOfLines={2}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? <Text className="text-xs text-amber-700 mb-2">{error}</Text> : null}

      <OsmMap
        center={{ lat: value.lat, lng: value.lng }}
        markers={markers}
        selectable
        height={height}
        onSelect={({ lat, lng }) => {
          applyCoords(lat, lng);
        }}
      />
      <Text className="text-xs text-gray-500 mt-1">
        Toca el mapa, escribe una dirección (OpenStreetMap) o usa tu GPS
      </Text>
    </View>
  );
}
