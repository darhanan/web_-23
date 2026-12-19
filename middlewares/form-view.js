// Remembers which form the request belongs to. If a later step fails with field messages,
// the error handler shows this form again instead of the general error page.

export function formView(view, locals = {}) {
  return (req, res, next) => {
    res.locals.formView = view;
    Object.assign(res.locals, locals);
    next();
  };
}
