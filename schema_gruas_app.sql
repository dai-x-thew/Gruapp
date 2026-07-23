-- ============================================================
-- ESQUEMA: App de grúas (IDEMPOTENTE, con dollar-tags únicos)
-- ============================================================

-- Tipos enumerados
do $do$ begin
  create type user_role as enum ('cliente', 'grua', 'taller');
exception when duplicate_object then null; end $do$;

do $do$ begin
  create type estado_solicitud as enum ('pendiente', 'aceptada', 'en_camino', 'completada', 'cancelada');
exception when duplicate_object then null; end $do$;

-- ------------------------------------------------------------
-- TABLAS
-- ------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  nombre text not null,
  telefono text,
  created_at timestamptz default now()
);

create table if not exists talleres (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  nombre_taller text not null,
  direccion text,
  lat double precision,
  lng double precision,
  comision_pct numeric(4,2) default 0.10,
  created_at timestamptz default now()
);

create table if not exists gruas (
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

create table if not exists solicitudes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references profiles(id) on delete set null,
  taller_referente_id uuid references talleres(id) on delete set null,
  cliente_nombre_externo text,
  grua_id uuid references gruas(id) on delete set null,
  taller_destino_id uuid references talleres(id) on delete set null,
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
-- TRIGGER de comisiones
-- ------------------------------------------------------------
create or replace function calcular_comisiones()
returns trigger
language plpgsql
as $func$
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
$func$;

drop trigger if exists trg_calcular_comisiones on solicitudes;
create trigger trg_calcular_comisiones
before update on solicitudes
for each row execute function calcular_comisiones();

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------
alter table profiles enable row level security;
alter table talleres enable row level security;
alter table gruas enable row level security;
alter table solicitudes enable row level security;

drop policy if exists "ver propio perfil" on profiles;
create policy "ver propio perfil" on profiles for select using (auth.uid() = id);
drop policy if exists "editar propio perfil" on profiles;
create policy "editar propio perfil" on profiles for update using (auth.uid() = id);
drop policy if exists "crear propio perfil" on profiles;
create policy "crear propio perfil" on profiles for insert with check (auth.uid() = id);

drop policy if exists "ver talleres" on talleres;
create policy "ver talleres" on talleres for select using (true);
drop policy if exists "editar propio taller" on talleres;
create policy "editar propio taller" on talleres for update using (auth.uid() = profile_id);
drop policy if exists "crear propio taller" on talleres;
create policy "crear propio taller" on talleres for insert with check (auth.uid() = profile_id);

drop policy if exists "ver gruas" on gruas;
create policy "ver gruas" on gruas for select using (true);
drop policy if exists "editar propia grua" on gruas;
create policy "editar propia grua" on gruas for update using (auth.uid() = profile_id);
drop policy if exists "crear propia grua" on gruas;
create policy "crear propia grua" on gruas for insert with check (auth.uid() = profile_id);

drop policy if exists "ver solicitudes propias" on solicitudes;
create policy "ver solicitudes propias" on solicitudes for select using (
  auth.uid() = cliente_id
  or auth.uid() in (select profile_id from gruas where id = grua_id)
  or auth.uid() in (select profile_id from talleres where id = taller_referente_id)
  or auth.uid() in (select profile_id from talleres where id = taller_destino_id)
);

drop policy if exists "crear solicitud" on solicitudes;
create policy "crear solicitud" on solicitudes for insert with check (
  auth.uid() = cliente_id
  or auth.uid() in (select profile_id from talleres where id = taller_referente_id)
);

drop policy if exists "actualizar solicitud asignada" on solicitudes;
create policy "actualizar solicitud asignada" on solicitudes for update using (
  auth.uid() in (select profile_id from gruas where id = grua_id)
  or auth.uid() = cliente_id
  or auth.uid() in (select profile_id from talleres where id = taller_referente_id)
);

drop policy if exists "grua ver pendientes" on solicitudes;
create policy "grua ver pendientes" on solicitudes for select using (
  estado = 'pendiente' and grua_id is null
  and exists (select 1 from gruas where profile_id = auth.uid())
);

drop policy if exists "grua aceptar solicitud" on solicitudes;
create policy "grua aceptar solicitud" on solicitudes for update using (
  estado = 'pendiente'
  and exists (select 1 from gruas g where g.profile_id = auth.uid())
);

-- ------------------------------------------------------------
-- REALTIME
-- ------------------------------------------------------------
do $do$ begin
  alter publication supabase_realtime add table solicitudes;
exception when duplicate_object then null; end $do$;

alter table profiles add column if not exists dui text;
delete from solicitudes;

alter table solicitudes drop constraint if exists solicitudes_cliente_id_fkey;
alter table solicitudes add constraint solicitudes_cliente_id_fkey
  foreign key (cliente_id) references profiles(id) on delete set null;

alter table solicitudes drop constraint if exists solicitudes_taller_referente_id_fkey;
alter table solicitudes add constraint solicitudes_taller_referente_id_fkey
  foreign key (taller_referente_id) references talleres(id) on delete set null;

alter table solicitudes drop constraint if exists solicitudes_grua_id_fkey;
alter table solicitudes add constraint solicitudes_grua_id_fkey
  foreign key (grua_id) references gruas(id) on delete set null;

alter table solicitudes drop constraint if exists solicitudes_taller_destino_id_fkey;
alter table solicitudes add constraint solicitudes_taller_destino_id_fkey
  foreign key (taller_destino_id) references talleres(id) on delete set null;