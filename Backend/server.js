const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');
const attendanceRoutes = require('./routes/attendanceRoutes');

const app = express();
app.use(cors());
app.use(express.json());

// Mount all API routes under /api
app.use('/api', attendanceRoutes);

// Sync models & start server
const PORT = 3000;
sequelize.authenticate()
    .then(() => sequelize.sync())
    .then(() => {
        app.listen(PORT, () => {
            console.log(`ReliableAMS Sequelize API running on http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('Unable to connect to MySQL via Sequelize:', err);
    });