const express = require("express");
const {
  getTransactions,
  exportTransactionsCsv,
} = require("../controllers/transactionController");
const { protect, requireVerified } = require("../middleware/auth");

const router = express.Router();

router.use(protect, requireVerified);

router.get("/", getTransactions);
router.get("/export", exportTransactionsCsv);

module.exports = router;
