export type UserRole = 'cliente' | 'grua' | 'taller';

export type EstadoSolicitud =
  | 'pendiente'
  | 'aceptada'
  | 'en_camino'
  | 'completada'
  | 'cancelada';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          nombre: string;
          telefono: string | null;
          dui: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          role: UserRole;
          nombre: string;
          telefono?: string | null;
          dui?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          role?: UserRole;
          nombre?: string;
          telefono?: string | null;
          dui?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      talleres: {
        Row: {
          id: string;
          profile_id: string;
          nombre_taller: string;
          direccion: string | null;
          lat: number | null;
          lng: number | null;
          comision_pct: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          nombre_taller: string;
          direccion?: string | null;
          lat?: number | null;
          lng?: number | null;
          comision_pct?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          nombre_taller?: string;
          direccion?: string | null;
          lat?: number | null;
          lng?: number | null;
          comision_pct?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      gruas: {
        Row: {
          id: string;
          profile_id: string;
          placa: string;
          tipo_grua: string;
          lat: number | null;
          lng: number | null;
          disponible: boolean;
          calificacion_promedio: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          placa: string;
          tipo_grua?: string;
          lat?: number | null;
          lng?: number | null;
          disponible?: boolean;
          calificacion_promedio?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          placa?: string;
          tipo_grua?: string;
          lat?: number | null;
          lng?: number | null;
          disponible?: boolean;
          calificacion_promedio?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      solicitudes: {
        Row: {
          id: string;
          cliente_id: string | null;
          taller_referente_id: string | null;
          cliente_nombre_externo: string | null;
          grua_id: string | null;
          taller_destino_id: string | null;
          origen_lat: number;
          origen_lng: number;
          destino_lat: number | null;
          destino_lng: number | null;
          estado: EstadoSolicitud;
          precio_total: number | null;
          comision_taller: number;
          comision_plataforma: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          cliente_id?: string | null;
          taller_referente_id?: string | null;
          cliente_nombre_externo?: string | null;
          grua_id?: string | null;
          taller_destino_id?: string | null;
          origen_lat: number;
          origen_lng: number;
          destino_lat?: number | null;
          destino_lng?: number | null;
          estado?: EstadoSolicitud;
          precio_total?: number | null;
          comision_taller?: number;
          comision_plataforma?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          cliente_id?: string | null;
          taller_referente_id?: string | null;
          cliente_nombre_externo?: string | null;
          grua_id?: string | null;
          taller_destino_id?: string | null;
          origen_lat?: number;
          origen_lng?: number;
          destino_lat?: number | null;
          destino_lng?: number | null;
          estado?: EstadoSolicitud;
          precio_total?: number | null;
          comision_taller?: number;
          comision_plataforma?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      estado_solicitud: EstadoSolicitud;
    };
    CompositeTypes: Record<string, never>;
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Taller = Database['public']['Tables']['talleres']['Row'];
export type Grua = Database['public']['Tables']['gruas']['Row'];
export type Solicitud = Database['public']['Tables']['solicitudes']['Row'];

export type TallerWithDistance = Taller & { distancia_km: number };
