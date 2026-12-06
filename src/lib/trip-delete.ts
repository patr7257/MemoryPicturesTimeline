// Which stored files may go when a vacation is deleted. Pure, unit-tested.

// A photo moved to another vacation between reading the keys and deleting the
// row survives the delete, and its files must survive with it. Only the keys of
// photos that no longer exist are returned.
export function keysSafeToDelete(
  collected: { photoId: string; keys: string[] }[],
  survivingPhotoIds: ReadonlySet<string>,
): string[] {
  return collected.filter((c) => !survivingPhotoIds.has(c.photoId)).flatMap((c) => c.keys);
}
