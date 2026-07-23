import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

/**
 * Pantalla de bienvenida exclusiva para clientes.
 * El botón SOS grande lleva a pedir grúa.
 */
export default function ClienteBienvenidaScreen() {
  const { profile } = useAuth();
  const nombre = profile?.nombre?.split(' ')[0] ?? 'cliente';

  return (
    <View className="flex-1 bg-slate-50 px-6 justify-center items-center">
      <Text className="text-brand-600 text-sm font-semibold tracking-widest uppercase mb-2">
        Gruapp
      </Text>
      <Text className="text-3xl font-bold text-gray-900 text-center mb-2">
        Bienvenido, {nombre}
      </Text>
      <Text className="text-gray-500 text-center text-base mb-12 px-4">
        Asistencia vial cuando la necesites. Presiona SOS si tu vehículo falló o
        tuviste un accidente.
      </Text>

      <Pressable
        onPress={() => router.push('/(cliente)/pedir')}
        className="w-56 h-56 rounded-full bg-red-600 items-center justify-center active:bg-red-700 shadow-lg"
        style={{
          shadowColor: '#dc2626',
          shadowOpacity: 0.45,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 12 },
          elevation: 12,
        }}
        accessibilityRole="button"
        accessibilityLabel="SOS, pedir grúa de emergencia"
      >
        <Text className="text-white text-5xl font-black tracking-widest">SOS</Text>
        <Text className="text-red-100 text-sm mt-2 font-medium">Pedir grúa</Text>
      </Pressable>

      <Text className="text-gray-400 text-xs text-center mt-10 px-6">
        Solo visible para clientes. Usa el SOS en caso de emergencia vial.
      </Text>
    </View>
  );
}
