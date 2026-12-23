// The app's toasts. An error stays longer than good news, unless the caller says
// otherwise. A tap anywhere removes them all (AppToaster).
import { toast as sonner, type ExternalToast } from "sonner";

export const ERROR_TOAST_MS = 8_000;

export const toast = {
  success: (message: string, options?: ExternalToast) => sonner.success(message, options),
  warning: (message: string, options?: ExternalToast) => sonner.warning(message, { duration: ERROR_TOAST_MS, ...options }),
  error: (message: string, options?: ExternalToast) => sonner.error(message, { duration: ERROR_TOAST_MS, ...options }),
};
