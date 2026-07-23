import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types/database';

const ROLES: { value: UserRole; label: string; desc: string }[] = [
  { value: 'cliente', label: 'Cliente', desc: 'Pido grúa cuando lo necesito' },
  { value: 'grua', label: 'Grúa', desc: 'Opero una grúa y acepto servicios' },
  { value: 'taller', label: 'Taller', desc: 'Refiero clientes y gano comisión' },
];

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [role, setRole] = useState<UserRole>('cliente');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [dui, setDui] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [placa, setPlaca] = useState('');
  const [nombreTaller, setNombreTaller] = useState('');
  const [direccionTaller, setDireccionTaller] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!nombre || !email || !password) {
      Alert.alert('Error', 'Completa los campos obligatorios.');
      return;
    }
    if (!dui.trim()) {
      Alert.alert('Error', 'El DUI es obligatorio para todos los roles.');
      return;
    }
    if (role === 'grua' && !placa) {
      Alert.alert('Error', 'Ingresa la placa de tu grúa.');
      return;
    }
    if (role === 'taller' && !nombreTaller) {
      Alert.alert('Error', 'Ingresa el nombre de tu taller.');
      return;
    }

    setLoading(true);
    try {
      await signUp({
        email: email.trim(),
        password,
        nombre,
        telefono,
        dui: dui.trim(),
        role,
        placa,
        nombreTaller,
        direccionTaller,
      });
      router.replace('/');
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'No se pudo registrar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <Text className="text-2xl font-bold text-gray-900 mb-2">Crear cuenta</Text>
          <Text className="text-gray-500 mb-6">Elige tu rol en la plataforma</Text>

          <View className="mb-6 gap-2">
            {ROLES.map((item) => (
              <Pressable
                key={item.value}
                onPress={() => setRole(item.value)}
                className={`p-4 rounded-xl border-2 ${role === item.value ? 'border-brand-600 bg-brand-50' : 'border-gray-100 bg-gray-50'}`}
              >
                <Text className="font-semibold text-gray-900">{item.label}</Text>
                <Text className="text-gray-500 text-sm mt-0.5">{item.desc}</Text>
              </Pressable>
            ))}
          </View>

          <Input label="Nombre completo *" value={nombre} onChangeText={setNombre} />
          <Input
            label="Teléfono"
            value={telefono}
            onChangeText={setTelefono}
            keyboardType="phone-pad"
          />
          <Input
            label="Usuario o correo *"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="puedes escribir cualquier usuario"
          />
          <Input
            label="Contraseña *"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          {/* DUI obligatorio para los 3 roles — sección destacada */}
          <View className="mb-2 mt-1 rounded-xl border border-brand-100 bg-brand-50 p-3">
            <Text className="mb-2 text-sm font-semibold text-brand-800">
              Identificación (obligatorio · {role})
            </Text>
            <Input
              label="DUI *"
              value={dui}
              onChangeText={setDui}
              keyboardType="numbers-and-punctuation"
              placeholder="00000000-0"
              className="mb-0"
            />
          </View>

          {role === 'grua' ? (
            <View className="mb-2">
              <Text className="mb-2 text-sm font-semibold text-gray-700">Datos de la grúa</Text>
              <Input label="Placa de la grúa *" value={placa} onChangeText={setPlaca} />
            </View>
          ) : null}

          {role === 'taller' ? (
            <View className="mb-2">
              <Text className="mb-2 text-sm font-semibold text-gray-700">Datos del taller</Text>
              <Input
                label="Nombre del taller *"
                value={nombreTaller}
                onChangeText={setNombreTaller}
              />
              <Input
                label="Dirección"
                value={direccionTaller}
                onChangeText={setDireccionTaller}
              />
            </View>
          ) : null}

          <Button title="Registrarme" onPress={handleRegister} loading={loading} />

          <View className="flex-row justify-center mt-6 mb-8">
            <Text className="text-gray-500">¿Ya tienes cuenta? </Text>
            <Link href="/(auth)/login" asChild>
              <Pressable>
                <Text className="text-brand-600 font-semibold">Inicia sesión</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
