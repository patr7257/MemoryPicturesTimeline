// What a page of the example shows until the browser has read the filter from the
// address. As tall as the screen, so the card below does not jump.
export function ScreenLoading({ title }: { title?: string }) {
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-4 pt-6 sm:px-6">
      {title && <h1 className="font-hand text-4xl leading-none sm:text-5xl">{title}</h1>}
    </main>
  );
}
