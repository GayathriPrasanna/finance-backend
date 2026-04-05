const { body } = require("express-validator");

const registerValidator = [
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ min: 2, max: 50 }),
  body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
];

const loginValidator = [
  body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
];

const recordValidator = [
  body("amount")
    .isFloat({ gt: 0 })
    .withMessage("Amount must be a positive number"),
  body("type")
    .isIn(["income", "expense"])
    .withMessage("Type must be income or expense"),
  body("category")
    .isIn(["salary","freelance","investment","rent","food","transport","utilities","entertainment","healthcare","education","other"])
    .withMessage("Invalid category"),
  body("date").optional().isISO8601().withMessage("Date must be a valid ISO date"),
  body("description").optional().isLength({ max: 500 }).withMessage("Description max 500 chars"),
];

const roleValidator = [
  body("role")
    .isIn(["viewer", "analyst", "admin"])
    .withMessage("Role must be viewer, analyst, or admin"),
];

module.exports = { registerValidator, loginValidator, recordValidator, roleValidator };
