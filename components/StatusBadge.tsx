import { Text, View } from 'react-native';
import { ESTADO_COLORS, ESTADO_LABELS } from '@/lib/utils';
import { EstadoSolicitud } from '@/types/database';

export function StatusBadge({ estado }: { estado: EstadoSolicitud }) {
  return (
    <View className={`self-start px-3 py-1 rounded-full ${ESTADO_COLORS[estado]}`}>
      <Text className="text-xs font-semibold">{ESTADO_LABELS[estado]}</Text>
    </View>
  );
}

export function ProgressSteps({ estado }: { estado: EstadoSolicitud }) {
  const steps: EstadoSolicitud[] = ['pendiente', 'aceptada', 'en_camino', 'completada'];
  const currentIndex = steps.indexOf(estado);

  return (
    <View className="flex-row items-center justify-between my-4">
      {steps.map((step, index) => {
        const active = index <= currentIndex && estado !== 'cancelada';
        return (
          <View key={step} className="flex-1 items-center">
            <View
              className={`w-8 h-8 rounded-full items-center justify-center ${active ? 'bg-brand-600' : 'bg-gray-200'}`}
            >
              <Text className={`text-xs font-bold ${active ? 'text-white' : 'text-gray-500'}`}>
                {index + 1}
              </Text>
            </View>
            <Text className="text-[10px] text-gray-500 mt-1 text-center">
              {ESTADO_LABELS[step]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
