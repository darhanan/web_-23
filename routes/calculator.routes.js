import { Router } from 'express';
import { page } from '../controllers/calculator.controller.js';
import { formView } from '../middlewares/form-view.js';

const router = Router(); // mounted at /calculator

router.get('/', formView('calculator'), page);

export default router;
