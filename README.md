# Gruapp

Prototipo semi-funcional de un **marketplace de triple entrada** para servicios de grúa en El Salvador. Construido con **Expo SDK 54 (React Native 0.81) + TypeScript + Expo Router** y **Supabase** (auth, base de datos y realtime). Estilos con **NativeWind** (Tailwind para RN). Compatible con la app **Expo Go** de las tiendas.

## Los 3 roles

| Rol | Qué hace |
| --- | --- |
| **Cliente** | Pide una grúa. Elige "mi taller de confianza" (guardado localmente) o un "taller cercano" de la lista ordenada por distancia. Sigue su servicio en tiempo real. |
| **Grúa** | Ve solicitudes pendientes, acepta una, y avanza el estado: `aceptada → en_camino → completada`. Ve sus ganancias. |
| **Taller** | Pide una grúa a nombre de un cliente externo (solo nombre/teléfono), con destino automático a su propio taller. Gana comisión automática al completarse. |

## Requisitos

- Node.js 20.19+
- Expo Go (SDK 54, disponible en Play Store / App Store) en tu teléfono, o un emulador Android/iOS

## Configuración

1. Instala dependencias:

```bash
npm install --legacy-peer-deps
```

2. Variables de entorno: copia `.env.example` a `.env` y completa tus valores reales:

```bash
cp .env.example .env
```

```
EXPO_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key_o_publishable_key
```

Nunca se hardcodean credenciales; el cliente Supabase las lee de `process.env`. No subas `.env` a GitHub.

3. Aplica el esquema SQL en tu proyecto de Supabase (SQL Editor):

```
schema_gruas_app.sql
```

Incluye tablas (`profiles`, `talleres`, `gruas`, `solicitudes`), los enums, el trigger de comisiones, las políticas RLS y habilita realtime en `solicitudes`.

4. Arranca la app:

```bash
npx expo start
```

Escanea el QR con Expo Go.

## Estructura del proyecto

```
app/
  _layout.tsx            # Root layout, AuthProvider + Stack, importa globals.css
  index.tsx              # Redirección por rol tras el login
  (auth)/                # Login y registro con selección de rol
  (cliente)/             # Pedir grúa, seguimiento realtime, historial
  (grua)/                # Pendientes, servicio activo (avance de estado), historial/ganancias
  (taller)/              # Solicitudes referidas, pedir para cliente externo, comisiones
components/              # Button, Input, Card, StatusBadge, SolicitudCard
context/AuthContext.tsx  # Sesión, perfil, signIn/signUp/signOut, ruteo por rol
hooks/                   # Hooks de Supabase Realtime
lib/supabase.ts          # Cliente Supabase type-safe (AsyncStorage + persistencia)
lib/utils.ts             # Haversine, formato, precios, ubicaciones demo
types/database.ts        # Tipos TypeScript del esquema
```

## Demo sugerida (orden para el pitch)

1. **Registra un Taller** (ej. "Taller El Buen Precio"). Al registrarse se crea su fila en `talleres` con ubicación cercana simulada.
2. **Registra una Grúa** (con placa).
3. **Registra un Cliente**.
4. Con el **Cliente**: pide una grúa eligiendo un taller cercano. Mantén presionado un taller para guardarlo como "de confianza". Entras a la pantalla de **seguimiento en tiempo real**.
5. Con la **Grúa** (otro dispositivo/sesión): aparece la solicitud en pendientes → **Acepta** → avanza `en camino` → `completada`. Observa cómo la pantalla del cliente cambia **en vivo** vía Supabase Realtime.
6. Con el **Taller**: al completarse un servicio con destino a su taller, la **comisión** aparece automáticamente (calculada por el trigger SQL).
7. El **Taller** también puede pedir una grúa para un cliente externo (nombre + teléfono), destino = su taller.

## Fuera de alcance (simulado, por diseño)

- **Pagos reales**: solo se muestra `precio_total` estimado; sin pasarela.
- **Ruteo/geolocalización real**: se usan ubicaciones demo en San Salvador y distancia Haversine para ordenar/estimar.
- **Push nativo**: el realtime de Supabase da la sensación de "en vivo".

## Notas técnicas

- **Realtime**: cada rol se suscribe con `supabase.channel()` a cambios en `solicitudes`. La pantalla de seguimiento filtra por `id=eq.<solicitudId>`.
- **Type-safety**: `createClient<Database>(...)` usa los tipos de `types/database.ts`.
- `--legacy-peer-deps` es necesario por conflictos de peer deps entre paquetes de Expo Router y React 19.
