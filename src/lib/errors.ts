export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const errors = {
  badRequest: (message = "Invalid request", details?: unknown) =>
    new ApiError(400, "VALIDATION_ERROR", message, details),
  unauthorized: (message = "Authentication required") =>
    new ApiError(401, "UNAUTHORIZED", message),
  forbidden: (message = "You do not have permission to do this") =>
    new ApiError(403, "FORBIDDEN", message),
  notFound: (message = "Resource not found") =>
    new ApiError(404, "NOT_FOUND", message),
  conflict: (message = "Request conflicts with the current state", details?: unknown) =>
    new ApiError(409, "CONFLICT", message, details),
  priceChanged: (details?: unknown) =>
    new ApiError(
      409,
      "PRICE_CHANGED",
      "Your order total has changed. Review the new total and try again.",
      details
    ),
  unprocessable: (message = "Request cannot be processed", details?: unknown) =>
    new ApiError(422, "UNPROCESSABLE", message, details),
  tooMany: (message = "Too many requests. Please try again later.") =>
    new ApiError(429, "RATE_LIMITED", message),
  badGateway: (message = "The payment provider is unavailable") =>
    new ApiError(502, "PROVIDER_UNAVAILABLE", message),
  server: (message = "Something went wrong") =>
    new ApiError(500, "INTERNAL_ERROR", message)
};
