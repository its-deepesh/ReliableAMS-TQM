const express = require('express');
const cors = require('cors');
const path = require('path');
const { sequelize } = require('./models');
const attendanceRoutes = require('./routes/attendanceRoutes');

const app = express();
app.use(cors());
app.use(express.json());

// Mount all API routes under /api
app.use('/api', attendanceRoutes);

// Serve Frontend static files
const frontendPath = path.join(__dirname, '../Frontend');
console.log('Serving Frontend from:', frontendPath);
app.use(express.static(frontendPath));

app.get('/', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
});

// Sync models & start server
const PORT = 3001;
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