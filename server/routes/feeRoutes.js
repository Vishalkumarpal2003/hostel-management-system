const express = require('express');
const { getFees, createFee, updateFee, deleteFee } = require('../controllers/feeController');
const { protect } = require('../middleware/authMiddleware');
const { requireFields, validateFeePayload } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getFees)
  .post(requireFields(['student', 'amount', 'month']), validateFeePayload, createFee);

router.route('/:id').put(validateFeePayload, updateFee).delete(deleteFee);

module.exports = router;
