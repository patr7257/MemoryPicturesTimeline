"use client";

// Where this browser keeps its PasskeyMemory (src/lib/passkeys.ts). Storage can
// be blocked: then nothing is remembered and nothing breaks.
import { parsePasskeyMemory, type PasskeyMemory } from "./passkeys";

const key = (userId: string) => `vt.passkey.${userId}`;
// Set while signing in with a passkey, before the user id is known here.
const USED = "vt.passkey.used";

export function readPasskeyMemory(userId: string): PasskeyMemory {
  try {
    const memory = parsePasskeyMemory(localStorage.getItem(key(userId)));
    if (localStorage.getItem(USED) === null) return memory;
    localStorage.removeItem(USED);
    writePasskeyMemory(userId, { here: true });
    return { here: true };
  } catch {
    return {};
  }
}

export function writePasskeyMemory(userId: string, memory: PasskeyMemory): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(memory));
  } catch {
    // Asked again next time.
  }
}

export function notePasskeyUsed(): void {
  try {
    localStorage.setItem(USED, "1");
  } catch {
    // Asked once although it is not needed.
  }
}
