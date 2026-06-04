import express from 'express';
import {
  assignTeacherToClass,
  getAllAssignments,
  getAssignmentWithConnections,
  updateAssignment,
  deleteAssignment,
  getAvailableTeachersForClass,
  getAllClassesAndSections,
  getClassStudents,
  getSubjectsForClass
} from '../controllers/classAssignmentController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import { roleMiddleware } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public assignment routes (accessible to teachers, admin, accountant)
router.get('/class-students', authMiddleware, getClassStudents);
router.get('/subjects/:classId', authMiddleware, getSubjectsForClass);

// Admin/accountant only routes
router.use(authMiddleware, roleMiddleware('admin', 'accountant'));

// Assignment management routes
router.post('/assign', assignTeacherToClass);
router.get('/all', getAllAssignments);
router.get('/available-teachers', getAvailableTeachersForClass);
router.get('/classes-sections', getAllClassesAndSections);
router.get('/:assignmentId', getAssignmentWithConnections);
router.put('/:assignmentId', updateAssignment);
router.delete('/:assignmentId', deleteAssignment);

export default router;
