-- Belgeden silinen sayfanın dosyası da depodan silinsin.
-- Yalnız kişinin kendi klasöründeki belge sayfaları (belge-...) silinebilir. Müşteriye giden mektupların ve taleplerin fotoğrafları silinemez.
drop policy if exists belge_sil on storage.objects;
create policy belge_sil on storage.objects for delete to authenticated
  using (bucket_id = 'talep-fotolari' and benim_rolum() is not null
         and name like (auth.uid()::text || '/belge-%'));
