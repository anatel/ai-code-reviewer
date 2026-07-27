import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from './config.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const schemaPath = resolve(__dirname, '../schema.sql')

mkdirSync(dirname(config.databasePath), { recursive: true })

export const db = new DatabaseSync(config.databasePath)

db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA foreign_keys = ON')

const schema = readFileSync(schemaPath, 'utf-8')
db.exec(schema)

function columnExists(table: string, column: string): boolean {
  const rows = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as { name: string }[]
  return rows.some((row) => row.name === column)
}

if (!columnExists('review_submission', 'github_repo_full_name')) {
  db.exec(`ALTER TABLE review_submission ADD COLUMN github_repo_full_name TEXT`)
}

if (!columnExists('review_submission', 'github_pr_number')) {
  db.exec(`ALTER TABLE review_submission ADD COLUMN github_pr_number INTEGER`)
}

export type Db = DatabaseSync
