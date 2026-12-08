const express = require('express');
const {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
} = require('../controllers/studentController');
const { protect } = require('../middleware/authMiddleware');
const { requireFields, validateStudentPayload } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getStudents)
  .post(
    requireFields(['name', 'studentId', 'email', 'phone', 'course', 'address']),
    validateStudentPayload,
    createStudent
  );

router
  .route('/:id')
  .get(getStudentById)
  .put(validateStudentPayload, updateStudent)
  .delete(deleteStudent);

module.exports = router;
