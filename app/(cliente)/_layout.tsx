import { Tabs, router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';

export default function ClienteLayout() {
  const { signOut, profile } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#fff' },
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#9ca3af',
        headerRight: () => (
          <Pressable
            onPress={() => signOut().then(() => router.replace('/(auth)/login'))}
            className="mr-4"
          >
            <Text className="text-brand-600 font-medium">Salir</Text>
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarLabel: 'SOS',
          headerTitle: `Hola, ${profile?.nombre ?? 'Cliente'}`,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="alarm-light" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="pedir"
        options={{
          title: 'Pedir grúa',
          tabBarLabel: 'Pedir',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="tow-truck" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="historial"
        options={{
          title: 'Historial',
          tabBarLabel: 'Historial',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="time-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="seguimiento/[id]"
        options={{ href: null, title: 'Seguimiento' }}
      />
    </Tabs>
  );
}
