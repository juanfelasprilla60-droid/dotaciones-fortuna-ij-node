import { Router } from 'express';
import {
    listUsers, getUser, createUser, updateUser, setUserStatus, deleteUser
} from '../controllers/users.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate, authorize('GERENTE_GENERAL'));

router.get('/', listUsers);
router.get('/:id', getUser);
router.post('/', createUser);
router.put('/:id', updateUser);
router.patch('/:id/status', setUserStatus);
router.delete('/:id', deleteUser);

export default router;
