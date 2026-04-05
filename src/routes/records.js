const express = require("express");
const router = express.Router();
const {
  createRecord, getRecords, getRecordById,
  updateRecord, deleteRecord, restoreRecord,
} = require("../controllers/recordController");
const { authenticate } = require("../middleware/auth");
const { authorize } = require("../middleware/roles");
const { recordValidator } = require("../validators");

router.use(authenticate);

// Read — analyst and admin
router.get("/",     authorize("analyst", "admin"), getRecords);
router.get("/:id",  authorize("analyst", "admin"), getRecordById);

// Write — admin only
router.post("/",              authorize("admin"), recordValidator, createRecord);
router.put("/:id",            authorize("admin"), recordValidator, updateRecord);
router.delete("/:id",         authorize("admin"), deleteRecord);
router.patch("/:id/restore",  authorize("admin"), restoreRecord);

module.exports = router;
