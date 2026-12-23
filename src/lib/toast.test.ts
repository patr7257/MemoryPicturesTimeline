import { beforeEach, describe, expect, it, vi } from "vitest";

const sonner = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: sonner }));

import { ERROR_TOAST_MS, toast } from "./toast";

describe("toast", () => {
  beforeEach(() => vi.clearAllMocks());
  it("keeps an error up longer than good news", () => {
    toast.success("Saved");
    toast.error("Failed");
    expect(sonner.success).toHaveBeenCalledWith("Saved", undefined);
    expect(sonner.error).toHaveBeenCalledWith("Failed", { duration: ERROR_TOAST_MS });
  });
  it("lets the caller choose", () => {
    toast.error("Failed", { duration: Infinity });
    expect(sonner.error).toHaveBeenCalledWith("Failed", { duration: Infinity });
  });
});
