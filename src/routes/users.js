const express = require("express");
const router = express.Router();
const { getAllUsers, getUserById, updateUserRole, updateUserStatus } = require("../controllers/userController");
const { authenticate } = require("../middleware/auth");
const { authorize } = require("../middleware/roles");
const { roleValidator } = require("../validators");

router.use(authenticate, authorize("admin"));

router.get("/",                    getAllUsers);
router.get("/:id",                 getUserById);
router.patch("/:id/role",          roleValidator, updateUserRole);
router.patch("/:id/status",        updateUserStatus);

module.exports = router;
