-- Jalankan di Supabase > SQL Editor
create table products(id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz default now());
create table variants(id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade, name text not null, created_at timestamptz default now());
create table photos(id uuid primary key default gen_random_uuid(), variant_id uuid not null references variants on delete cascade, path text not null, created_at timestamptz default now());

alter table products enable row level security;
alter table variants enable row level security;
alter table photos enable row level security;

-- semua orang boleh lihat, hanya admin (login) yang boleh ubah
create policy "read" on products for select using (true);
create policy "read" on variants for select using (true);
create policy "read" on photos for select using (true);
create policy "admin" on products for all to authenticated using (true) with check (true);
create policy "admin" on variants for all to authenticated using (true) with check (true);
create policy "admin" on photos for all to authenticated using (true) with check (true);

insert into storage.buckets(id, name, public) values ('photos', 'photos', true);
create policy "photos read" on storage.objects for select using (bucket_id = 'photos');
create policy "photos admin" on storage.objects for all to authenticated using (bucket_id = 'photos') with check (bucket_id = 'photos');
