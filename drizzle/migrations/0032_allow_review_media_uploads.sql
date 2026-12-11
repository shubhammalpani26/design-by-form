create policy "Anyone can upload review media"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'product-images' and name like 'reviews/%');