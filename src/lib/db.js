export function items(result) {
  if (!result) return [];
  if (Array.isArray(result)) return result;
  return result.items ?? [];
}

export function first(result) {
  return items(result)[0] ?? null;
}