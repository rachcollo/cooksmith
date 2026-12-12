import { usePlanningFoodRules } from '../../app/households/usePlanningFoodRules'
import {
  checkRecipeFood,
  recipeFoodWarning,
  type PlanningFoodRules,
} from '../../domain/meal-plans/planningFoodRules'
import {
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { RefreshCw, X } from 'lucide-react'

import { usePlannedMealRepository } from '../../app/meal-plans/plannedMealContext'
import { useRecipeRepository } from '../../app/recipes/recipeContext'
import { useShoppingRepository } from '../../app/shopping/shoppingContext'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { IconButton } from '../../components/ui/IconButton'
import {
  proposeWeekMeals,
  randomReplacementRecipe,
  recipeSourceForPlan,
  type WeekMealProposal,
  type WeekPlanProposal,
} from '../../domain/meal-plans/weekGeneration'
import type { PlannedMeal } from '../../domain/meal-plans/types'
import { addDays, formatDisplayDate, formatWeekRange, nextWeek } from '../../domain/meal-plans/week'
import type { Recipe } from '../../domain/recipes/types'
import { buildPlanAdditions } from '../../domain/shopping/planGeneration'
import { RecipeSearchField } from './RecipeSearchField'
import { useFeatureFlags } from '../../app/admin/featureFlagContext'

type Phase = 'loading' | 'choice' | 'confirm-replace' | 'review' | 'success'

interface GenerationState {
  error: string | null
  meals: PlannedMeal[]
  phase: Phase
  plan: WeekPlanProposal | null
  recipes: Recipe[]
  rules: PlanningFoodRules | null
  replace: boolean
  weekStart: string
}

interface ProposalDragDetails {
  active: boolean
  sourceDate: string
  startX: number
  startY: number
  targetDate: string
}

function generationMeal(saved: PlannedMeal, recipe: Recipe): PlannedMeal {
  const linkedRecipe = { id: recipe.id, name: recipe.name, archivedAt: recipe.archivedAt }
  return {
    ...saved,
    recipeId: recipe.id,
    recipeSource: recipeSourceForPlan(recipe),
    linkedRecipe,
    recipeState: { kind: 'active', recipe: linkedRecipe },
  }
}

export function WeekPlanGenerator({
  householdId,
  onApplied,
  targetWeek,
}: {
  householdId: string | null | undefined
  onApplied?: () => void | Promise<void>
  targetWeek: string
}) {
  const loadRules = usePlanningFoodRules()
  const plannedMeals = usePlannedMealRepository()
  const recipeRepository = useRecipeRepository()
  const shopping = useShoppingRepository()
  const featureFlags = useFeatureFlags()
  const [state, setState] = useState<GenerationState | null>(null)
  const [applying, setApplying] = useState(false)
  const [draggingDate, setDraggingDate] = useState<string | null>(null)
  const [dropTargetDate, setDropTargetDate] = useState<string | null>(null)
  const proposalDrag = useRef<ProposalDragDetails | null>(null)
  const suppressProposalClick = useRef(false)

  async function load(target: string) {
    if (!householdId) return
    setState({
      error: null,
      meals: [],
      phase: 'loading',
      plan: null,
      recipes: [],
      rules: null,
      replace: false,
      weekStart: target,
    })
    try {
      const [meals, recipes, rules] = await Promise.all([
        plannedMeals.listWeek(householdId, target, addDays(target, 6)),
        recipeRepository.list(householdId),
        loadRules(householdId),
      ])
      if (!rules)
        throw new Error('Household food preferences could not be checked. Close and try again.')
      const activeRecipes = recipes.filter((recipe) => !recipe.archivedAt)
      const full =
        new Set(meals.filter((meal) => meal.mealType === 'dinner').map((meal) => meal.mealDate))
          .size >= 7
      setState({
        error: null,
        meals,
        phase: full ? 'choice' : 'review',
        plan: full
          ? null
          : proposeWeekMeals({
              meals,
              recipes: activeRecipes,
              replace: false,
              weekStart: target,
              rules,
            }),
        recipes: activeRecipes,
        rules,
        replace: false,
        weekStart: target,
      })
    } catch (error) {
      setState((current) =>
        current
          ? {
              ...current,
              error:
                error instanceof Error && error.message.startsWith('Household food preferences')
                  ? error.message
                  : 'Cooksmith could not prepare this week. Close and try again.',
              phase: 'review',
            }
          : current,
      )
    }
  }

  function prepareReplacement() {
    setState((current) => {
      if (!current) return current
      return {
        ...current,
        phase: 'review',
        plan: proposeWeekMeals({
          meals: current.meals,
          recipes: current.recipes,
          replace: true,
          rules: current.rules,
          weekStart: current.weekStart,
        }),
        replace: true,
      }
    })
  }

  function changeProposal(mealDate: string, recipeId: string) {
    setState((current) => {
      if (!current?.plan) return current
      const recipe = current.recipes.find((candidate) => candidate.id === recipeId)
      if (!recipe) return current
      return {
        ...current,
        plan: {
          ...current.plan,
          proposals: current.plan.proposals.map((proposal) =>
            proposal.mealDate === mealDate
              ? { ...proposal, recipe, manuallySelected: true }
              : proposal,
          ),
        },
      }
    })
  }

  function replaceProposal(mealDate: string) {
    setState((current) => {
      if (!current?.plan) return current
      const proposal = current.plan.proposals.find((candidate) => candidate.mealDate === mealDate)
      if (!proposal) return current
      const recipe = randomReplacementRecipe(
        current.recipes,
        proposal.recipe.id,
        Math.random,
        current.rules,
      )
      if (!recipe)
        return { ...current, error: 'No other recipe passed the household ingredient filter.' }
      return {
        ...current,
        error: null,
        plan: {
          ...current.plan,
          proposals: current.plan.proposals.map((candidate) =>
            candidate.mealDate === mealDate
              ? { ...candidate, recipe, manuallySelected: false }
              : candidate,
          ),
        },
      }
    })
  }

  function swapProposalRecipes(sourceDate: string, targetDate: string) {
    if (sourceDate === targetDate) return
    setState((current) => {
      if (!current?.plan) return current
      const source = current.plan.proposals.find((proposal) => proposal.mealDate === sourceDate)
      const target = current.plan.proposals.find((proposal) => proposal.mealDate === targetDate)
      if (!source || !target) return current
      return {
        ...current,
        plan: {
          ...current.plan,
          proposals: current.plan.proposals.map((proposal) => {
            if (proposal.mealDate === sourceDate)
              return {
                ...proposal,
                recipe: target.recipe,
                manuallySelected: target.manuallySelected,
              }
            if (proposal.mealDate === targetDate)
              return {
                ...proposal,
                recipe: source.recipe,
                manuallySelected: source.manuallySelected,
              }
            return proposal
          }),
        },
      }
    })
  }

  function startProposalDrag(mealDate: string, event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return
    proposalDrag.current = {
      active: false,
      sourceDate: mealDate,
      startX: event.clientX,
      startY: event.clientY,
      targetDate: mealDate,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function continueProposalDrag(event: ReactPointerEvent<HTMLElement>) {
    const details = proposalDrag.current
    if (!details) return
    const distance = Math.hypot(event.clientX - details.startX, event.clientY - details.startY)
    if (!details.active && distance < 8) return
    details.active = true
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-proposal-date]')
    if (target?.dataset.proposalDate) details.targetDate = target.dataset.proposalDate
    setDraggingDate(details.sourceDate)
    setDropTargetDate(details.targetDate)
  }

  function finishProposalDrag(event: ReactPointerEvent<HTMLElement>) {
    const details = proposalDrag.current
    proposalDrag.current = null
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDraggingDate(null)
    setDropTargetDate(null)
    if (details?.active) {
      suppressProposalClick.current = true
      window.setTimeout(() => {
        suppressProposalClick.current = false
      }, 0)
      swapProposalRecipes(details.sourceDate, details.targetDate)
    }
  }

  function moveProposalWithKeyboard(
    mealDate: string,
    event: ReactKeyboardEvent<HTMLButtonElement>,
  ) {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
    const proposals = state?.plan?.proposals ?? []
    const sourceIndex = proposals.findIndex((proposal) => proposal.mealDate === mealDate)
    const target = proposals[sourceIndex + (event.key === 'ArrowUp' ? -1 : 1)]
    if (!target) return
    event.preventDefault()
    swapProposalRecipes(mealDate, target.mealDate)
  }

  function removeProposal(mealDate: string) {
    setState((current) => {
      if (!current?.plan) return current
      return {
        ...current,
        plan: {
          ...current.plan,
          proposals: current.plan.proposals.filter((proposal) => proposal.mealDate !== mealDate),
          unfilledDates: [...current.plan.unfilledDates, mealDate].sort(),
        },
      }
    })
  }

  async function reconcileShopping(meal: PlannedMeal, recipe: Recipe) {
    if (!householdId || !shopping.createFromPlan) return
    const additions = buildPlanAdditions([generationMeal(meal, recipe)], [recipe], []).additions
    await shopping.createFromPlan(householdId, meal.id, additions)
  }

  async function applyPlan() {
    if (!householdId || !state?.plan || applying || state.plan.proposals.length === 0) return
    setApplying(true)
    setState((current) => (current ? { ...current, error: null } : current))
    try {
      const [latestRules, latestRecipes] = await Promise.all([
        loadRules(householdId),
        recipeRepository.list(householdId),
      ])
      if (!latestRules)
        throw new Error('Household food preferences could not be checked. Try again before saving.')
      const warnings = state.plan.proposals.flatMap(({ recipe, manuallySelected }) => {
        const latest = latestRecipes.find(
          (candidate) =>
            candidate.id === recipe.id &&
            recipeSourceForPlan(candidate) === recipeSourceForPlan(recipe),
        )
        if (!latest || latest.archivedAt || latest.updatedAt !== recipe.updatedAt)
          throw new Error('A recipe has changed. Close and generate the week again.')
        const warning = recipeFoodWarning(checkRecipeFood(latest, latestRules))
        if (!warning) return []
        if (!manuallySelected)
          throw new Error(
            'Household food preferences have changed. Close and generate the week again.',
          )
        return [recipe.name + ': ' + warning]
      })
      if (
        warnings.length &&
        !window.confirm(warnings.join('\n') + '\n\nSave these manually selected recipes?')
      )
        return
      let currentMeals = await plannedMeals.listWeek(
        householdId,
        state.weekStart,
        addDays(state.weekStart, 6),
      )
      if (state.replace) {
        for (const meal of currentMeals.filter((candidate) => candidate.mealType === 'dinner')) {
          await plannedMeals.remove(meal.id)
        }
        currentMeals = []
      }

      for (const proposal of state.plan.proposals) {
        const existing = currentMeals.find(
          (meal) => meal.mealType === 'dinner' && meal.mealDate === proposal.mealDate,
        )
        if (existing) {
          if (existing.recipeId === proposal.recipe.id) {
            await reconcileShopping(existing, proposal.recipe)
          }
          continue
        }
        const source = recipeSourceForPlan(proposal.recipe)
        const saved = await plannedMeals.create(householdId, {
          mealDate: proposal.mealDate,
          mealType: 'dinner',
          title: proposal.recipe.name,
          notes: null,
          recipeId: proposal.recipe.id,
          recipeSource: source,
        })
        currentMeals.push(generationMeal(saved, proposal.recipe))
        await reconcileShopping(saved, proposal.recipe)
      }
      await onApplied?.()
      if (featureFlags.enabled('planner_apply_confirmation')) {
        setState((current) => (current ? { ...current, phase: 'success' } : current))
      } else {
        setState(null)
      }
    } catch (error) {
      setState((current) =>
        current
          ? {
              ...current,
              error:
                error instanceof Error
                  ? error.message
                  : 'Cooksmith could not apply that plan. Try again safely.',
            }
          : current,
      )
    } finally {
      setApplying(false)
    }
  }

  return (
    <>
      <Button type="button" variant="accent" onClick={() => void load(targetWeek)}>
        Plan my week
      </Button>
      {state ? (
        <Dialog
          open
          title={state.phase === 'review' && state.replace ? 'Replace my week' : 'Plan my week'}
          description={formatWeekRange(state.weekStart)}
          onOpenChange={(open) => {
            if (!open && !applying) setState(null)
          }}
        >
          {state.meals.some((meal) => meal.freezerMealId) ? (
            <p>Prepared freezer reservations will be kept.</p>
          ) : null}
          {state.phase === 'loading' ? <p role="status">Preparing your week…</p> : null}

          {state.phase === 'success' ? (
            <div className="week-plan-dialog">
              <h3>Your week is planned</h3>
              <p>Your dinners and shopping list are ready.</p>
              <div className="dialog-actions">
                <Button type="button" onClick={() => setState(null)}>
                  Done
                </Button>
              </div>
            </div>
          ) : null}

          {state.phase === 'choice' ? (
            <div className="week-plan-dialog">
              <p>This week is already planned. What would you like to do?</p>
              <div className="dialog-actions">
                <Button type="button" onClick={() => void load(nextWeek(state.weekStart))}>
                  Plan next week
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setState({ ...state, phase: 'confirm-replace' })}
                >
                  Replace this week
                </Button>
                <Button type="button" variant="quiet" onClick={() => setState(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}

          {state.phase === 'confirm-replace' ? (
            <div className="week-plan-dialog">
              <p>
                Replace every dinner in this week? Existing dinners will be removed only after you
                review and apply the replacement.
              </p>
              <div className="dialog-actions">
                <Button type="button" onClick={prepareReplacement}>
                  Review replacement
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setState({ ...state, phase: 'choice' })}
                >
                  Keep this week
                </Button>
              </div>
            </div>
          ) : null}

          {state.phase === 'review' ? (
            <div className="week-plan-dialog">
              {state.plan?.preservedMeals.length ? (
                <section aria-labelledby="preserved-meals-heading">
                  <h3 id="preserved-meals-heading">Already planned</h3>
                  <ul>
                    {state.plan.preservedMeals.map((meal) => (
                      <li key={meal.id}>
                        {formatDisplayDate(meal.mealDate)}: {meal.title}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {state.plan?.proposals.length ? (
                <section aria-labelledby="proposed-meals-heading">
                  <h3 id="proposed-meals-heading">Proposed dinners</h3>
                  <p className="visually-hidden" id="week-plan-drag-instructions">
                    Drag the handle to swap dinners between days. With the handle focused, press Alt
                    with the up or down arrow.
                  </p>
                  <div className="week-plan-proposals">
                    {state.plan.proposals.map((proposal: WeekMealProposal) => (
                      <div
                        className={[
                          'week-plan-proposal',
                          draggingDate === proposal.mealDate ? 'dragging' : '',
                          dropTargetDate === proposal.mealDate ? 'drop-target' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        data-proposal-date={proposal.mealDate}
                        key={proposal.mealDate}
                      >
                        <div
                          className="week-plan-drag-zone"
                          onPointerDown={(event) => startProposalDrag(proposal.mealDate, event)}
                          onPointerMove={continueProposalDrag}
                          onPointerUp={finishProposalDrag}
                          onPointerCancel={finishProposalDrag}
                          onClickCapture={(event) => {
                            if (!suppressProposalClick.current) return
                            event.preventDefault()
                            event.stopPropagation()
                          }}
                        >
                          <button
                            className="week-plan-drag-handle"
                            type="button"
                            aria-describedby="week-plan-drag-instructions"
                            aria-label={`Move dinner for ${formatDisplayDate(proposal.mealDate)}`}
                            onKeyDown={(event) =>
                              moveProposalWithKeyboard(proposal.mealDate, event)
                            }
                          ></button>
                          <RecipeSearchField
                            key={`${proposal.mealDate}-${proposal.recipe.id}`}
                            label={formatDisplayDate(proposal.mealDate)}
                            recipe={proposal.recipe}
                            recipes={state.recipes}
                            onSelect={(recipeId) => changeProposal(proposal.mealDate, recipeId)}
                          />
                        </div>
                        <div className="week-plan-proposal-actions">
                          <IconButton
                            aria-label={`Replace dinner for ${formatDisplayDate(proposal.mealDate)} with a random recipe`}
                            onClick={() => replaceProposal(proposal.mealDate)}
                          >
                            <RefreshCw aria-hidden="true" />
                          </IconButton>
                          <IconButton
                            aria-label={`Remove dinner for ${formatDisplayDate(proposal.mealDate)}`}
                            onClick={() => removeProposal(proposal.mealDate)}
                          >
                            <X aria-hidden="true" />
                          </IconButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {state.plan?.proposals.some(
                ({ recipe }) => checkRecipeFood(recipe, state.rules).kind !== 'no-match',
              ) ? (
                <p role="status">
                  A manually chosen recipe has an ingredient warning or hasn’t been checked. Review
                  it before saving.
                </p>
              ) : null}
              {state.plan?.unfilledDates.length ? (
                <p>
                  No permitted recipe is available for{' '}
                  {state.plan.unfilledDates.map(formatDisplayDate).join(', ')}. Those days will stay
                  empty.{' '}
                  {state.rules && (state.rules.allergies.length || state.rules.dietary.length)
                    ? 'The ingredient filter excludes recorded conflicts and leaves unchecked recipes out of allergy-aware suggestions.'
                    : null}
                </p>
              ) : null}
              {!state.plan && !state.error ? <p>Cooksmith could not prepare a proposal.</p> : null}
              {state.error ? (
                <p className="form-error" role="alert">
                  {state.error}
                </p>
              ) : null}
              <div className="dialog-actions">
                <Button
                  type="button"
                  busy={applying}
                  busyLabel="Applying plan"
                  disabled={!state.plan?.proposals.length}
                  onClick={() => void applyPlan()}
                >
                  Apply plan
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={applying}
                  onClick={() => setState(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}
        </Dialog>
      ) : null}
    </>
  )
}
