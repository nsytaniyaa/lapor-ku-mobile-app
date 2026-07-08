import { Router } from 'express';
import {
  submitFeedback,
  getFeedbackByReport,
  getAllFeedbacks,
  checkFeedback,
} from '../controllers/feedback.controller';
import { authenticateToken } from '../middleware/jwt.middleware';

const router = Router();

router.post('/', authenticateToken, submitFeedback);
router.get('/all', authenticateToken, getAllFeedbacks);
router.get('/check/:report_id', authenticateToken, checkFeedback);
router.get('/:report_id', authenticateToken, getFeedbackByReport);

export default router;
