
CREATE POLICY "Vyrlo admin read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'vyrlo' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Vyrlo admin insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vyrlo' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Vyrlo admin update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'vyrlo' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Vyrlo admin delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'vyrlo' AND public.has_role(auth.uid(), 'admin'));
