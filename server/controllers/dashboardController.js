const Student = require('../models/Student');
const Room = require('../models/Room');
const Fee = require('../models/Fee');

const getDashboardStats = async (req, res, next) => {
  try {
    const [students, rooms, fees] = await Promise.all([
      Student.find().sort({ createdAt: -1 }).populate('assignedRoom', 'roomNumber block type'),
      Room.find().sort({ roomNumber: 1 }),
      Fee.find()
        .sort({ createdAt: -1 })
        .populate('student', 'name studentId email')
        .populate('room', 'roomNumber block'),
    ]);

    const totalStudents = students.length;
    const totalRooms = rooms.length;
    const availableRooms = rooms.filter((r) => r.status === 'Available').length;
    const occupiedRooms = rooms.filter((r) => r.status === 'Occupied').length;

    const totalCapacity = rooms.reduce((sum, r) => sum + Number(r.capacity || 0), 0);
    const totalOccupiedBeds = rooms.reduce((sum, r) => sum + Number(r.occupiedCount || 0), 0);

    const pendingFees = fees.filter((f) => f.status === 'Pending');
    const paidFees = fees.filter((f) => f.status === 'Paid');

    const pendingPaymentsCount = pendingFees.length;
    const pendingFeeAmount = pendingFees.reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const collectedFeeAmount = paidFees.reduce((sum, f) => sum + Number(f.amount || 0), 0);

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalStudents,
          totalRooms,
          availableRooms,
          occupiedRooms,
          pendingPaymentsCount,
          pendingFeeAmount,
          collectedFeeAmount,
          paidPaymentsCount: paidFees.length,
          totalCapacity,
          totalOccupiedBeds,
        },
        recentStudents: students.slice(0, 5),
        recentFees: fees.slice(0, 5),
        roomsOverview: rooms.map((r) => ({
          _id: r._id,
          roomNumber: r.roomNumber,
          block: r.block,
          capacity: r.capacity,
          occupiedCount: r.occupiedCount,
          status: r.status,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getDashboardStats };
