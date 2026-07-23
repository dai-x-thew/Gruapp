import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
} from 'react-native';

interface ButtonProps extends PressableProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
}

const variantStyles = {
  primary: 'bg-brand-600 active:bg-brand-700',
  secondary: 'bg-gray-100 active:bg-gray-200',
  danger: 'bg-red-600 active:bg-red-700',
  ghost: 'bg-transparent',
};

const textStyles = {
  primary: 'text-white',
  secondary: 'text-gray-900',
  danger: 'text-white',
  ghost: 'text-brand-600',
};

export function Button({
  title,
  variant = 'primary',
  loading,
  disabled,
  className,
  ...props
}: ButtonProps & { className?: string }) {
  return (
    <Pressable
      className={`rounded-xl px-4 py-3 items-center justify-center ${variantStyles[variant]} ${disabled || loading ? 'opacity-50' : ''} ${className ?? ''}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? '#111' : '#fff'} />
      ) : (
        <Text className={`font-semibold text-base ${textStyles[variant]}`}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}
