-- ============================================================
-- ESQUEMA: App de grúas de triple entrada (usuarios, grúas, talleres)
-- ============================================================

-- Tipos enumerados
create type user_role as enum ('cliente', 'grua', 'taller');
create type estado_solicitud as enum ('pendiente', 'aceptada', 'en_camino', 'completada', 'cancelada');

-- ------------------------------------------------------------
-- PROFILES: extiende auth.users con el rol de cada actor
-- ------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  nombre text not null,
  telefono text,
  dui text,
  created_at timestamptz default now()
);

-- Si la tabla ya existía, agrega la columna DUI:
alter table profiles add column if not exists dui text;

-- ------------------------------------------------------------
-- TALLERES: info extendida para el rol "taller"
-- ------------------------------------------------------------
create table talleres (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  nombre_taller text not null,
  direccion text,
  lat double precision,
  lng double precision,
  comision_pct numeric(4,2) default 0.10,
  created_at timestamptz default now()
);

-- ------------------------------------------------------------
-- GRUAS: info extendida para el rol "grua" (estilo repartidor)
-- ------------------------------------------------------------
create table gruas (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  placa text not null,
  tipo_grua text default 'plataforma',
  lat double precision,
  lng double precision,
  disponible boolean default true,
  calificacion_promedio numeric(2,1) default 5.0,
  created_at timestamptz default now()
);

-- ------------------------------------------------------------
-- SOLICITUDES: el corazón de la app, cada viaje/servicio
-- ------------------------------------------------------------
create table solicitudes (
  id uuid primary key default gen_random_uuid(),

  cliente_id uuid references profiles(id),
  taller_referente_id uuid references talleres(id),
  cliente_nombre_externo text,

  grua_id uuid references gruas(id),

  taller_destino_id uuid references talleres(id),

  origen_lat double precision not null,
  origen_lng double precision not null,
  destino_lat double precision,
  destino_lng double precision,

  estado estado_solicitud default 'pendiente',
  precio_total numeric(10,2),
  comision_taller numeric(10,2) default 0,
  comision_plataforma numeric(10,2) default 0,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------
-- Trigger: calcula comisiones automáticamente al completar
-- ------------------------------------------------------------
create or replace function calcular_comisiones()
returns trigger as $$
declare
  pct numeric(4,2);
begin
  if new.estado = 'completada' and old.estado != 'completada' and new.taller_destino_id is not null then
    select comision_pct into pct from talleres where id = new.taller_destino_id;
    new.comision_taller := new.precio_total * coalesce(pct, 0.10);
    new.comision_plataforma := new.precio_total * 0.15;
  end if;
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

create trigger trg_calcular_comisiones
before update on solicitudes
for each row execute function calcular_comisiones();

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ------------------------------------------------------------
alter table profiles enable row level security;
alter table talleres enable row level security;
alter table gruas enable row level security;
alter table solicitudes enable row level security;

create policy "ver propio perfil" on profiles for select using (auth.uid() = id);
create policy "editar propio perfil" on profiles for update using (auth.uid() = id);
create policy "crear propio perfil" on profiles for insert with check (auth.uid() = id);

create policy "ver talleres" on talleres for select using (true);
create policy "editar propio taller" on talleres for update using (auth.uid() = profile_id);
create policy "crear propio taller" on talleres for insert with check (auth.uid() = profile_id);

create policy "ver gruas" on gruas for select using (true);
create policy "editar propia grua" on gruas for update using (auth.uid() = profile_id);
create policy "crear propia grua" on gruas for insert with check (auth.uid() = profile_id);

create policy "ver solicitudes propias" on solicitudes for select using (
  auth.uid() = cliente_id
  or auth.uid() in (select profile_id from gruas where id = grua_id)
  or auth.uid() in (select profile_id from talleres where id = taller_referente_id)
  or auth.uid() in (select profile_id from talleres where id = taller_destino_id)
);

create policy "crear solicitud" on solicitudes for insert with check (
  auth.uid() = cliente_id
  or auth.uid() in (select profile_id from talleres where id = taller_referente_id)
);

create policy "actualizar solicitud asignada" on solicitudes for update using (
  auth.uid() in (select profile_id from gruas where id = grua_id)
  or auth.uid() = cliente_id
  or auth.uid() in (select profile_id from talleres where id = taller_referente_id)
);

-- Grúas pueden ver solicitudes pendientes sin asignar (para aceptarlas)
create policy "grua ver pendientes" on solicitudes for select using (
  estado = 'pendiente' and grua_id is null
  and exists (select 1 from gruas where profile_id = auth.uid())
);

create policy "grua aceptar solicitud" on solicitudes for update using (
  estado = 'pendiente'
  and exists (select 1 from gruas g where g.profile_id = auth.uid())
);

-- Realtime
alter publication supabase_realtime add table solicitudes;
