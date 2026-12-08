const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,15}$/;

const requireFields = (fields) => (req, res, next) => {
  const missing = fields.filter((field) => {
    const value = req.body[field];
    return value === undefined || value === null || String(value).trim() === '';
  });

  if (missing.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Missing required field(s): ${missing.join(', ')}`,
    });
  }
  return next();
};

const validateStudentPayload = (req, res, next) => {
  const { email, phone, name, studentId } = req.body;

  if (name !== undefined && String(name).trim().length < 2) {
    return res.status(400).json({ success: false, message: 'Student name must be at least 2 characters.' });
  }
  if (studentId !== undefined && String(studentId).trim().length < 2) {
    return res.status(400).json({ success: false, message: 'Student ID must be at least 2 characters.' });
  }
  if (email !== undefined && !EMAIL_REGEX.test(String(email).trim())) {
    return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
  }
  if (phone !== undefined && !PHONE_REGEX.test(String(phone).trim())) {
    return res.status(400).json({ success: false, message: 'Please provide a valid phone number (7-15 digits).' });
  }
  return next();
};

const validateRoomPayload = (req, res, next) => {
  const { roomNumber, capacity, floor, monthlyFee } = req.body;

  if (roomNumber !== undefined && String(roomNumber).trim().length < 1) {
    return res.status(400).json({ success: false, message: 'Room number is required.' });
  }
  if (capacity !== undefined) {
    const capNum = Number(capacity);
    if (!Number.isInteger(capNum) || capNum < 1 || capNum > 10) {
      return res.status(400).json({ success: false, message: 'Room capacity must be an integer between 1 and 10.' });
    }
  }
  if (floor !== undefined && (Number.isNaN(Number(floor)) || Number(floor) < 0)) {
    return res.status(400).json({ success: false, message: 'Floor must be 0 or greater.' });
  }
  if (monthlyFee !== undefined && (Number.isNaN(Number(monthlyFee)) || Number(monthlyFee) < 0)) {
    return res.status(400).json({ success: false, message: 'Monthly fee must be a positive number.' });
  }
  return next();
};

const validateFeePayload = (req, res, next) => {
  const { amount, status } = req.body;

  if (amount !== undefined && (Number.isNaN(Number(amount)) || Number(amount) <= 0)) {
    return res.status(400).json({ success: false, message: 'Fee amount must be greater than 0.' });
  }
  if (status !== undefined && !['Paid', 'Pending'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Fee status must be Paid or Pending.' });
  }
  return next();
};

module.exports = {
  requireFields,
  validateStudentPayload,
  validateRoomPayload,
  validateFeePayload,
};
