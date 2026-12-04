-- Dishes: a custom food whose recipe (1 to 30 ingredients, raw grams + per-100 g values) is kept; plain custom foods keep null.
-- CASE keeps jsonb_array_length off non-arrays (it errors on them; AND order is not guaranteed).
alter table public.custom_food add column ingredients jsonb check (
  case
    when ingredients is null then true
    when jsonb_typeof(ingredients) = 'array' then jsonb_array_length(ingredients) between 1 and 30
    else false
  end
);
