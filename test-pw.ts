import bcrypt from 'bcryptjs';

async function test() {
  const hash = '$2b$12$DVM7Y.cMv3axzSbBYNDxreDjaps.X.x5duFZ0vgf7rbyH2nVFpKry';
  console.log('compare:', await bcrypt.compare('admin123', hash));
}
test();
