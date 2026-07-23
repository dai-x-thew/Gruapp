import { Text, TextInput, View, type TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
}

export function Input({ label, error, className, ...props }: InputProps & { className?: string }) {
  return (
    <View className="mb-4">
      <Text className="text-sm font-medium text-gray-700 mb-1.5">{label}</Text>
      <TextInput
        className={`border border-gray-200 rounded-xl px-4 py-3 text-base bg-white ${error ? 'border-red-400' : ''} ${className ?? ''}`}
        placeholderTextColor="#9ca3af"
        {...props}
      />
      {error ? <Text className="text-red-500 text-xs mt-1">{error}</Text> : null}
    </View>
  );
}
