-- The product area (D21) replaces the old practice focus, and nothing reads focus any more: the web
-- app and the coach use product_area. Dropping the column also drops its column grants.
alter table public.profiles drop column focus;
