import { Alert, Platform } from 'react-native';

type AlertButton = {
  text?: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

/**
 * Alert compatible con web (Netlify) y nativo.
 * En web, Alert.alert de RN a menudo no muestra nada.
 */
export function showAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[],
) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const body = message ? `${title}\n\n${message}` : title;
    window.alert(body);
    const action = buttons?.find((b) => b.style !== 'cancel') ?? buttons?.[0];
    action?.onPress?.();
    return;
  }

  Alert.alert(title, message, buttons);
}
