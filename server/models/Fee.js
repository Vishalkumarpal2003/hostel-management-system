const mongoose = require('mongoose');
const createModelProxy = require('./modelProxy');

const feeSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student is required'],
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    amount: {
      type: Number,
      required: [true, 'Fee amount is required'],
      min: [1, 'Amount must be positive'],
    },
    month: {
      type: String,
      required: [true, 'Billing month is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['Paid', 'Pending'],
      default: 'Pending',
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Card', 'Cash', 'Bank Transfer', 'N/A'],
      default: 'UPI',
    },
    transactionId: {
      type: String,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    remarks: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

feeSchema.index({ student: 1, month: 1 }, { unique: true });
feeSchema.index({ status: 1, createdAt: -1 });

const MongooseFee = mongoose.model('Fee', feeSchema);
module.exports = createModelProxy('Fee', MongooseFee);
