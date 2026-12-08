const Admin = require('../models/Admin');
const Room = require('../models/Room');
const Student = require('../models/Student');
const Fee = require('../models/Fee');

const DEFAULT_ADMIN = {
  name: 'Hostel Warden',
  email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@hostelhub.com',
  password: process.env.DEFAULT_ADMIN_PASSWORD || 'admin123',
  role: 'admin',
};

const SAMPLE_ROOMS = [
  { roomNumber: 'A-101', block: 'Block A', floor: 1, capacity: 2, type: 'Double', monthlyFee: 5000 },
  { roomNumber: 'A-102', block: 'Block A', floor: 1, capacity: 2, type: 'Double', monthlyFee: 5000 },
  { roomNumber: 'A-103', block: 'Block A', floor: 1, capacity: 1, type: 'Single', monthlyFee: 7000 },
  { roomNumber: 'B-201', block: 'Block B', floor: 2, capacity: 3, type: 'Triple', monthlyFee: 4000 },
  { roomNumber: 'B-202', block: 'Block B', floor: 2, capacity: 2, type: 'Double', monthlyFee: 5000 },
  { roomNumber: 'C-301', block: 'Block C', floor: 3, capacity: 4, type: 'Dormitory', monthlyFee: 3200 },
];

const SAMPLE_STUDENTS = [
  {
    name: 'Aarav Sharma',
    studentId: 'CS2024001',
    email: 'aarav.sharma@student.edu',
    phone: '9876543210',
    course: 'B.Tech Computer Science',
    address: 'Sector 14, Gurugram, Haryana',
    roomNumber: 'A-101',
  },
  {
    name: 'Priya Verma',
    studentId: 'CS2024002',
    email: 'priya.verma@student.edu',
    phone: '9876543211',
    course: 'B.Tech Information Technology',
    address: 'Gomti Nagar, Lucknow, UP',
    roomNumber: 'A-101',
  },
  {
    name: 'Rohan Mehta',
    studentId: 'EC2024003',
    email: 'rohan.mehta@student.edu',
    phone: '9876543212',
    course: 'B.Tech Electronics',
    address: 'Kothrud, Pune, Maharashtra',
    roomNumber: 'A-102',
  },
  {
    name: 'Sneha Nair',
    studentId: 'ME2024004',
    email: 'sneha.nair@student.edu',
    phone: '9876543213',
    course: 'B.Tech Mechanical',
    address: 'Edappally, Kochi, Kerala',
    roomNumber: 'A-103',
  },
  {
    name: 'Karan Patel',
    studentId: 'CS2024005',
    email: 'karan.patel@student.edu',
    phone: '9876543214',
    course: 'B.Tech Computer Science',
    address: 'Navrangpura, Ahmedabad, Gujarat',
    roomNumber: 'B-201',
  },
  {
    name: 'Ananya Gupta',
    studentId: 'CE2024006',
    email: 'ananya.gupta@student.edu',
    phone: '9876543215',
    course: 'B.Tech Civil Engineering',
    address: 'Malviya Nagar, Jaipur, Rajasthan',
    roomNumber: null,
  },
];

const getCurrentMonthLabel = () => {
  const now = new Date();
  return now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

const seedInitialData = async () => {
  let admin = await Admin.findOne({ email: DEFAULT_ADMIN.email });
  if (!admin) {
    admin = await Admin.create(DEFAULT_ADMIN);
  }

  const existingRoomsCount = await Room.countDocuments();
  if (existingRoomsCount > 0) {
    return { seeded: false, reason: 'Database already initialized' };
  }

  const createdRooms = {};
  for (const roomData of SAMPLE_ROOMS) {
    const room = await Room.create({ ...roomData, occupiedCount: 0, status: 'Available' });
    createdRooms[room.roomNumber] = room;
  }

  const currentMonth = getCurrentMonthLabel();

  for (let i = 0; i < SAMPLE_STUDENTS.length; i += 1) {
    const { roomNumber, ...studentInfo } = SAMPLE_STUDENTS[i];
    const assignedRoom = roomNumber ? createdRooms[roomNumber] : null;

    const student = await Student.create({
      ...studentInfo,
      assignedRoom: assignedRoom ? assignedRoom._id : null,
    });

    if (assignedRoom) {
      const count = await Student.countDocuments({ assignedRoom: assignedRoom._id });
      assignedRoom.occupiedCount = count;
      assignedRoom.status = count >= assignedRoom.capacity ? 'Occupied' : 'Available';
      await assignedRoom.save();
    }

    const isPaid = i % 2 === 0;
    await Fee.create({
      student: student._id,
      room: assignedRoom ? assignedRoom._id : null,
      amount: assignedRoom ? assignedRoom.monthlyFee : 4500,
      month: currentMonth,
      status: isPaid ? 'Paid' : 'Pending',
      paymentMethod: isPaid ? 'UPI' : 'N/A',
      transactionId: isPaid ? `TXN-${100100 + i}` : '',
      paidAt: isPaid ? new Date() : null,
      remarks: isPaid ? 'Monthly hostel & mess fee' : 'Due for current month',
    });
  }

  return { seeded: true };
};

module.exports = { seedInitialData, DEFAULT_ADMIN };
