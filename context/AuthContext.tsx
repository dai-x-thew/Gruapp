import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Grua, Profile, Taller, UserRole } from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  grua: Grua | null;
  taller: Taller | null;
  /** true mientras se resuelve la sesión inicial (getSession / recover) */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: SignUpParams) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export interface SignUpParams {
  email: string;
  password: string;
  nombre: string;
  telefono: string;
  dui: string;
  role: UserRole;
  placa?: string;
  nombreTaller?: string;
  direccionTaller?: string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Permite escribir "cualquier cosa" en el campo de correo: si no parece un
 * email, se le agrega un dominio demo para que Supabase lo acepte. Se usa igual
 * en registro y login para que coincidan.
 */
export function normalizeEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  const sanitized = trimmed.replace(/[^a-z0-9._-]/g, '') || 'user';
  return `${sanitized}@gruapp.demo`;
}

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered')) {
    return 'Este correo ya está registrado, intenta iniciar sesión.';
  }
  if (m.includes('rate limit')) {
    return 'Límite de correos alcanzado. Desactiva "Confirm email" en Supabase (Auth → Providers → Email) para el prototipo.';
  }
  if (m.includes('not confirmed') || m.includes('email not confirmed')) {
    return 'Falta confirmar el correo. Desactiva "Confirm email" en Supabase para poder usar cualquier correo.';
  }
  if (m.includes('password')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [grua, setGrua] = useState<Grua | null>(null);
  const [taller, setTaller] = useState<Taller | null>(null);
  const [loading, setLoading] = useState(true);
  /**
   * Generación de auth: se incrementa en signIn/signOut/eventos reales.
   * Evita que un getSession() tardío pise una sesión recién creada.
   */
  const authGenRef = useRef(0);
  const signingInRef = useRef(false);

  const loadRoleData = useCallback(async (userId: string, role: UserRole) => {
    if (role === 'grua') {
      const { data } = await supabase
        .from('gruas')
        .select('*')
        .eq('profile_id', userId)
        .maybeSingle();
      setGrua(data);
      setTaller(null);
      return;
    }

    if (role === 'taller') {
      const { data } = await supabase
        .from('talleres')
        .select('*')
        .eq('profile_id', userId)
        .maybeSingle();
      setTaller(data);
      setGrua(null);
      return;
    }

    setGrua(null);
    setTaller(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setProfile(null);
      setGrua(null);
      setTaller(null);
      return;
    }

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    setProfile(profileData);
    if (profileData) {
      await loadRoleData(user.id, profileData.role);
    }
  }, [loadRoleData]);

  useEffect(() => {
    let cancelled = false;
    const initGen = authGenRef.current;

    const bootstrap = async () => {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();

        // Si hubo signIn/signOut mientras esperábamos, no pisar ese estado
        if (cancelled || authGenRef.current !== initGen) return;

        setSession(currentSession);
        if (currentSession?.user) {
          await refreshProfile();
        } else {
          setProfile(null);
          setGrua(null);
          setTaller(null);
        }
      } finally {
        if (!cancelled && authGenRef.current === initGen) {
          setLoading(false);
        } else if (!cancelled) {
          // Otra operación tomó el control; igual liberamos el gate de UI
          setLoading(false);
        }
      }
    };

    void bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // INITIAL_SESSION lo resolvemos en bootstrap (getSession) para no duplicar
      if (event === 'INITIAL_SESSION') return;

      // Durante signIn explícito ya actualizamos sesión + perfil; evitamos carrera
      if (signingInRef.current && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        return;
      }

      authGenRef.current += 1;
      setSession(nextSession);
      if (nextSession?.user) {
        void refreshProfile();
      } else {
        setProfile(null);
        setGrua(null);
        setTaller(null);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const signIn = async (email: string, password: string) => {
    // Invalida bootstrap getSession en curso
    authGenRef.current += 1;
    signingInRef.current = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizeEmail(email),
        password,
      });
      if (error) throw new Error(friendlyAuthError(error.message));
      if (!data.session) {
        throw new Error('No se pudo iniciar sesión. Intenta de nuevo.');
      }

      setSession(data.session);
      await refreshProfile();
    } finally {
      signingInRef.current = false;
      setLoading(false);
    }
  };

  const signUp = async (params: SignUpParams) => {
    const email = normalizeEmail(params.email);
    authGenRef.current += 1;

    const { data, error } = await supabase.auth.signUp({
      email,
      password: params.password,
    });
    if (error) throw new Error(friendlyAuthError(error.message));
    if (!data.user) throw new Error('No se pudo crear la cuenta.');

    // Supabase (con "Confirm email" desactivado o obfuscación): si el correo ya
    // existe, signUp no falla pero devuelve user sin identities y sin session.
    const identities = data.user.identities ?? [];
    if (identities.length === 0) {
      throw new Error('Este correo ya está registrado, intenta iniciar sesión.');
    }

    // Sin confirmación de email, signUp ya devuelve sesión. Si no hay sesión
    // (p. ej. confirmación activada), intentamos iniciar sesión para poder
    // escribir el perfil respetando las políticas RLS.
    if (!data.session) {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: params.password,
      });
      if (signInError) throw new Error(friendlyAuthError(signInError.message));
    }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      role: params.role,
      nombre: params.nombre,
      telefono: params.telefono || null,
      dui: params.dui || null,
    });
    if (profileError) throw new Error(friendlyAuthError(profileError.message));

    if (params.role === 'grua') {
      const { error: gruaError } = await supabase.from('gruas').insert({
        profile_id: data.user.id,
        placa: params.placa ?? 'SIN-PLACA',
        lat: 13.6929,
        lng: -89.2182,
      });
      if (gruaError) throw new Error(friendlyAuthError(gruaError.message));
    }

    if (params.role === 'taller') {
      const { error: tallerError } = await supabase.from('talleres').insert({
        profile_id: data.user.id,
        nombre_taller: params.nombreTaller ?? params.nombre,
        direccion: params.direccionTaller ?? null,
        lat: 13.6929 + Math.random() * 0.05,
        lng: -89.2182 + Math.random() * 0.05,
      });
      if (tallerError) throw new Error(friendlyAuthError(tallerError.message));
    }

    await refreshProfile();
    setLoading(false);
  };

  const signOut = async () => {
    authGenRef.current += 1;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null);
    setProfile(null);
    setGrua(null);
    setTaller(null);
  };

  const value = useMemo(
    () => ({
      session,
      profile,
      grua,
      taller,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [session, profile, grua, taller, loading, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}

export function roleHomeRoute(role: UserRole | undefined): string {
  switch (role) {
    case 'cliente':
      return '/(cliente)';
    case 'grua':
      return '/(grua)';
    case 'taller':
      return '/(taller)';
    default:
      return '/(auth)/login';
  }
}
