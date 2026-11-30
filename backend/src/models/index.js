import { Sequelize, DataTypes as T, Transaction } from "sequelize";
import { database } from "../config/env.js";
import { ACTIONS, OPERATIONAL, STATUSES } from "../modules/loans/rules.js";

export const db = new Sequelize(
  database.database,
  database.user,
  database.password,
  {
    host: database.host,
    port: database.port,
    dialect: "mysql",
    timezone: "+00:00",
    logging: false,
    define: { underscored: true, freezeTableName: true, timestamps: false },
  },
);
const fk = T.INTEGER.UNSIGNED;
export const User = db.define("users", {
  fullName: T.STRING(100),
  email: T.STRING(254),
  passwordHash: T.STRING(255),
  role: T.ENUM("ADMIN", "MEMBER"),
  isActive: T.BOOLEAN,
});
export const Category = db.define("categories", { name: T.STRING(80) });
export const Equipment = db.define("equipment", {
  categoryId: fk,
  assetCode: T.STRING(40),
  name: T.STRING(120),
  operationalStatus: T.ENUM(...OPERATIONAL),
});
export const Loan = db.define("loans", {
  equipmentId: fk,
  borrowerId: fk,
  purpose: T.STRING(300),
  dueAt: T.DATE(3),
  status: T.ENUM(...STATUSES),
  createdAt: T.DATE(3),
});
export const LoanEvent = db.define("loan_events", {
  loanId: fk,
  actorId: fk,
  action: T.ENUM(...Object.keys(ACTIONS)),
  note: T.STRING(500),
  createdAt: T.DATE(3),
});
LoanEvent.belongsTo(User, { as: "actor", foreignKey: "actorId" });
export const transact = (operation) =>
  db.transaction(
    { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
    operation,
  );
export const lock = (transaction) => ({
  transaction,
  lock: transaction.LOCK.UPDATE,
});
