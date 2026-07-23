import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { roleHomeRoute, useAuth } from '@/context/AuthContext';

export default function Index() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!profile) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Redirect href={roleHomeRoute(profile.role) as '/(cliente)'} />;
}
