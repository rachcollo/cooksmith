import type { HouseholdPreferenceProfile } from '../households/preferences'
import type { DietaryPreferences } from '../onboarding/types'
import type { Recipe } from '../recipes/types'

export const planningFoodRulesVersion = 1

export interface PlanningFoodRules {
  allergies: string[]
  dietary: string[]
}

export type RecipeFoodCheck =
  { kind: 'no-match' } | { kind: 'conflict'; constraints: string[] } | { kind: 'unchecked' }

const groups = {
  peanut: ['peanut', 'groundnut', 'arachis'],
  tree: [
    'almond',
    'brazil nut',
    'cashew',
    'hazelnut',
    'macadamia',
    'pecan',
    'pine nut',
    'pistachio',
    'walnut',
    'marzipan',
    'praline',
    'nut meal',
    'mixed nuts',
  ],
  milk: [
    'milk',
    'butter',
    'cream',
    'cheese',
    'yoghurt',
    'yogurt',
    'ghee',
    'whey',
    'casein',
    'caseinate',
    'lactose',
    'buttermilk',
    'milk solids',
    'mozzarella',
    'parmesan',
    'feta',
    'ricotta',
    'halloumi',
    'mascarpone',
    'paneer',
    'cheddar',
    'brie',
    'custard',
    'kefir',
  ],
  egg: ['egg', 'mayonnaise', 'aioli', 'meringue', 'albumen', 'ovalbumin', 'egg white', 'egg yolk'],
  wheat: [
    'wheat',
    'spelt',
    'durum',
    'semolina',
    'couscous',
    'bulgur',
    'farro',
    'seitan',
    'plain flour',
    'self raising flour',
    'all purpose flour',
    'bread flour',
  ],
  soy: [
    'soy',
    'soya',
    'soybean',
    'soy bean',
    'edamame',
    'tofu',
    'tempeh',
    'miso',
    'tamari',
    'shoyu',
    'textured soy protein',
  ],
  fish: [
    'fish',
    'salmon',
    'tuna',
    'anchovy',
    'anchovies',
    'cod',
    'trout',
    'barramundi',
    'snapper',
    'sardine',
    'mackerel',
    'bonito',
    'basa',
    'hoki',
    'haddock',
    'sea bass',
    'whitebait',
    'worcestershire sauce',
    'surimi',
  ],
  shellfish: [
    'shellfish',
    'prawn',
    'shrimp',
    'crab',
    'lobster',
    'crayfish',
    'yabby',
    'oyster',
    'mussel',
    'clam',
    'scallop',
    'squid',
    'calamari',
    'octopus',
    'abalone',
    'cuttlefish',
    'pipis',
    'cockle',
    'krill',
    'langoustine',
  ],
  pork: ['pork', 'bacon', 'ham', 'pancetta', 'prosciutto', 'speck', 'lard', 'guanciale'],
  meat: [
    'beef',
    'veal',
    'chicken',
    'turkey',
    'duck',
    'lamb',
    'mutton',
    'goat',
    'venison',
    'kangaroo',
    'meat',
    'gelatine',
    'gelatin',
    'tallow',
    'suet',
  ],
} satisfies Record<string, readonly string[]>

const dietary = new Map<string, readonly string[]>([
  ['dairy free', groups.milk],
  ['milk free', groups.milk],
  ['gluten free', [...groups.wheat, 'gluten', 'barley', 'rye', 'oat', 'malt']],
  ['vegetarian', [...groups.meat, ...groups.pork, ...groups.fish, ...groups.shellfish, 'rennet']],
  [
    'vegan',
    [
      ...groups.meat,
      ...groups.pork,
      ...groups.fish,
      ...groups.shellfish,
      ...groups.milk,
      ...groups.egg,
      'honey',
      'rennet',
    ],
  ],
  ['pescatarian', [...groups.meat, ...groups.pork]],
  [
    'halal',
    [...groups.pork, 'wine', 'beer', 'brandy', 'rum', 'whisky', 'whiskey', 'vodka', 'liqueur'],
  ],
  ['kosher', [...groups.pork, ...groups.shellfish]],
])

