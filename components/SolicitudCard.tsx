import { Pressable, Text, View } from 'react-native';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Solicitud } from '@/types/database';
import { StatusBadge } from './StatusBadge';

interface SolicitudCardProps {
  solicitud: Solicitud;
  subtitle?: string;
  onPress?: () => void;
  action?: React.ReactNode;
}

export function SolicitudCard({
  solicitud,
  subtitle,
  onPress,
  action,
}: SolicitudCardProps) {
  const content = (
    <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-3">
      <View className="flex-row justify-between items-start mb-2">
        <View className="flex-1 mr-2">
          <Text className="font-semibold text-gray-900">
            Solicitud #{solicitud.id.slice(0, 8)}
          </Text>
          {subtitle ? (
            <Text className="text-gray-500 text-sm mt-0.5">{subtitle}</Text>
          ) : null}
        </View>
        <StatusBadge estado={solicitud.estado} />
      </View>
      <Text className="text-gray-500 text-sm">{formatDate(solicitud.created_at)}</Text>
      {solicitud.precio_total != null ? (
        <Text className="text-brand-700 font-bold text-lg mt-2">
          {formatCurrency(solicitud.precio_total)}
        </Text>
      ) : null}
      {action ? <View className="mt-3">{action}</View> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} className="active:opacity-80">
        {content}
      </Pressable>
    );
  }

  return content;
}
