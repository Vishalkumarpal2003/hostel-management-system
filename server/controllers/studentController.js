const Student = require('../models/Student');
const Fee = require('../models/Fee');
const { syncRoomOccupancy, ensureRoomHasCapacity } = require('../utils/roomSync');

const getStudents = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { course: { $regex: search, $options: 'i' } },
      ];
    }

    const students = await Student.find(filter)
      .populate('assignedRoom', 'roomNumber block floor capacity occupiedCount status monthlyFee')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: students.length,
      data: students,
    });
  } catch (error) {
    return next(error);
  }
};

const getStudentById = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id).populate(
      'assignedRoom',
      'roomNumber block floor capacity occupiedCount status monthlyFee'
    );

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const fees = await Fee.find({ student: student._id }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        student,
        fees,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const createStudent = async (req, res, next) => {
  try {
    const { name, studentId, email, phone, course, address, assignedRoom } = req.body;
    const normalizedRoomId = assignedRoom && String(assignedRoom).trim() ? assignedRoom : null;

    if (normalizedRoomId) {
      await ensureRoomHasCapacity(normalizedRoomId);
    }

    const created = await Student.create({
      name: String(name).trim(),
      studentId: String(studentId).trim().toUpperCase(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).trim(),
      course: String(course).trim(),
      address: String(address).trim(),
      assignedRoom: normalizedRoomId,
    });

    if (normalizedRoomId) {
      await syncRoomOccupancy(normalizedRoomId);
    }

    const populated = await Student.findById(created._id).populate(
      'assignedRoom',
      'roomNumber block floor capacity occupiedCount status monthlyFee'
    );

    return res.status(201).json({
      success: true,
      message: 'Student added successfully.',
      data: populated,
    });
  } catch (error) {
    return next(error);
  }
};

const updateStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const oldRoomId = student.assignedRoom ? String(student.assignedRoom) : null;
    const hasRoomUpdate = Object.prototype.hasOwnProperty.call(req.body, 'assignedRoom');
    const newRoomId = hasRoomUpdate
      ? req.body.assignedRoom && String(req.body.assignedRoom).trim()
        ? String(req.body.assignedRoom)
        : null
      : oldRoomId;

    if (hasRoomUpdate && newRoomId && newRoomId !== oldRoomId) {
      await ensureRoomHasCapacity(newRoomId, student._id);
    }

    if (req.body.name !== undefined) student.name = String(req.body.name).trim();
    if (req.body.studentId !== undefined) student.studentId = String(req.body.studentId).trim().toUpperCase();
    if (req.body.email !== undefined) student.email = String(req.body.email).trim().toLowerCase();
    if (req.body.phone !== undefined) student.phone = String(req.body.phone).trim();
    if (req.body.course !== undefined) student.course = String(req.body.course).trim();
    if (req.body.address !== undefined) student.address = String(req.body.address).trim();
    if (hasRoomUpdate) student.assignedRoom = newRoomId;

    await student.save();

    if (oldRoomId && oldRoomId !== newRoomId) {
      await syncRoomOccupancy(oldRoomId);
    }
    if (newRoomId) {
      await syncRoomOccupancy(newRoomId);
    }

    const populated = await Student.findById(student._id).populate(
      'assignedRoom',
      'roomNumber block floor capacity occupiedCount status monthlyFee'
    );

    return res.status(200).json({
      success: true,
      message: 'Student record updated successfully.',
      data: populated,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const assignedRoomId = student.assignedRoom ? String(student.assignedRoom) : null;

    await Fee.deleteMany({ student: student._id });
    await Student.findByIdAndDelete(student._id);

    if (assignedRoomId) {
      await syncRoomOccupancy(assignedRoomId);
    }

    return res.status(200).json({
      success: true,
      message: 'Student record deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
};
