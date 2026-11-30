const bcrypt = require("bcrypt");
const inventory = {
  Cameras: [
    ["CAM-001", "Canon EOS R50", "READY"],
    ["CAM-002", "Sony Alpha a6400", "READY"],
    ["CAM-003", "Fujifilm X-T30", "MAINTENANCE"],
  ],
  Audio: [
    ["AUD-001", "RØDE Wireless GO II", "READY"],
    ["AUD-002", "Shure SM58", "READY"],
    ["AUD-003", "Zoom H5 Recorder", "READY"],
    ["AUD-004", "Blue Yeti Microphone", "RETIRED"],
  ],
  Lighting: [
    ["LGT-001", "Aputure Amaran 60d", "READY"],
    ["LGT-002", "Godox LED Panel", "READY"],
    ["LGT-003", "Neewer Ring Light", "READY"],
  ],
  "Computing & AV": [
    ["AV-001", "Epson EB-FH06 Projector", "READY"],
    ["AV-002", "Dell Latitude 5440", "READY"],
    ["AV-003", "Samsung Portable SSD", "READY"],
  ],
  Accessories: [
    ["ACC-001", "Manfrotto Compact Tripod", "READY"],
    ["ACC-002", "DJI RS 3 Mini Gimbal", "READY"],
  ],
};
const hour = 3_600_000;
module.exports = {
  async up(q) {
    const password = process.env.DEMO_PASSWORD;
    if (
      process.env.NODE_ENV === "production" ||
      !password ||
      password.length < 10 ||
      Buffer.byteLength(password) > 72
    ) {
      throw new Error(
        "Set a valid DEMO_PASSWORD and run the demo seed outside production.",
      );
    }
    const password_hash = await bcrypt.hash(password, 12);
    await q.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      const users = {};
      for (const [key, name, role] of [
        ["admin", "Alex Morgan", "ADMIN"],
        ["member", "Jamie Nguyen", "MEMBER"],
        ["member2", "Sam Tran", "MEMBER"],
      ]) {
        users[key] = await q.bulkInsert(
          "users",
          [
            {
              full_name: name,
              email: key + "@gearloan.test",
              role,
              password_hash,
            },
          ],
          options,
        );
      }
      const gear = {};
      for (const [name, items] of Object.entries(inventory)) {
        const category_id = await q.bulkInsert(
          "categories",
          [{ name }],
          options,
        );
        for (const [asset_code, name, operational_status] of items) {
          gear[asset_code] = await q.bulkInsert(
            "equipment",
            [{ category_id, asset_code, name, operational_status }],
            options,
          );
        }
      }
      const now = Date.now();
      for (const [code, person, status, purpose, age, due, actions] of [
        [
          "CAM-001",
          "member",
          "BORROWED",
          "Film the club workshop",
          7,
          26,
          ["APPROVE", "CHECK_OUT"],
        ],
        [
          "AUD-001",
          "member2",
          "BORROWED",
          "Record the weekly podcast",
          54,
          -5,
          ["APPROVE", "CHECK_OUT"],
        ],
        [
          "LGT-002",
          "member",
          "APPROVED",
          "Light the club photo session",
          4,
          40,
          ["APPROVE"],
        ],
        ["AV-001", "member", "PENDING", "Present the robotics demo", 2, 36, []],
        [
          "AUD-002",
          "member2",
          "PENDING",
          "Microphone for the welcome talk",
          1,
          45,
          [],
        ],
        [
          "CAM-002",
          "member",
          "RETURNED",
          "Photograph the open day",
          126,
          -72,
          ["APPROVE", "CHECK_OUT", "RETURN_GOOD"],
        ],
        [
          "CAM-003",
          "member2",
          "RETURNED",
          "Capture event highlights",
          100,
          -56,
          ["APPROVE", "CHECK_OUT", "RETURN_DAMAGED"],
        ],
        [
          "LGT-003",
          "member",
          "REJECTED",
          "Record a rehearsal",
          98,
          -70,
          ["REJECT"],
        ],
        [
          "ACC-002",
          "member2",
          "CANCELLED",
          "Stabilize a short film",
          87,
          -60,
          ["CANCEL"],
        ],
      ]) {
        const started = now - age * hour;
        const loan_id = await q.bulkInsert(
          "loans",
          [
            {
              equipment_id: gear[code],
              borrower_id: users[person],
              status,
              purpose,
              created_at: new Date(started),
              due_at: new Date(now + due * hour),
            },
          ],
          options,
        );
        for (const [index, action] of actions.entries()) {
          const notes = {
            REJECT: "The event was cancelled by the club.",
            RETURN_DAMAGED: "Autofocus needs inspection.",
          };
          await q.bulkInsert(
            "loan_events",
            [
              {
                loan_id,
                actor_id: action === "CANCEL" ? users[person] : users.admin,
                action,
                note: notes[action] ?? null,
                created_at: new Date(started + (index + 1) * 30 * 60_000),
              },
            ],
            options,
          );
        }
      }
    });
  },
};
