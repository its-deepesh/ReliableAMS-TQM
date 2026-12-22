const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  username: { type: DataTypes.STRING(50), unique: true, allowNull: false },
  password: { type: DataTypes.STRING(255), allowNull: false },
  role: { type: DataTypes.ENUM('faculty', 'student'), allowNull: false },
  roll: { type: DataTypes.STRING(20), allowNull: true },
  full_name: { type: DataTypes.STRING(100), allowNull: false }
}, {
  tableName: 'users',
  timestamps: false
});

module.exports = User;