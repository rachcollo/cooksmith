begin;
select no_plan();
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);

-- Synthetic generated-plan evidence: the display alias expands beyond 100
-- characters, but its original storage label still fits. Exact decimals
-- must reach the existing RPC without a JavaScript group total.
insert into cooksmith.planned_meals(id,household_id,meal_date,meal_type,title)
values('b1160000-0000-4000-8000-000000000051','20000000-0000-4000-8000-000000000001','2026-12-01','dinner','Generated evidence fixture');
create function pg_temp.generated_evidence() returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'name', product, 'quantity', amount, 'unit', 'ml', 'category', 'pantry',
    'sourceQuantities', jsonb_build_array(jsonb_build_object(
      'name', product, 'quantity', amount::text, 'unit', 'ml',
      'originalText', amount::text || ' ml ' || product,
      'purchaseName', product, 'purchaseQuantity', amount, 'purchaseUnit', 'ml',
      'ingredientIdentityVersion', 2
    ))
  ) order by amount)
  from (values (0.1::numeric),(0.2::numeric)) amounts(amount)
  cross join (values ('evoo synthetic aromatic floral mellow rich robust earthy herbaceous golden cold pressed label')) labels(product);
$$;
select throws_ok($$select cooksmith.reconcile_planned_meal_shopping_v2(
  '20000000-0000-4000-8000-000000000001','b1160000-0000-4000-8000-000000000051',
  jsonb_build_array(jsonb_build_object(
    'name', left(cooksmith.canonical_ingredient_name_v2(pg_temp.generated_evidence()->0->>'name'),100),
    'quantity', 0.30000000000000004, 'unit', 'ml', 'category', 'pantry',
    'sourceQuantities', (pg_temp.generated_evidence()->0->'sourceQuantities') ||
                        (pg_temp.generated_evidence()->1->'sourceQuantities')
  ))
)$$,'23514','Invalid v2 source evidence.','Old display payload reproduces the rejection');
select lives_ok($$select cooksmith.reconcile_planned_meal_shopping_v2(
  '20000000-0000-4000-8000-000000000001','b1160000-0000-4000-8000-000000000051',pg_temp.generated_evidence()
)$$,'Source-shaped client evidence reconciles successfully');
select is((select quantity from cooksmith.shopping_item_contributions
  where planned_meal_id='b1160000-0000-4000-8000-000000000051'),0.3::numeric,'Exact physical amount is retained');
create temporary table generated_before as
select id,shopping_item_id,quantity,source_quantities from cooksmith.shopping_item_contributions
where planned_meal_id='b1160000-0000-4000-8000-000000000051';
select lives_ok($$select cooksmith.reconcile_planned_meal_shopping_v2(
  '20000000-0000-4000-8000-000000000001','b1160000-0000-4000-8000-000000000051',pg_temp.generated_evidence()
)$$,'Retry with identical evidence succeeds');
select is((select count(*) from generated_before b join cooksmith.shopping_item_contributions c
  using(id,shopping_item_id,quantity,source_quantities)),1::bigint,'Retry preserves contribution identity and evidence');

select is((select count(*) from cooksmith.shopping_item_contributions
  where planned_meal_id='b1160000-0000-4000-8000-000000000051'),1::bigint,'Retry does not add a duplicate contribution');

reset role;
select * from finish();
rollback;
