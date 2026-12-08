const Fee = require('../models/Fee');
const Student = require('../models/Student');

const getFees = async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const studentId = String(req.query.studentId || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    const filter = {};
    if (status && ['Paid', 'Pending'].includes(status)) {
      filter.status = status;
    }
    if (studentId) {
      filter.student = studentId;
    }

    let fees = await Fee.find(filter)
      .populate('student', 'name studentId email course assignedRoom')
      .populate('room', 'roomNumber block monthlyFee')
      .sort({ createdAt: -1 });

    if (search) {
      fees = fees.filter((fee) => {
        const stuName = String(fee.student?.name || '').toLowerCase();
        const stuCode = String(fee.student?.studentId || '').toLowerCase();
        const month = String(fee.month || '').toLowerCase();
        const txn = String(fee.transactionId || '').toLowerCase();
        return (
          stuName.includes(search) ||
          stuCode.includes(search) ||
          month.includes(search) ||
          txn.includes(search)
        );
      });
    }

    const totals = fees.reduce(
      (acc, fee) => {
        const amt = Number(fee.amount || 0);
        if (fee.status === 'Paid') {
          acc.collectedAmount += amt;
          acc.paidCount += 1;
        } else {
          acc.pendingAmount += amt;
          acc.pendingCount += 1;
        }
        return acc;
      },
      { collectedAmount: 0, pendingAmount: 0, paidCount: 0, pendingCount: 0 }
    );

    return res.status(200).json({
      success: true,
      count: fees.length,
      summary: totals,
      data: fees,
    });
  } catch (error) {
    return next(error);
  }
};

const createFee = async (req, res, next) => {
  try {
    const { student: studentId, amount, month, status, paymentMethod, transactionId, remarks } = req.body;

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Selected student not found.' });
    }

    const cleanStatus = status || 'Paid';
    const isPaid = cleanStatus === 'Paid';

    const created = await Fee.create({
      student: student._id,
      room: student.assignedRoom || null,
      amount: Number(amount),
      month: String(month).trim(),
      status: cleanStatus,
      paymentMethod: isPaid ? paymentMethod || 'UPI' : 'N/A',
      transactionId: isPaid
        ? String(transactionId || `TXN-${Date.now().toString().slice(-6)}`).trim()
        : '',
      paidAt: isPaid ? new Date() : null,
      remarks: remarks ? String(remarks).trim() : '',
    });

    const populated = await Fee.findById(created._id)
      .populate('student', 'name studentId email course')
      .populate('room', 'roomNumber block monthlyFee');

    return res.status(201).json({
      success: true,
      message: `Fee record created for ${student.name} (${created.month}).`,
      data: populated,
    });
  } catch (error) {
    return next(error);
  }
};

const updateFee = async (req, res, next) => {
  try {
    const fee = await Fee.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ success: false, message: 'Fee record not found.' });
    }

    const previousStatus = fee.status;

    if (req.body.amount !== undefined) fee.amount = Number(req.body.amount);
    if (req.body.month !== undefined) fee.month = String(req.body.month).trim();
    if (req.body.status !== undefined) fee.status = req.body.status;
    if (req.body.paymentMethod !== undefined) fee.paymentMethod = req.body.paymentMethod;
    if (req.body.transactionId !== undefined) fee.transactionId = String(req.body.transactionId).trim();
    if (req.body.remarks !== undefined) fee.remarks = String(req.body.remarks).trim();

    if (fee.status === 'Paid') {
      if (previousStatus !== 'Paid' || !fee.paidAt) {
        fee.paidAt = new Date();
      }
      if (!fee.paymentMethod || fee.paymentMethod === 'N/A') {
        fee.paymentMethod = 'UPI';
      }
      if (!fee.transactionId) {
        fee.transactionId = `TXN-${Date.now().toString().slice(-6)}`;
      }
    } else {
      fee.paidAt = null;
      fee.paymentMethod = 'N/A';
      fee.transactionId = '';
    }

    await fee.save();

    const populated = await Fee.findById(fee._id)
      .populate('student', 'name studentId email course')
      .populate('room', 'roomNumber block monthlyFee');

    return res.status(200).json({
      success: true,
      message: 'Fee record updated successfully.',
      data: populated,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteFee = async (req, res, next) => {
  try {
    const deleted = await Fee.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Fee record not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Fee record deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getFees,
  createFee,
  updateFee,
  deleteFee,
};
