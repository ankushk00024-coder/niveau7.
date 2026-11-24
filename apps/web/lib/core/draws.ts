/** A draw counts as a French-category draw (Draw-Day event) when its category names French. */
export function isFrenchDraw(category: string) {
  return /french|fran[cç]ais|francophone/i.test(category);
}
