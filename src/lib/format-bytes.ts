// Byte formatting, kept free of plan prices so client components can import it.
export const GB = 1024 ** 3;

const KB = 1024;
const MB = KB * 1024;

export function formatBytes(n: number): string {
  if (n < KB) return `${n} B`;
  // Floor, so a size just under a unit never reads as "1024" of the smaller one.
  if (n < MB) return `${Math.floor(n / KB)} KB`;
  if (n < GB) return `${Math.floor(n / MB)} MB`;
  // Whole gigabytes read without a decimal: "2 GB", not "2.0 GB".
  return `${(n / GB).toFixed(1).replace(/\.0$/, "")} GB`;
}
