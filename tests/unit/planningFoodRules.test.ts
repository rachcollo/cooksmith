import { describe, expect, it } from 'vitest'
import { EMPTY_HOUSEHOLD_PREFERENCE_PROFILE } from '../../src/domain/households/preferences'
import { checkRecipeFood, planningFoodRules } from '../../src/domain/meal-plans/planningFoodRules'
import {
  proposeWeekMeals,
  randomReplacementRecipe,
} from '../../src/domain/meal-plans/weekGeneration'
import type { Recipe, RecipeIngredient } from '../../src/domain/recipes/types'

function recipe(name?: string, overrides: Partial<Recipe> = {}) {
  return {
    id: name ?? 'unchecked',
    ingredientRows: name ? [{ name, originalLineText: name } as RecipeIngredient] : [],
    ...overrides,
  } as Recipe
}

describe('planning food rules', () => {
  it.each([
    ['Peanuts', 'peanut butter'],
    ['Tree nuts', 'ground almonds'],
    ['Milk', 'unsalted ghee'],
    ['Egg', 'egg yolks'],
    ['Wheat', 'spelt flour'],
    ['Soy', 'miso paste'],
    ['Fish', 'salmon fillet'],
    ['Shellfish', 'cooked prawns'],
    ['sesame', 'tahini'],
    ['lupin', 'lupin flour'],
    ['Kiwifruit', 'sliced kiwifruit'],
  ])('detects %s in %s', (allergy, name) => {
    expect(checkRecipeFood(recipe(name), { allergies: [allergy], dietary: [] })).toEqual({
      kind: 'conflict',
      constraints: [allergy],
    })
  })

  it.each([
    ['Milk', 'coconut milk'],
    ['Milk', 'peanut butter'],
    ['Milk', 'cream of tartar'],
    ['Egg', 'eggplant'],
    ['Fish', 'shellfish'],
    ['Wheat', 'buckwheat'],
    ['Peanuts', 'pea'],
  ])('does not confuse %s with %s', (allergy, name) => {
    expect(checkRecipeFood(recipe(name), { allergies: [allergy], dietary: [] })).toEqual({
      kind: 'no-match',
    })
  })

  it.each([
    ['Vegan', 'honey'],
    ['Vegetarian', 'prawn'],
    ['Pescatarian', 'chicken stock'],
    ['Gluten free', 'barley'],
    ['Dairy free', 'cream cheese'],
    ['Halal', 'bacon'],
  ])('matches a known %s conflict in %s', (requirement, name) => {
    expect(checkRecipeFood(recipe(name), { allergies: [], dietary: [requirement] }).kind).toBe(
      'conflict',
    )
  })

  it('matches source evidence even when the display name omits a second ingredient', () => {
    const combined = recipe('coconut milk')
    combined.ingredientRows[0]!.originalLineText = 'coconut milk and whey powder'
    expect(checkRecipeFood(combined, { allergies: ['Milk'], dietary: [] }).kind).toBe('conflict')
  })

  it('uses both onboarding and Settings across every household member without requiring an ID', () => {
    const rules = planningFoodRules(
      { allergies: ['Milk'], requirements: ['Vegan'] },
      {
        ...EMPTY_HOUSEHOLD_PREFERENCE_PROFILE,
        people: [
          { displayName: 'Synthetic', allergies: ['milk', 'Egg'], intolerances: ['Soy'] },
          { displayName: 'Synthetic Two', allergies: ['Fish'], intolerances: [] },
        ],
        dietaryRequirements: ['Gluten free'],
      },
    )
    expect(rules.allergies.map((x) => x.toLowerCase())).toEqual(['milk', 'egg', 'soy', 'fish'])
    expect(rules.dietary).toEqual(['Vegan', 'Gluten free'])
  })

  it('excludes conflicting shared recipes and unchecked recipes on every automated path', () => {
    const rules = { allergies: ['Milk'], dietary: ['Vegetarian'] }
    const safe = recipe('rice')
    const recipes = [recipe('butter', { scope: 'public' }), recipe(), recipe('chicken'), safe]
    const args = { meals: [], recipes, weekStart: '2026-12-14', rules, random: () => 0 }
    for (const replace of [false, true]) {
      const plan = proposeWeekMeals({ ...args, replace })
      expect(plan.proposals.map((proposal) => proposal.recipe.id)).toEqual([safe.id])
      expect(plan.unfilledDates).toHaveLength(6)
    }
    expect(randomReplacementRecipe(recipes, null, () => 0, rules)).toEqual(safe)
    expect(randomReplacementRecipe(recipes, safe.id, () => 0, rules)).toBeNull()
    expect(proposeWeekMeals({ ...args, replace: false, rules: null }).proposals).toHaveLength(0)
    expect(randomReplacementRecipe(recipes, null, () => 0, null)).toBeNull()
  })
})
