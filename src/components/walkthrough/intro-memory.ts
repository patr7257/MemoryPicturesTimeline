"use client";

// Whether this device has been through the walkthrough. Storage can be blocked:
// then it is shown again and nothing breaks.
const KEY = "vt.intro";

export function introSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function noteIntroSeen(): void {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Shown once more next time.
  }
}
