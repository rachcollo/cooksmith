import type { ShoppingItemInput } from '../../domain/shopping/types'

/**
 * The v2 RPC validates each input against its source purchase name and exact
 * decimal amount, then writes v1 physical rows from the sources. Send those
 * source values directly, not the clipped display name or the JS group total.
 * Keep display grouping, legacy row keys and recipe evidence unchanged.
 */
export function plannedShoppingPayload(inputs: ShoppingItemInput[]): ShoppingItemInput[] {
  return inputs.flatMap((input) => {
    if (!input.sourceQuantities?.length) return [input]
    return input.sourceQuantities.map((source) =>
      source.purchaseName && source.purchaseQuantity !== undefined
        ? {
            ...input,
            name: source.purchaseName,
            quantity: source.purchaseQuantity,
            // Keep the caller's unit so the RPC still rejects inconsistent evidence.
            sourceQuantities: [source],
          }
        : { ...input, sourceQuantities: [source] },
    )
  })
}
