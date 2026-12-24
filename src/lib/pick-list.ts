// Keyboard moves inside a picklist (components/filter/PickSheet). Pure, so it
// is unit tested.

// Where an arrow, Home or End takes the focus from row `at` of `count` rows, or
// null for any other key. It stops at the ends.
export function moveInList(key: string, at: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case "ArrowDown":
      return Math.min(at + 1, count - 1);
    case "ArrowUp":
      return Math.max(at - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

// The next row after `at` whose label starts with the typed character, going
// round once, or null when none does.
export function typeAhead(char: string, at: number, labels: readonly string[]): number | null {
  const wanted = char.toLocaleLowerCase();
  for (let step = 1; step <= labels.length; step++) {
    const i = (at + step) % labels.length;
    if (labels[i].toLocaleLowerCase().startsWith(wanted)) return i;
  }
  return null;
}
