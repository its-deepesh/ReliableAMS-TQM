# ReliableAMS — TQM Attendance Management System

A full-stack **Attendance Management System** built for a **Total Quality Management (TQM)** assignment. It applies core quality engineering principles—**Poka-Yoke** (mistake-proofing), **immutable auditability**, **offline fault tolerance**, and **role-based access**—using a Vanilla HTML/CSS/JS frontend served directly by a Node.js, Express, Sequelize, and MySQL backend.

---

## Key Features & TQM Principles

- **Role-Based Access & Split-Screen Login:** Responsive, centered split-screen login separating **Faculty** (full management dashboard) and **Student** (read-only personal attendance summary and history).
- **Poka-Yoke (Duplicate Prevention):** Blocks duplicate attendance submissions for the same subject and date at the API level (`409 Conflict`) and tracks blocked attempts in the UI.
- **Double-Submit Lock:** Prevents accidental rapid double-clicks when submitting attendance sessions.
- **Immutable Audit Trail:** Every manual attendance edit (`PUT /api/attendance/:entryId`) requires a written reason and is permanently recorded in the `audit_logs` table.
- **Offline Fault Tolerance:** Includes an offline simulation mode and a `localStorage` queue so attendance can still be captured when the backend is unreachable and synced once back online.
- **Modern UI & Export:** Toggle-style Present/Absent buttons for quick marking, `< 75%` at-risk indicators, and one-click CSV export for records.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (`fetch` API, `localStorage`) |
| **Backend** | Node.js, Express.js, CORS (REST API + static frontend hosting) |
| **ORM & Database** | Sequelize ORM, MySQL (`mysql2`) |
| **API Testing** | Postman |

---

## Project Structure

```text
TQM Project/
├── Frontend/
│   ├── index.html              # Main UI (Split-screen login, Faculty & Student views)
│   ├── style.css               # Styling, responsive layout & split-auth design
│   └── script.js               # Auth, offline queue, dashboard & API integration
├── Backend/
│   ├── server.js               # Express server + static frontend host (port 3001)
│   ├── package.json            # Node.js dependencies
│   ├── config/
│   │   └── database.js         # Sequelize MySQL connection
│   ├── models/                 # Sequelize models (Student, AttendanceSession, AttendanceEntry, AuditLog, User)
│   ├── controllers/            # Business logic, auth & Poka-Yoke/audit handling
│   └── routes/
│       └── attendanceRoutes.js # REST API route definitions
├── .gitignore                  # Excludes node_modules, .env, logs
└── README.md                   # Project documentation
```

---

## Database Schema (`reliable_ams`)

The MySQL database consists of five tables:
- `users` — Faculty and Student login accounts (`username`, `password`, `role`, `roll`, `full_name`)
- `students` — Student roll numbers and names
- `attendance_sessions` — Unique subject and date sessions (`subject`, `session_date`)
- `attendance_entries` — Individual Present/Absent records per session (`student_roll`, `session_id`, `status`)
- `audit_logs` — Permanent log of manual status edits with timestamps and reasons

> **Note on Sequelize Associations:** `AttendanceEntry` references students via `student_roll` and joins `AttendanceSession` using the alias `as: 'session'` (with column `session_date`).

---

## API Endpoints

Base URL: `http://localhost:3001/api`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/login` | Authenticate Faculty or Student account |
| `GET` | `/students` | Fetch the student roster |
| `GET` | `/attendance` | Fetch all saved attendance sessions and entries |
| `POST` | `/attendance` | Submit a new session (`201 Created`, or `409 Conflict` if duplicate) |
| `PUT` | `/attendance/:entryId` | Edit an attendance entry with a required reason (logged to `audit_logs`) |
| `GET` | `/attendance/student/:roll` | Fetch attendance summary and session history for a student |
| `GET` | `/audit-logs` | View the immutable audit trail of manual edits |

---

## Demo Accounts

| Role | Username / Roll No. | Password |
| :--- | :--- | :--- |
| **Faculty** | `prof.sharma` | `faculty123` |
| **Student** | `2410307001` | `student123` |

---

## Getting Started (Local Setup)

### 1. Prerequisites
- **Node.js** (LTS version)
- **MySQL Server 8.x** & **MySQL Workbench**

### 2. Database Setup
1. Open **MySQL Workbench** and connect to your local instance.
2. Run your `schema.sql` script to create the `reliable_ams` database, tables, and sample data.

### 3. Backend & Server Setup
```bash
cd Backend
npm install
```
Update `Backend/config/database.js` with your local MySQL root password:
```js
const sequelize = new Sequelize('reliable_ams', 'root', 'YOUR_PASSWORD', {
  host: 'localhost',
  dialect: 'mysql',
  logging: false
});
```
Start the server:
```bash
node server.js
```
The server serves both the frontend and the API at **`http://localhost:3001`**.

### 4. Access the App
Open **`http://localhost:3001`** in your browser and sign in using either demo account above.

---

## Author

**Deepesh Singh**
- GitHub: [@its-deepesh](https://github.com/its-deepesh)