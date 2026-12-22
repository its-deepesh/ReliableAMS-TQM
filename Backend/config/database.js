const { Sequelize } = require('sequelize');

// Update the password to match your local MySQL setup
const sequelize = new Sequelize('reliable_ams', 'root', 'SQL_2206', {
  host: 'localhost',
  dialect: 'mysql',
  logging: false
});

module.exports = sequelize;