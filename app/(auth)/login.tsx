import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  ActivityIndicator,
} from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/lib/alert';

export default function LoginScreen() {
  const { signIn, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    if (authLoading || submitting) return;

    if (!email || !password) {
      showAlert('Error', 'Completa email y contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      // signIn ya dejó session + profile listos; no hace falta un segundo intento
      router.replace('/');
    } catch (error) {
      showAlert(
        'Error',
        error instanceof Error ? error.message : 'No se pudo iniciar sesión.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const busy = authLoading || submitting;

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="flex-grow px-6 py-8 justify-center"
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center mb-10">
            <View className="w-16 h-16 bg-brand-600 rounded-2xl items-center justify-center mb-4">
              <Text className="text-white text-2xl font-bold">G</Text>
            </View>
            <Text className="text-3xl font-bold text-gray-900">Gruapp</Text>
            <Text className="text-gray-500 mt-2 text-center">
              Asistencia vial en El Salvador
            </Text>
          </View>

          {authLoading ? (
            <View className="items-center mb-6">
              <ActivityIndicator color="#2563eb" />
              <Text className="text-gray-500 text-sm mt-2">Preparando sesión…</Text>
            </View>
          ) : null}

          <Input
            label="Usuario o correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="tu usuario o tu@email.com"
            editable={!busy}
          />
          <Input
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
            editable={!busy}
          />

          <Button
            title="Iniciar sesión"
            onPress={handleLogin}
            loading={busy}
            disabled={busy}
          />

          <View className="flex-row justify-center mt-6">
            <Text className="text-gray-500">¿No tienes cuenta? </Text>
            <Link href="/(auth)/register" asChild>
              <Pressable disabled={busy}>
                <Text className="text-brand-600 font-semibold">Regístrate</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
