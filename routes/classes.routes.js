import { Router } from 'express';
import * as controller from '../controllers/classes.controller.js';
import { formView } from '../middlewares/form-view.js';
import { loadItem } from '../middlewares/load-item.js';
import { validate } from '../middlewares/validate.js';
import { classSchema, listPageSchema } from '../schemas/classes.schema.js';

const router = Router(); // mounted at /classes

const createForm = formView('classes/form', { mode: 'create' });
const updateForm = formView('classes/form', { mode: 'edit' });

router.get('/', validate(listPageSchema, 'query'), controller.list);
router.post('/', createForm, validate(classSchema), controller.create);

// /new must stay above /:id, otherwise "new" is treated as an id
router.get('/new', createForm, controller.newForm);

router.get('/:id', loadItem, controller.show);
router.post('/:id', loadItem, updateForm, validate(classSchema), controller.update);
router.get('/:id/edit', loadItem, updateForm, controller.editForm);
router.post('/:id/delete', loadItem, controller.remove);

export default router;
