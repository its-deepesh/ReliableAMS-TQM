const { sequelize, Student, AttendanceSession, AttendanceEntry, AuditLog } = require('../models');
const User = require('../models/User');

// GET /api/students - Fetch student roster
exports.getStudents = async (req, res) => {
    try {
        const rows = await Student.findAll({ order: [['roll', 'ASC']] });
        res.json(rows);
    } catch (err) {
        console.error('Error fetching students:', err);
        res.status(500).json({ error: 'Database error while fetching students.' });
    }
};

// GET /api/attendance - Fetch all saved sessions with nested student entries
exports.getAttendance = async (req, res) => {
    try {
        const sessions = await AttendanceSession.findAll({
            order: [['id', 'DESC']],
            include: [{
                model: AttendanceEntry,
                as: 'entries',
                include: [{ model: Student, as: 'student', attributes: ['name'] }]
            }]
        });

        const formatted = sessions.map(s => ({
            id: s.id,
            subject: s.subject,
            date: s.session_date,
            savedAt: new Date(s.saved_at).toLocaleTimeString(),
            entries: s.entries
                .sort((a, b) => a.student_roll.localeCompare(b.student_roll))
                .map(e => ({
                    entryId: e.id,
                    roll: e.student_roll,
                    name: e.student ? e.student.name : '',
                    status: e.status
                }))
        }));

        res.json(formatted);
    } catch (err) {
        console.error('Error fetching attendance:', err);
        res.status(500).json({ error: 'Database error while fetching attendance records.' });
    }
};

// POST /api/attendance - Save a new session (ACID Transaction + Poka-Yoke)
exports.createAttendance = async (req, res) => {
    const { subject, date, entries } = req.body;

    if (!subject || !date || !Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: 'Subject, date, and student entries are required.' });
    }

    const t = await sequelize.transaction();
    try {
        const session = await AttendanceSession.create(
            { subject, session_date: date },
            { transaction: t }
        );

        const entryRows = entries.map(e => ({
            session_id: session.id,
            student_roll: e.roll,
            status: e.status
        }));

        await AttendanceEntry.bulkCreate(entryRows, { transaction: t });

        await t.commit();
        res.status(201).json({
            message: 'Attendance saved successfully.',
            sessionId: session.id
        });
    } catch (err) {
        await t.rollback();

        if (err.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                error: `Duplicate Blocked (Poka-Yoke): Attendance for "${subject}" on ${date} already exists.`
            });
        }

        console.error('Transaction failed:', err);
        res.status(500).json({ error: 'Failed to save attendance. Transaction rolled back safely.' });
    }
};

// PUT /api/attendance/:entryId - Audited manual edit (Requires reason)
exports.updateAttendanceEntry = async (req, res) => {
    const { entryId } = req.params;
    const { newStatus, reason } = req.body;

    if (!newStatus || !reason || !reason.trim()) {
        return res.status(400).json({ error: 'New status and a valid reason are required for TQM traceability.' });
    }

    const t = await sequelize.transaction();
    try {
        const entry = await AttendanceEntry.findByPk(entryId, {
            include: [
                { model: Student, as: 'student', attributes: ['roll', 'name'] },
                { model: AttendanceSession, as: 'session', attributes: ['subject', 'session_date'] }
            ],
            transaction: t
        });

        if (!entry) {
            await t.rollback();
            return res.status(404).json({ error: 'Attendance entry not found.' });
        }

        if (entry.status === newStatus) {
            await t.rollback();
            return res.status(200).json({ message: 'No change needed.' });
        }

        const oldStatus = entry.status;
        entry.status = newStatus;
        await entry.save({ transaction: t });

        await AuditLog.create({
            entry_id: entry.id,
            session_label: `${entry.session.subject} (${entry.session.session_date})`,
            student_label: `${entry.student.name} (${entry.student.roll})`,
            old_status: oldStatus,
            new_status: newStatus,
            reason: reason.trim()
        }, { transaction: t });

        await t.commit();
        res.json({ message: 'Record updated and logged in Audit Trail.' });
    } catch (err) {
        await t.rollback();
        console.error('Audit edit failed:', err);
        res.status(500).json({ error: 'Failed to update record. Transaction rolled back.' });
    }
};

// GET /api/audit-logs - Fetch immutable audit trail
exports.getAuditLogs = async (req, res) => {
    try {
        const rows = await AuditLog.findAll({ order: [['id', 'DESC']] });
        const formatted = rows.map(log => ({
            timestamp: new Date(log.changed_at).toLocaleString(),
            session: log.session_label,
            student: log.student_label,
            oldStatus: log.old_status,
            newStatus: log.new_status,
            reason: log.reason
        }));
        res.json(formatted);
    } catch (err) {
        console.error('Error fetching audit logs:', err);
        res.status(500).json({ error: 'Database error while fetching audit logs.' });
    }
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }

    const user = await User.findOne({ where: { username } });
    if (!user || user.password !== password) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    return res.json({
      id: user.id,
      username: user.username,
      role: user.role,
      roll: user.roll,
      fullName: user.full_name
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error during login.' });
  }
};

exports.getStudentAttendance = async (req, res) => {
    try {
        const { roll } = req.params;
        const records = await AttendanceEntry.findAll({
            where: { student_roll: roll },
            include: [{ model: AttendanceSession, as: 'session', attributes: ['subject', 'session_date'] }]
        });

        const total = records.length;
        const present = records.filter(r => r.status === 'Present').length;
        const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

        return res.json({ roll, total, present, absent: total - present, percentage, records });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: 'Could not load student attendance.' });
    }
};