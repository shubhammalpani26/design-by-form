drop policy "Anonymous can submit pending text reviews" on public.brand_reviews;

create policy "Anonymous can submit pending reviews"
on public.brand_reviews
for insert to anon
with check (
  status = 'pending'::text
  and verified_purchase = false
  and rating >= 1
  and rating <= 5
  and length(trim(both from author_name)) >= 1
  and length(trim(both from author_name)) <= 100
  and length(trim(both from body)) >= 1
  and length(trim(both from body)) <= 5000
);