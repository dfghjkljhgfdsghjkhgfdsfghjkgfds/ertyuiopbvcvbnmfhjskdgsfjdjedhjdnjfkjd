import { dbCreateUser } from './src/lib/db/repositories/users.repo';
import { hashPassword } from './src/lib/auth';

async function create() {
  const passwordHash = await hashPassword('password123');
  await dbCreateUser('Admin', 'admin@lightmart.com', passwordHash, 'super_admin');
  console.log('Admin user created successfully.');
}
create().catch(console.error);
