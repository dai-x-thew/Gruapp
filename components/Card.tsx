import { Text, View, type ViewProps } from 'react-native';

export function Card({ children, className, ...props }: ViewProps & { className?: string }) {
  return (
    <View
      className={`bg-white rounded-2xl p-4 border border-gray-100 shadow-sm ${className ?? ''}`}
      {...props}
    >
      {children}
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View className="mb-6">
      <Text className="text-2xl font-bold text-gray-900">{title}</Text>
      {subtitle ? (
        <Text className="text-gray-500 mt-1 text-base">{subtitle}</Text>
      ) : null}
    </View>
  );
}
