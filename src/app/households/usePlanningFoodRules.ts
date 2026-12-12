import { useContext } from 'react'
import {
  planningFoodRules,
  type PlanningFoodRules,
} from '../../domain/meal-plans/planningFoodRules'
import { useOnboarding } from '../onboarding/onboardingContext'
import { HouseholdPreferencesRepositoryContext } from './householdPreferencesContext'

export function usePlanningFoodRules() {
  const { state } = useOnboarding()
  const preferences = useContext(HouseholdPreferencesRepositoryContext)

  return async (householdId: string): Promise<PlanningFoodRules | null> => {
    if (!preferences || householdId !== state.householdId) return null
    try {
      return planningFoodRules(state.dietary, await preferences.load(householdId))
    } catch {
      return null
    }
  }
}
