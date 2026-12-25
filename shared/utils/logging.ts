type Query = Record<string, any>;

/**
 * Describe a database query for logging without its values, which can hold
 * personal details (names, phone numbers, Telegram IDs). Only the document _id
 * is kept, so a failure can still be traced to a record.
 */
export function summariseQuery(filter: Query, update?: Query) {
  return {
    _id: filter._id,
    filterFields: Object.keys(filter),
    ...(update && {
      updateFields: Object.entries(update).flatMap(([operator, fields]) =>
        Object.keys(fields ?? {}).map(field => `${operator}.${field}`)
      ),
    }),
  };
}

/**
 * Describe an error for logging without the data attached to it. grammY errors
 * carry the request payload (chat ID, message text) and, for BotError, the
 * whole Telegram update; logging the raw object would print those.
 */
export function describeError(err: unknown) {
  // Unwrap BotError only. HttpError also has an `error`, but grammY keeps that
  // one out of its message because it can contain the bot token.
  const cause = err instanceof Error && err.name === "BotError" ? (err as any).error : err;
  if (!(cause instanceof Error)) return { message: String(cause) };

  return {
    name: cause.name,
    message: cause.message,
    ...("error_code" in cause && { errorCode: cause.error_code }),
    stack: cause.stack,
  };
}
