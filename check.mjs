import { execSync } from 'child_process';

try {
  console.log('=== Running TypeScript check ===');
  execSync('npx tsc --noEmit', { cwd: '/Users/enw/Projects/e10d-automodeler', stdio: 'inherit' });
  console.log('=== Running build ===');
  execSync('npm run build', { cwd: '/Users/enw/Projects/e10d-automodeler', stdio: 'inherit' });
  console.log('=== All checks passed ===');
} catch (e) {
  console.error('=== Checks failed ===');
  process.exit(1);
}
