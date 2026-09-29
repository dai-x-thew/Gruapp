# Gruapp

Prototipo semi-funcional de un **marketplace de triple entrada** para servicios de grúa en El Salvador. Construido con **Expo SDK 54 (React Native 0.81) + TypeScript + Expo Router** y **Supabase** (auth, base de datos y realtime). Estilos con **NativeWind** (Tailwind para RN). Compatible con la app **Expo Go** de las tiendas.

## Los 3 roles

| Rol | Qué hace |
| --- | --- |
| **Cliente** | Pide una grúa. Elige "mi taller de confianza" (guardado localmente) o un "taller cercano" de la lista ordenada por distancia. Sigue su servicio en tiempo real. |
| **Grúa** | Ve solicitudes pendientes, acepta una, y avanza el estado: `aceptada → en_camino → completada`. Ve sus ganancias. |
| **Taller** | Pide una grúa a nombre de un cliente externo (solo nombre/teléfono), con destino automático a su propio taller. Gana comisión automática al completarse. |


