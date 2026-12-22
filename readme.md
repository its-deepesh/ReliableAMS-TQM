# ReliableAMS — TQM Attendance Management System

A full-stack **Attendance Management System** built for a **Total Quality Management (TQM)** assignment. It applies core quality engineering principles—**Poka-Yoke** (mistake-proofing), **immutable auditability**, and **offline fault tolerance**—using a Vanilla HTML/CSS/JS frontend and a Node.js, Express, Sequelize, and MySQL backend.

---

## Key Features & TQM Principles

- **Poka-Yoke (Duplicate Prevention):** Blocks duplicate attendance submissions for the same subject and date at the API level (`409 Conflict`) and tracks blocked attempts in the UI.
- **Double-Submit Lock:** Prevents accidental rapid double-clicks when submitting attendance sessions.
- **Immutable Audit Trail:** Every manual attendance edit (`PUT /api/attendance/:entryId`) requires a written reason and is permanently recorded in the `audit_logs` table.
- **Offline Fault Tolerance:** Includes an offline simulation mode and a `localStorage` queue so attendance can still be captured when the backend is unreachable and synced once back online.
- **Modern UI & Export:** Toggle-style Present/Absent buttons for quick marking and one-click CSV export for records.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (`fetch` API, `localStorage`) |
| **Backend** | Node.js, Express.js, CORS |
| **ORM & Database** | Sequelize ORM, MySQL (`mysql2`) |
| **API Testing** | Postman |

---

## Project Structure

```text
TQM Project/
├── index.html                  # Main frontend UI
├── style.css                   # Styling and layout
├── script.js                   # Frontend logic, offline queue & API integration
├── .gitignore                  # Excludes node_modules, .env, logs
├── README.md                   # Project documentation
└── Backend/
    ├── server.js               # Express server entry point (port 3000)
    ├── package.json            # Node.js dependencies
    ├── config/
    │   └── database.js         # Sequelize MySQL connection
    ├── models/                 # Database models (students, sessions, entries, audit_logs)
    ├── controllers/            # Business logic & Poka-Yoke/audit handling
    └── routes/
        └── attendanceRoutes.js # REST API route definitions