-- Rodar UMA vez no SQL Editor do Supabase (não roda no banco local).
-- Bucket privado, com limite de 5 MB e só os tipos aceitos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('atestados', 'atestados', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/octet-stream'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Sem políticas em storage.objects: só o servidor (service role) lê, e o envio usa URL assinada.
