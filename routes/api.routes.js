import { Router } from 'express';
import { apiCalculate } from '../controllers/calculator.controller.js';
import { apiList, apiShow } from '../controllers/classes.controller.js';
import { loadItem } from '../middlewares/load-item.js';
import { validate } from '../middlewares/validate.js';
import { listSchema } from '../schemas/classes.schema.js';

const router = Router(); // mounted at /api

router.get('/classes', validate(listSchema, 'query'), apiList);
router.get('/classes/:id', loadItem, apiShow);
router.get('/calculate', apiCalculate);

export default router;
