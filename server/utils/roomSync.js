const Room = require('../models/Room');
const Student = require('../models/Student');

/**
 * Recalculates a room's occupiedCount and Available/Occupied status
 * from the actual count of assigned students.
 */
const syncRoomOccupancy = async (roomId) => {
  if (!roomId) return null;
  const targetId = String(roomId._id || roomId);
  const room = await Room.findById(targetId);
  if (!room) return null;

  const occupiedCount = await Student.countDocuments({ assignedRoom: room._id });
  room.occupiedCount = occupiedCount;
  room.status = occupiedCount >= Number(room.capacity) ? 'Occupied' : 'Available';
  await room.save();
  return room;
};

/**
 * Validates that the target room exists and still has at least one free bed.
 */
const ensureRoomHasCapacity = async (roomId, excludeStudentId = null) => {
  const targetId = String(roomId._id || roomId);
  const room = await Room.findById(targetId);
  if (!room) {
    const err = new Error('Selected room was not found.');
    err.statusCode = 404;
    throw err;
  }

  let currentOccupied = await Student.countDocuments({ assignedRoom: room._id });
  if (excludeStudentId) {
    const existingStudent = await Student.findById(excludeStudentId);
    if (
      existingStudent &&
      existingStudent.assignedRoom &&
      String(existingStudent.assignedRoom) === String(room._id)
    ) {
      currentOccupied = Math.max(0, currentOccupied - 1);
    }
  }

  if (currentOccupied >= Number(room.capacity)) {
    const err = new Error(
      `Room ${room.roomNumber} is already at full capacity (${room.capacity}/${room.capacity}).`
    );
    err.statusCode = 400;
    throw err;
  }

  return room;
};

module.exports = { syncRoomOccupancy, ensureRoomHasCapacity };
