const mongoose = require('mongoose');
const createModelProxy = require('./modelProxy');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    block: {
      type: String,
      required: [true, 'Hostel block is required'],
      trim: true,
      default: 'Block A',
    },
    floor: {
      type: Number,
      default: 1,
      min: [0, 'Floor cannot be negative'],
    },
    capacity: {
      type: Number,
      required: [true, 'Room capacity is required'],
      min: [1, 'Room capacity must be at least 1'],
      max: [10, 'Room capacity cannot exceed 10'],
    },
    occupiedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    type: {
      type: String,
      enum: ['Single', 'Double', 'Triple', 'Dormitory'],
      default: 'Double',
    },
    monthlyFee: {
      type: Number,
      required: [true, 'Monthly fee is required'],
      min: [1, 'Monthly fee must be positive'],
      default: 4500,
    },
    status: {
      type: String,
      enum: ['Available', 'Occupied'],
      default: 'Available',
    },
  },
  { timestamps: true }
);

roomSchema.index({ status: 1, block: 1 });

const MongooseRoom = mongoose.model('Room', roomSchema);
module.exports = createModelProxy('Room', MongooseRoom);
