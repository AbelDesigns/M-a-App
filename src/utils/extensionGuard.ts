const EXTENSION_PROTOCOL_PATTERN =
  /\b(?:chrome-extension|moz-extension|safari-extension|safari-web-extension):\/\//i;

export interface ErrorLikeInput {
  filename?: string | null;
  message?: string | null;
  stack?: string | null;
}

/**
 * Returns true strictly when an error originates from a third-party browser
 * extension script (e.g. VPNs or adblockers attempting to patch window.fetch).
 * Never matches errors originating from the application's own bundle.
 */
export function isExternalExtensionError(input: ErrorLikeInput): boolean {
  const filename = typeof input.filename === 'string' ? input.filename : '';
  if (EXTENSION_PROTOCOL_PATTERN.test(filename)) {
    return true;
  }

  const stack = typeof input.stack === 'string' ? input.stack : '';
  if (EXTENSION_PROTOCOL_PATTERN.test(stack)) {
    return true;
  }

  const message = typeof input.message === 'string' ? input.message : '';
  if (EXTENSION_PROTOCOL_PATTERN.test(message)) {
    return true;
  }

  return false;
}

export function extractRejectionErrorLike(reason: unknown): ErrorLikeInput {
  if (reason instanceof Error) {
    return {
      message: reason.message,
      stack: reason.stack,
    };
  }
  if (typeof reason === 'string') {
    return { message: reason };
  }
  if (reason && typeof reason === 'object') {
    const obj = reason as Record<string, unknown>;
    return {
      filename: typeof obj.filename === 'string' ? obj.filename : undefined,
      message: typeof obj.message === 'string' ? obj.message : undefined,
      stack: typeof obj.stack === 'string' ? obj.stack : undefined,
    };
  }
  return {};
}

let guardInstalled = false;

export function installExtensionErrorGuard(): void {
  if (guardInstalled || typeof window === 'undefined') {
    return;
  }
  guardInstalled = true;

  window.addEventListener(
    'error',
    (event: ErrorEvent) => {
      const candidate: ErrorLikeInput = {
        filename: event.filename,
        message: event.message,
        stack: event.error instanceof Error ? event.error.stack : undefined,
      };
      if (isExternalExtensionError(candidate)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    (event: PromiseRejectionEvent) => {
      const candidate = extractRejectionErrorLike(event.reason);
      if (isExternalExtensionError(candidate)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}
