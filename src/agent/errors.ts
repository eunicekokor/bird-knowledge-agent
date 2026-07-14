/**
 * Raised when the pipeline detects a condition the user should fix
 * (e.g. an empty question). server.ts catches this specifically and
 * returns the message directly to the UI instead of the generic fallback.
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
