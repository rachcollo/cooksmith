import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Recipe } from '../../src/domain/recipes/types'
import { buildPlanAdditions } from '../../src/domain/shopping/planGeneration'
import type { Database } from '../../src/infrastructure/database/generated/database.types'
import { createSupabaseShoppingRepository } from '../../src/infrastructure/shopping/supabaseShoppingRepository'

function adapter() {
  const fetch = vi.fn(
    async () => new Response('null', { headers: { 'Content-Type': 'application/json' } }),
  )
  const client = createClient<Database>('https://synthetic.invalid', 'synthetic-public-key', {
    accessToken: async () => 'synthetic-test-token',
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch },
  })
  return { repository: createSupabaseShoppingRepository(client), fetch }
}

describe('Shopping precision at the persistence adapter', () => {
  it.each([0.004, 0.000000000000000001])('rejects %s g before any write', async (quantity) => {
    const { repository, fetch } = adapter()
    const input = { name: 'Synthetic saffron', quantity, unit: 'g', category: 'pantry' as const }
    await expect(repository.create('synthetic-household', input)).rejects.toThrow(
      /two decimal places/,
    )
    await expect(
      repository.updatePurchase!('synthetic-household', [{ id: 'synthetic-item', ...input }]),
    ).rejects.toThrow(/two decimal places/)
    expect(fetch).not.toHaveBeenCalled()
  })
  it.each(['kg', 'L'])(
    'sends exact smaller units for %s without changing ownership or identity',
    async (unit) => {
      const { repository, fetch } = adapter()
      await repository.updatePurchase!('synthetic-household', [
        {
          id: 'synthetic-item',
          name: 'Synthetic',
          quantity: 0.004,
          unit,
          category: 'pantry',
          combineWithPlan: true,
        },
      ])
      const request = fetch.mock.calls[0] as unknown as [RequestInfo, RequestInit]
      const body = JSON.parse(request[1].body as string)
      expect(body.target_household_id).toBe('synthetic-household')
      expect(body.item_inputs).toEqual([
        expect.objectContaining({
          id: 'synthetic-item',
          quantity: 4,
          unit: unit === 'kg' ? 'g' : 'ml',
          combineWithPlan: true,
        }),
      ])
    },
  )
})

describe('Generated Shopping RPC evidence', () => {
  it('sends complete storage names and exact per-source amounts without changing the display group', async () => {
    const { repository, fetch } = adapter()
    const product =
      'evoo synthetic aromatic floral mellow rich robust earthy herbaceous golden cold pressed label'
    const lines = [`0.1 ml ${product}`, `0.2 ml ${product}`]
    const recipe = {
      id: 'synthetic-recipe',
      ingredientRows: [],
      ingredients: lines.join('\n'),
    } as unknown as Recipe
    const { additions } = buildPlanAdditions(
      [
        {
          recipeState: {
            kind: 'active',
            recipe: { id: recipe.id, name: 'Synthetic', archivedAt: null },
          },
        },
      ],
      [recipe],
      [],
    )
    expect(additions).toHaveLength(1)
    const [display] = additions
    expect(display.name).toHaveLength(100)
    expect(display.name).not.toMatch(/label$/)
    expect(display.quantity).toBe(0.30000000000000004)
    await repository.createFromPlan!('synthetic-household', 'synthetic-meal', additions)
    const [url, request] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/rpc/reconcile_planned_meal_shopping_v2')
    expect(JSON.parse(String(request.body))).toEqual({
      target_household_id: 'synthetic-household',
      target_planned_meal_id: 'synthetic-meal',
      ingredient_inputs: [0.1, 0.2].map((quantity, index) => ({
        name: product,
        quantity,
        unit: 'ml',
        category: display.category,
        sourceQuantities: [
          expect.objectContaining({
            originalText: lines[index],
            purchaseName: product,
            purchaseQuantity: quantity,
            ingredientIdentityVersion: 2,
            purchaseUnit: 'ml',
          }),
        ],
      })),
    })
    expect(display.sourceQuantities).toHaveLength(2)
  })
})
