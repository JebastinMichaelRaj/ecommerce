/** validate(schema, 'body' | 'query' | 'params') replaces that part of the request with the parsed data. */
module.exports = (schema, part = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[part]);
  if (!result.success) return next(result.error);
  if (part === 'query') Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
  else req[part] = result.data;
  next();
};
