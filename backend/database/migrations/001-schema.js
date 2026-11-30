const { DataTypes: T } = require("sequelize");
const id = () => ({
  type: T.INTEGER.UNSIGNED,
  primaryKey: true,
  autoIncrement: true,
});
const required = (type) => ({ type, allowNull: false });
const str = (n) => required(T.STRING(n));
const type = (values, defaultValue) => ({
  ...required(T.ENUM(...values)),
  defaultValue,
});
const fk = (table) => ({
  ...required(T.INTEGER.UNSIGNED),
  references: { model: table, key: "id" },
  onDelete: "RESTRICT",
  onUpdate: "RESTRICT",
});
const date = () => required(T.DATE(3));
const config = {
  engine: "InnoDB",
  charset: "utf8mb4",
  collate: "utf8mb4_0900_ai_ci",
};
module.exports = {
  async up(q) {
    await q.createTable(
      "users",
      {
        id: id(),
        full_name: str(100),
        email: { ...str(254), unique: true },
        password_hash: str(255),
        role: type(["ADMIN", "MEMBER"], "MEMBER"),
        is_active: { ...required(T.BOOLEAN), defaultValue: true },
      },
      config,
    );
    await q.createTable(
      "categories",
      { id: id(), name: { ...str(80), unique: true } },
      config,
    );
    await q.createTable(
      "equipment",
      {
        id: id(),
        category_id: fk("categories"),
        asset_code: { ...str(40), unique: true },
        name: str(120),
        operational_status: type(["READY", "MAINTENANCE", "RETIRED"], "READY"),
      },
      config,
    );
    await q.addIndex("equipment", ["category_id", "operational_status"], {
      name: "ix_equipment_category_status",
    });
    await q.createTable(
      "loans",
      {
        id: id(),
        equipment_id: fk("equipment"),
        borrower_id: fk("users"),
        purpose: str(300),
        due_at: date(),
        status: type(
          [
            "PENDING",
            "APPROVED",
            "BORROWED",
            "RETURNED",
            "REJECTED",
            "CANCELLED",
          ],
          "PENDING",
        ),
        created_at: date(),
      },
      config,
    );
    await q.sequelize.query(`ALTER TABLE loans
      ADD CONSTRAINT ck_loans_due_after_creation CHECK (due_at > created_at),
      ADD COLUMN active_equipment_id INT UNSIGNED GENERATED ALWAYS AS
        (CASE WHEN status IN ('APPROVED','BORROWED') THEN equipment_id ELSE NULL END) STORED,
      ADD UNIQUE INDEX uq_loans_active_equipment (active_equipment_id),
      ADD INDEX ix_loans_borrower_status_created (borrower_id,status,created_at),
      ADD INDEX ix_loans_equipment_status (equipment_id,status),
      ADD INDEX ix_loans_status_due (status,due_at),
      ADD INDEX ix_loans_created_id (created_at,id)`);
    await q.createTable(
      "loan_events",
      {
        id: id(),
        loan_id: fk("loans"),
        actor_id: fk("users"),
        action: type([
          "APPROVE",
          "REJECT",
          "CANCEL",
          "CHECK_OUT",
          "RETURN_GOOD",
          "RETURN_DAMAGED",
        ]),
        note: { type: T.STRING(500), allowNull: true },
        created_at: date(),
      },
      config,
    );
    await q.addIndex("loan_events", ["loan_id", "created_at", "id"], {
      name: "ix_loan_events_history",
    });
    await q.sequelize.query(`CREATE TABLE sessions (
      session_id VARCHAR(128) COLLATE utf8mb4_bin PRIMARY KEY, expires INT UNSIGNED NOT NULL,
      data MEDIUMTEXT NOT NULL, INDEX ix_sessions_expires (expires)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  },
  async down(q) {
    for (const table of [
      "sessions",
      "loan_events",
      "loans",
      "equipment",
      "categories",
      "users",
    ])
      await q.dropTable(table);
  },
};
