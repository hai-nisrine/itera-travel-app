import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// Hosted (Neon): one DATABASE_URL, e.g. postgresql://user:pass@ep-xxx.neon.tech/itera?sslmode=require
// Local (Docker / CI): the separate DB_* variables, same as before.
const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : new Pool({
          host: process.env.DB_HOST,
          port: process.env.DB_PORT,
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_NAME
      });

export default pool;