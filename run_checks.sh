#!/bin/bash
cd /Users/enw/Projects/e10d-automodeler
echo "=== Running TypeScript check ==="
npx tsc --noEmit
echo "=== Running build ==="
npm run build