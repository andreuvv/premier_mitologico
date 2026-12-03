-- The admin saves the web's card edits into the catalogs (cartas_pb.json /
-- cartas_fx.json) from Explorar cartas, and keeps backups under backups/.
-- Reading stays public ("Public read card catalogs"); nobody deletes from the web.
CREATE POLICY "Admin uploads card catalogs" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'card-catalogs' AND (select public.is_tournament_admin()));

CREATE POLICY "Admin updates card catalogs" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'card-catalogs' AND (select public.is_tournament_admin()))
  WITH CHECK (bucket_id = 'card-catalogs' AND (select public.is_tournament_admin()));
