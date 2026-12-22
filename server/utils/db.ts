// The in-memory "database": the generated dataset, decoded ONCE at module scope (Worker startup,
// forced by server/plugins/db.ts), so request handlers only scan typed arrays.
import dataset from '../data/dataset.js'
import { type Db, hydrate } from './hydrate'

export const db: Db = hydrate(dataset)
