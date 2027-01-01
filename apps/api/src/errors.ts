/** An expected failure. The error handler in app.ts turns it into an HTTP response. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const unauthenticated = () =>
  new AppError(401, "UNAUTHENTICATED", "Send a known user id in the X-User-Id header");
export const forbidden = (message: string) => new AppError(403, "FORBIDDEN", message);
export const notFound = (what: string) => new AppError(404, "NOT_FOUND", `${what} not found`);
export const conflict = (message: string) => new AppError(409, "CONFLICT", message);
