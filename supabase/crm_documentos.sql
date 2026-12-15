-- Stefanini 2 · CRM: arquivos dos documentos (PDTI, editais, propostas, contratos…)
-- Aditivo e idempotente: cria só o bucket privado e as regras de acesso de cada usuário à própria pasta.
-- Caminho dos arquivos: <uid do usuário>/<id do documento>/<versão>-<nome do arquivo>
-- Os dados dos documentos (nome, tipo, datas, vínculos, versões) ficam em olimpo_data, chaves "stefanini2:crm:*".

insert into storage.buckets (id, name, public, file_size_limit)
values ('crm-documentos', 'crm-documentos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "crm-documentos: ler os seus" on storage.objects;
create policy "crm-documentos: ler os seus" on storage.objects for select to authenticated
  using (bucket_id = 'crm-documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "crm-documentos: enviar os seus" on storage.objects;
create policy "crm-documentos: enviar os seus" on storage.objects for insert to authenticated
  with check (bucket_id = 'crm-documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "crm-documentos: apagar os seus" on storage.objects;
create policy "crm-documentos: apagar os seus" on storage.objects for delete to authenticated
  using (bucket_id = 'crm-documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);
