const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// 1. Students Master Model
const Student = sequelize.define('Student', {
    roll: { type: DataTypes.STRING(20), primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false }
}, {
    tableName: 'students',
    timestamps: false
});

// 2. Attendance Sessions Model (TQM Poka-Yoke: Unique composite key)
const AttendanceSession = sequelize.define('AttendanceSession', {
    subject: { type: DataTypes.STRING(100), allowNull: false },
    session_date: { type: DataTypes.DATEONLY, allowNull: false },
    saved_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
    tableName: 'attendance_sessions',
    timestamps: false,
    indexes: [
        { unique: true, fields: ['subject', 'session_date'] }
    ]
});

// 3. Individual Attendance Entries Model
const AttendanceEntry = sequelize.define('AttendanceEntry', {
    session_id: { type: DataTypes.INTEGER, allowNull: false },
    student_roll: { type: DataTypes.STRING(20), allowNull: false },
    status: { type: DataTypes.ENUM('Present', 'Absent'), allowNull: false }
}, {
    tableName: 'attendance_entries',
    timestamps: false,
    indexes: [
        { unique: true, fields: ['session_id', 'student_roll'] }
    ]
});

// 4. Immutable Audit Trail Model (TQM Traceability)
const AuditLog = sequelize.define('AuditLog', {
    entry_id: { type: DataTypes.INTEGER, allowNull: false },
    session_label: { type: DataTypes.STRING(150), allowNull: false },
    student_label: { type: DataTypes.STRING(150), allowNull: false },
    old_status: { type: DataTypes.ENUM('Present', 'Absent'), allowNull: false },
    new_status: { type: DataTypes.ENUM('Present', 'Absent'), allowNull: false },
    reason: { type: DataTypes.TEXT, allowNull: false },
    changed_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
    tableName: 'audit_logs',
    timestamps: false
});

// Model Associations
AttendanceSession.hasMany(AttendanceEntry, { foreignKey: 'session_id', as: 'entries', onDelete: 'CASCADE' });
AttendanceEntry.belongsTo(AttendanceSession, { foreignKey: 'session_id', as: 'session' });

Student.hasMany(AttendanceEntry, { foreignKey: 'student_roll', onDelete: 'CASCADE' });
AttendanceEntry.belongsTo(Student, { foreignKey: 'student_roll', as: 'student' });

AttendanceEntry.hasMany(AuditLog, { foreignKey: 'entry_id', onDelete: 'CASCADE' });
AuditLog.belongsTo(AttendanceEntry, { foreignKey: 'entry_id' });

module.exports = {
    sequelize,
    Student,
    AttendanceSession,
    AttendanceEntry,
    AuditLog
};