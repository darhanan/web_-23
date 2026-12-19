// Creates and configures the application. It does not open a port (see server.js),
// so the tests can import it.

import express from 'express';
import { join } from 'node:path';

import { formatDateTime } from './lib/datetime.js';
import { STUDENT } from './lib/student.js';
import { LIMITS } from './lib/validate.js';
import { errorHandler } from './middlewares/error-handler.js';
import { logger } from './middlewares/logger.js';
import { notFound } from './middlewares/not-found.js';
import apiRoutes from './routes/api.routes.js';
import calculatorRoutes from './routes/calculator.routes.js';
import classesRoutes from './routes/classes.routes.js';
import pagesRoutes from './routes/pages.routes.js';
import { classSchema, SORT_FIELDS } from './schemas/classes.schema.js';

const app = express();

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', join(import.meta.dirname, 'views'));

// Available in every view
Object.assign(app.locals, {
  student: STUDENT, formatDateTime, classSchema, sortFields: SORT_FIELDS, calculatorLimits: LIMITS,
});

// 1. parsers and static files
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.static(join(import.meta.dirname, 'public')));

// 2. logger
app.use(logger);

// 3. routes
app.use('/', pagesRoutes);
app.use('/classes', classesRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

// 4. no route has answered
app.use(notFound);

// 5. errors of everything above
app.use(errorHandler);

export default app;