const allergens = new Map<string, readonly string[]>([
  ['peanut', groups.peanut],
  ['peanuts', groups.peanut],
  ['tree nut', groups.tree],
  ['tree nuts', groups.tree],
  ['nuts', [...groups.tree, ...groups.peanut]],
  ['milk', groups.milk],
  ['dairy', groups.milk],
  ['cow s milk', groups.milk],
  ['cows milk', groups.milk],
  ['egg', groups.egg],
  ['eggs', groups.egg],
  ['wheat', groups.wheat],
  ['soy', groups.soy],
  ['soya', groups.soy],
  ['fish', groups.fish],
  ['shellfish', groups.shellfish],
  ['crustaceans', groups.shellfish],
  ['molluscs', groups.shellfish],
  ['gluten', [...groups.wheat, 'gluten', 'barley', 'rye', 'oat', 'malt']],
  ['lactose', groups.milk],
  ['sesame', ['sesame', 'tahini']],
  ['lupin', ['lupin', 'lupine']],
])

function words(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function contains(text: string, phrase: string): boolean {
  const padded = ` ${text} `
  return [
    phrase,
    `${phrase}s`,
    `${phrase}es`,
    ...(phrase.endsWith('y') ? [`${phrase.slice(0, -1)}ies`] : []),
  ].some((form) => padded.includes(` ${form} `))
}

function labelMatches(text: string, term: string): boolean {
  // These named ingredients are not dairy just because they contain the word
  // milk, butter, cream or cheese. Don't remove other evidence on the same row.
  const milkText = groups.milk.includes(term)
    ? text.replace(
        /\b(?:coconut|oat|rice|soy|soya|almond|cashew|hemp|pea) (?:milk|cream)\b|\b(?:peanut|almond|cashew|nut|seed|cocoa|cacao|apple) butter\b|\bcream of tartar\b/gu,
        ' ',
      )
    : text
  return contains(milkText, term)
}

export function planningFoodRules(
  legacy: DietaryPreferences | undefined,
  saved: HouseholdPreferenceProfile,
): PlanningFoodRules {
  const unique = (values: string[]) => [
    ...new Map(
      values.filter((value) => words(value)).map((value) => [words(value), value]),
    ).values(),
  ]
  return {
    allergies: unique([
      ...(legacy?.allergies ?? []),
      ...saved.people.flatMap((person) => [...person.allergies, ...person.intolerances]),
    ]),
    dietary: unique([...(legacy?.requirements ?? []), ...saved.dietaryRequirements]),
  }
}

export function checkRecipeFood(
  recipe: Pick<Recipe, 'ingredientRows'>,
  rules: PlanningFoodRules | null,
): RecipeFoodCheck {
  if (!rules) return { kind: 'unchecked' }
  if (!rules.allergies.length && !rules.dietary.length) return { kind: 'no-match' }
  const labels = recipe.ingredientRows.map((row) => words(row.name))
  const evidence = recipe.ingredientRows
    .flatMap((row) => [row.name, row.originalLineText, row.legacyName ?? '', row.preparation ?? ''])
    .map(words)
  const matches = (option: string, lookup: ReadonlyMap<string, readonly string[]>) => {
    const key = words(option)
    return (
      key &&
      (lookup.get(key) ?? [key]).some((term) => evidence.some((label) => labelMatches(label, term)))
    )
  }
  const constraints = [
    ...rules.allergies.filter((option) => matches(option, allergens)),
    ...rules.dietary.filter((option) => matches(option, dietary)),
  ]
  if (constraints.length) return { kind: 'conflict', constraints: [...new Set(constraints)] }
  if (rules.allergies.length && (!labels.length || labels.some((label) => !/\p{L}/u.test(label))))
    return { kind: 'unchecked' }
  return { kind: 'no-match' }
}

export function recipeFoodWarning(check: RecipeFoodCheck): string | null {
  if (check.kind === 'no-match') return null
  if (check.kind === 'unchecked')
    return 'Not checked against household allergies and dietary requirements. Review the ingredients before using this recipe.'
  return `Ingredient warning: this recipe may conflict with ${check.constraints.join(', ')}. Check the ingredients before using it.`
}
