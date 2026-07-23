import * as Location from 'expo-location';

export type UserCoords = {
  lat: number;
  lng: number;
  accuracy?: number | null;
};

/**
 * Pide permiso de ubicación y, si se concede, devuelve la posición actual.
 * Lanza Error con mensaje amigable si el usuario niega o falla el GPS.
 */
export async function getCurrentLocation(): Promise<UserCoords> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error(
      'Necesitamos permiso de ubicación para ubicar tu posición en el mapa.',
    );
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: position.coords.accuracy,
  };
}

export async function hasLocationPermission(): Promise<boolean> {
  const { status } = await Location.getForegroundPermissionsAsync();
  return status === 'granted';
}
