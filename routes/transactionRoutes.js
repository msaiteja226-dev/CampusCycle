const express = require("express");
const {
  getTransactions,
  exportTransactionsCsv,
} = require("../controllers/transactionController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/", getTransactions);
router.get("/export", exportTransactionsCsv);

module.exports = router;
