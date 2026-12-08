const Room = require('../models/Room');
const Student = require('../models/Student');
const { syncRoomOccupancy, ensureRoomHasCapacity } = require('../utils/roomSync');

const getRooms = async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const filter = {};
    if (status && ['Available', 'Occupied'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { roomNumber: { $regex: search, $options: 'i' } },
        { block: { $regex: search, $options: 'i' } },
        { type: { $regex: search, $options: 'i' } },
      ];
    }

    const [rooms, students] = await Promise.all([
      Room.find(filter).sort({ roomNumber: 1 }),
      Student.find({ assignedRoom: { $ne: null } }).select('name studentId course assignedRoom'),
    ]);

    const studentsByRoom = new Map();
    for (const stu of students) {
      if (!stu.assignedRoom) continue;
      const roomId = String(stu.assignedRoom._id || stu.assignedRoom);
      if (!studentsByRoom.has(roomId)) studentsByRoom.set(roomId, []);
      studentsByRoom.get(roomId).push({
        _id: stu._id,
        name: stu.name,
        studentId: stu.studentId,
        course: stu.course,
      });
    }

    const enriched = rooms.map((room) => {
      const obj = typeof room.toObject === 'function' ? room.toObject() : { ...room };
      const occupants = studentsByRoom.get(String(room._id)) || [];
      return {
        ...obj,
        occupants,
      };
    });

    return res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    return next(error);
  }
};

const createRoom = async (req, res, next) => {
  try {
    const { roomNumber, block, floor, capacity, type, monthlyFee } = req.body;

    const room = await Room.create({
      roomNumber: String(roomNumber).trim().toUpperCase(),
      block: block ? String(block).trim() : 'Block A',
      floor: floor !== undefined ? Number(floor) : 1,
      capacity: Number(capacity),
      occupiedCount: 0,
      type: type || 'Double',
      monthlyFee: monthlyFee !== undefined ? Number(monthlyFee) : 4500,
      status: 'Available',
    });

    return res.status(201).json({
      success: true,
      message: `Room ${room.roomNumber} added successfully.`,
      data: { ...(typeof room.toObject === 'function' ? room.toObject() : room), occupants: [] },
    });
  } catch (error) {
    return next(error);
  }
};

const updateRoom = async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    const currentOccupied = await Student.countDocuments({ assignedRoom: room._id });
    if (req.body.capacity !== undefined && Number(req.body.capacity) < currentOccupied) {
      return res.status(400).json({
        success: false,
        message: `Cannot set capacity to ${req.body.capacity}. Currently ${currentOccupied} student(s) are assigned to room ${room.roomNumber}.`,
      });
    }

    if (req.body.roomNumber !== undefined) room.roomNumber = String(req.body.roomNumber).trim().toUpperCase();
    if (req.body.block !== undefined) room.block = String(req.body.block).trim();
    if (req.body.floor !== undefined) room.floor = Number(req.body.floor);
    if (req.body.capacity !== undefined) room.capacity = Number(req.body.capacity);
    if (req.body.type !== undefined) room.type = req.body.type;
    if (req.body.monthlyFee !== undefined) room.monthlyFee = Number(req.body.monthlyFee);

    room.occupiedCount = currentOccupied;
    room.status = currentOccupied >= Number(room.capacity) ? 'Occupied' : 'Available';

    await room.save();

    return res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} updated successfully.`,
      data: room,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteRoom = async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    const currentOccupied = await Student.countDocuments({ assignedRoom: room._id });
    if (currentOccupied > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete room ${room.roomNumber} while ${currentOccupied} student(s) are assigned. Unassign them first.`,
      });
    }

    await Room.findByIdAndDelete(room._id);

    return res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} deleted successfully.`,
    });
  } catch (error) {
    return next(error);
  }
};

const assignStudentToRoom = async (req, res, next) => {
  try {
    const roomId = req.params.id;
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Please select a student to assign.' });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (student.assignedRoom && String(student.assignedRoom) === String(roomId)) {
      return res.status(400).json({
        success: false,
        message: `${student.name} is already assigned to this room.`,
      });
    }

    const targetRoom = await ensureRoomHasCapacity(roomId, student._id);
    const previousRoomId = student.assignedRoom ? String(student.assignedRoom) : null;

    student.assignedRoom = targetRoom._id;
    await student.save();

    if (previousRoomId && previousRoomId !== String(targetRoom._id)) {
      await syncRoomOccupancy(previousRoomId);
    }
    const updatedRoom = await syncRoomOccupancy(targetRoom._id);

    return res.status(200).json({
      success: true,
      message: `${student.name} assigned to Room ${targetRoom.roomNumber}.`,
      data: updatedRoom,
    });
  } catch (error) {
    return next(error);
  }
};

const unassignStudentFromRoom = async (req, res, next) => {
  try {
    const roomId = req.params.id;
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (!student.assignedRoom || String(student.assignedRoom) !== String(roomId)) {
      return res.status(400).json({
        success: false,
        message: `${student.name} is not currently assigned to this room.`,
      });
    }

    student.assignedRoom = null;
    await student.save();

    const updatedRoom = await syncRoomOccupancy(roomId);

    return res.status(200).json({
      success: true,
      message: `${student.name} unassigned from room.`,
      data: updatedRoom,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getRooms,
  createRoom,
  updateRoom,
  deleteRoom,
  assignStudentToRoom,
  unassignStudentFromRoom,
};
