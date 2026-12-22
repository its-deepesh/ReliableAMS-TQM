const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');

// Student routes
router.get('/students', attendanceController.getStudents);

// Attendance routes
router.get('/attendance', attendanceController.getAttendance);
router.post('/attendance', attendanceController.createAttendance);
router.put('/attendance/:entryId', attendanceController.updateAttendanceEntry);

// Audit Trail route
router.get('/audit-logs', attendanceController.getAuditLogs);

module.exports = router;