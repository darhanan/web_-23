// Errors that the application throws on purpose. The service only says WHAT went
// wrong (throw new ConflictError(...)); the HTTP status belongs to the error class
// and is used in one place: middlewares/error-handler.js.

export class AppError extends Error {
  /**
   * @param {string} message text that is safe to show to the user
   * @param {Record<string, string>} [fields] messages for single form fields
   */
  constructor(message, fields) {
    super(message);
    this.name = this.constructor.name;
    this.fields = fields;
  }
}

export class ValidationError extends AppError {
  status = 400;
  code = 'ValidationError';
}

export class NotFoundError extends AppError {
  status = 404;
  code = 'NotFound';
}

export class ConflictError extends AppError {
  status = 409;
  code = 'Conflict';
}
