const CONNECTION_LOAD_ERROR_PATTERNS = [
  "Failed to fetch dynamically imported module",
  "dynamically imported module",
  "ChunkLoadError",
  "Loading chunk",
  "Importing a module script failed",
  "Failed to import"
];

function getErrorMessage(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string") {
      return maybeMessage;
    }

    const maybeString = String(error);
    if (maybeString !== "[object Object]") {
      return maybeString;
    }
  }

  return "";
}

export function isConnectionLoadError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();

  return CONNECTION_LOAD_ERROR_PATTERNS.some((pattern) => message.includes(pattern.toLowerCase()));
}
