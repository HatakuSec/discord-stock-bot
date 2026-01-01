#!/bin/bash
# This script squashes all git history into a single initial commit
# USE WITH CAUTION - this rewrites history and cannot be undone

set -e

echo "⚠️  WARNING: This will completely rewrite git history!"
echo "Current branch: $(git branch --show-current)"
echo ""
read -p "Are you sure you want to continue? (type 'yes' to confirm): " confirm

if [ "$confirm" != "yes" ]; then
    echo "Aborted."
    exit 1
fi

echo ""
echo "Step 1: Creating orphan branch..."
git checkout --orphan temp-squash

echo "Step 2: Adding all files..."
git add -A

echo "Step 3: Creating initial commit..."
git commit -m "Initial commit

Discord bot for generating fundamentals-based stock quality reports.
Includes Finnhub and SEC EDGAR adapters, Discord slash commands,
Kubernetes deployment via Helm, and GitHub Actions CI/CD.
"

echo "Step 4: Deleting old branch..."
git branch -D CI 2>/dev/null || git branch -D main 2>/dev/null || echo "No old branch to delete"

echo "Step 5: Renaming temp branch to main..."
git branch -m main

echo ""
echo "✅ Done! Your history has been squashed to a single commit."
echo ""
echo "To push this to GitHub (FORCE PUSH REQUIRED):"
echo "  git push -f origin main"
echo ""
echo "⚠️  This will permanently delete all history on the remote!"
