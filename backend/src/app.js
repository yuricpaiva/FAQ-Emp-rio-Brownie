const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const path = require('path');
const authRoutes = require('./routes/authRoutes');
const knowledgeRoutes = require('./routes/knowledgeRoutes');
const adminRoutes = require('./routes/adminRoutes');
const stockCountRoutes = require('./routes/stockCountRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const reservationAdminRoutes = require('./routes/reservationAdminRoutes');
const formRoutes = require('./routes/formRoutes');
const aiRoutes = require('./routes/aiRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const calendarEventRoutes = require('./routes/calendarEventRoutes');
const purchaseOrderRoutes = require('./routes/purchaseOrderRoutes');
const sacRoutes = require('./routes/sacRoutes');
const tableReservationRoutes = require('./routes/tableReservationRoutes');
const workshopRoutes = require('./routes/workshopRoutes');

dotenv.config();

const app = express();
const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const allowedOrigins = rawOrigins
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!allowedOrigins.includes('http://localhost:5173')) {
  allowedOrigins.push('http://localhost:5173');
}

if (!allowedOrigins.includes('http://127.0.0.1:5173')) {
  allowedOrigins.push('http://127.0.0.1:5173');
}

app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : 0);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stock-counts', stockCountRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/admin/reservations', reservationAdminRoutes);
app.use('/api/forms', formRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/events', calendarEventRoutes);
app.use('/api/purchases', purchaseOrderRoutes);
app.use('/api/sac', sacRoutes);
app.use('/api/table-reservations', tableReservationRoutes);
app.use('/api/workshop', workshopRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

module.exports = app;
