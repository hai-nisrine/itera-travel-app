// Runs the SQL files in /database, in name order, on the database in DATABASE_URL (or the DB_* variables).
// Each file runs only once: finished files are recorded in the schema_migrations table.
//
//   npm run migrate              run every file that hasn't run yet
//   npm run migrate -- --baseline  mark every file as done WITHOUT running it
//                                (for a database Docker already filled, so seeds don't run twice)

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, '../../database');
const baseline = process.argv.includes('--baseline');

// same order as Docker and CI (`ls *.sql | sort`): plain character order
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

async function main() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            filename   TEXT PRIMARY KEY,
            applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort(byName);
    const { rows } = await pool.query('SELECT filename FROM schema_migrations');
    const done = new Set(rows.map((r) => r.filename));
    const todo = files.filter((f) => !done.has(f));

    if (todo.length === 0) {
        console.log('Database is up to date.');
        return;
    }

    for (const file of todo) {
        if (baseline) {
            await pool.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
            console.log(`marked as done  ${file}`);
            continue;
        }

        // some files start with an invisible byte-order mark, which Postgres doesn't accept
        const sql = (await readFile(path.join(dir, file), 'utf8')).replace(/^\uFEFF/, '');
        const ownTransaction = /^\s*BEGIN\s*;/im.test(sql);
        const client = await pool.connect();

        try {
            if (ownTransaction) {
                // the file has its own BEGIN/COMMIT, so run it as it is
                await client.query(sql);
                await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
            } else {
                // otherwise the file and its record succeed or fail together
                await client.query('BEGIN');
                await client.query(sql);
                await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
                await client.query('COMMIT');
            }
            console.log(`ran  ${file}`);
        } catch (err) {
            await client.query('ROLLBACK').catch(() => {});
            console.error(`\nFAILED  ${file}\n${err.message}`);
            process.exitCode = 1;
            return;
        } finally {
            client.release();
        }
    }

    console.log(`\nDone: ${todo.length} file(s) ${baseline ? 'marked' : 'applied'}.`);
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => pool.end());