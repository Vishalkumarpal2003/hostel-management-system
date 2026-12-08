const express = require('express');
const {
  getRooms,
  createRoom,
  updateRoom,
  deleteRoom,
  assignStudentToRoom,
  unassignStudentFromRoom,
} = require('../controllers/roomController');
const { protect } = require('../middleware/authMiddleware');
const { requireFields, validateRoomPayload } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getRooms)
  .post(requireFields(['roomNumber', 'capacity']), validateRoomPayload, createRoom);

router.route('/:id').put(validateRoomPayload, updateRoom).delete(deleteRoom);

router.post('/:id/assign', assignStudentToRoom);
router.post('/:id/unassign', unassignStudentFromRoom);

module.exports = router;
