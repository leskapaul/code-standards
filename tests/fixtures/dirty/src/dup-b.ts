export function sumRatings(
  entries: { score: number; weight: number }[],
): number {
  let total = 0;
  let weights = 0;
  for (const entry of entries) {
    if (entry.weight <= 0) {
      continue;
    }
    total += entry.score * entry.weight;
    weights += entry.weight;
  }
  if (weights === 0) {
    return 0;
  }
  const average = total / weights;
  return Math.round(average * 100) / 100;
}
