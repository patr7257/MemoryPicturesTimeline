// Inside a sentence: "Holm" and "The Holm family" both read as "the Holm family".
export function familyLabel(name: string): string {
  return /famil/i.test(name) || /^the\s/i.test(name) ? name.replace(/^The /, "the ") : `the ${name} family`;
}
