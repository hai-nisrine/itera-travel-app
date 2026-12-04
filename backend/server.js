import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import pool from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import accessibilityRoutes from './routes/accessibilityRoutes.js';
import organizerRoutes from './routes/organizerRoutes.js';
import activitiesRoutes from './routes/activitiesRoutes.js';
import preferencesRoutes from './routes/preferencesRoutes.js';
import matchesRoutes from './routes/matchesRoutes.js';
import tripsRoutes from './routes/tripsRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';
import userRoutes from './routes/userRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;

// Locally any origin is fine. On the host, set CORS_ORIGIN to the frontend's address
// (comma-separate several), e.g. https://itera.vercel.app
const allowed = process.env.CORS_ORIGIN?.split(',').map((o) => o.trim()).filter(Boolean);
app.use(cors(allowed?.length ? { origin: allowed } : undefined));
app.use(express.json());

// the host pings this to check the server is up (no database needed)
app.get('/health', (req, res) => res.json({ ok: true }));

//api prefix marks these as backend endpoints, not frontend pages
app.use('/api/accessibility', accessibilityRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/organizer', organizerRoutes);
app.use('/api/activities', activitiesRoutes);
app.use('/api/users/me/preferences', preferencesRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/trips', tripsRoutes);
app.use('/api/trips', reservationRoutes);
app.use('/api/users', userRoutes);

try {
    const result = await pool.query('SELECT NOW()');
    console.log('PostgreSQL connected:', result.rows[0]);

    app.listen(PORT, () => {
        console.log(`Server is running on port: ${PORT}`);
    });
} catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
}