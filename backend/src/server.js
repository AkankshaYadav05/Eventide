import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import User from './models/User.js';
const port = Number(process.env.PORT || 5000);
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
await connectDatabase();
const migratedAccounts = await User.updateMany({ role: 'admin' }, { $set: { role: 'organizer' } });
if (migratedAccounts.modifiedCount > 0) {
  console.info(`Migrated ${migratedAccounts.modifiedCount} legacy account(s) to organizer access`);
}
app.listen(port, () => console.log(`Eventide API listening on ${port}`));
