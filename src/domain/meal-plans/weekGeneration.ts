import { checkRecipeFood, type PlanningFoodRules } from './planningFoodRules'
import type { Recipe } from '../recipes/types'
import type { PlannedMeal } from './types'
import { weekDays } from './week'

export interface WeekMealProposal {
  mealDate: string
  recipe: Recipe
  manuallySelected?: boolean
}

export interface WeekPlanProposal {
  proposals: WeekMealProposal[]
  preservedMeals: PlannedMeal[]
  replacedMeals: PlannedMeal[]
  unfilledDates: string[]
}

function shuffledRecipes(recipes: Recipe[], random: () => number): Recipe[] {
  const shuffled = recipes.filter((recipe) => !recipe.archivedAt)
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!]
  }
  return shuffled
}

export function randomReplacementRecipe(
  recipes: Recipe[],
  currentRecipeId: string | null,
  random: () => number = Math.random,
  rules: PlanningFoodRules | null = { allergies: [], dietary: [] },
): Recipe | null {
  const candidates = recipes.filter(
    (recipe) =>
      !recipe.archivedAt &&
      recipe.id !== currentRecipeId &&
      checkRecipeFood(recipe, rules).kind === 'no-match',
  )
  if (candidates.length === 0) return null
  return candidates[Math.floor(random() * candidates.length)] ?? null
}

export function proposeWeekMeals({
  meals,
  recipes,
  replace,
  weekStart,
  random = Math.random,
  rules = { allergies: [], dietary: [] },
}: {
  meals: PlannedMeal[]
  recipes: Recipe[]
  replace: boolean
  weekStart: string
  random?: () => number
  rules?: PlanningFoodRules | null
}): WeekPlanProposal {
  const days = weekDays(weekStart)
  const dinners = meals.filter((meal) => meal.mealType === 'dinner' && days.includes(meal.mealDate))
  const occupiedDates = new Set(dinners.map((meal) => meal.mealDate))
  const freezerDates = new Set(
    dinners.filter((meal) => meal.freezerMealId).map((meal) => meal.mealDate),
  )
  const targets = replace
    ? days.filter((day) => !freezerDates.has(day))
    : days.filter((day) => !occupiedDates.has(day))
  const existingRecipeIds = new Set(
    replace ? [] : dinners.map((meal) => meal.recipeId).filter((id): id is string => Boolean(id)),
  )
  const candidates = shuffledRecipes(recipes, random).filter(
    (recipe) =>
      !existingRecipeIds.has(recipe.id) && checkRecipeFood(recipe, rules).kind === 'no-match',
  )
  const proposals = targets.flatMap((mealDate, index) => {
    const recipe = candidates[index]
    return recipe ? [{ mealDate, recipe }] : []
  })

  return {
    proposals,
    preservedMeals: replace ? dinners.filter((meal) => meal.freezerMealId) : dinners,
    replacedMeals: replace ? dinners.filter((meal) => !meal.freezerMealId) : [],
    unfilledDates: targets.slice(proposals.length),
  }
}

export function recipeSourceForPlan(recipe: Recipe): 'household' | 'imported' {
  return recipe.scope === 'public' || recipe.scope === 'private' ? 'imported' : 'household'
}
