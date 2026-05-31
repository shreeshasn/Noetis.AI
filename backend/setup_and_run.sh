#!/bin/bash
# Noetis.AI — Backend Setup & Launch Script
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║         NOETIS.AI — Setup Script         ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Check Python
if ! command -v python3 &>/dev/null; then
    echo "❌ Python 3.10+ required"
    exit 1
fi

PY_VERSION=$(python3 -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
echo "✓ Python $PY_VERSION detected"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
pip install -r requirements.txt -q

echo ""
echo "🧠 Training models (this takes ~2-5 minutes)..."

# Use lite training by default for quick setup
if [ "$1" == "--full" ]; then
    python train.py
else
    python train_lite.py
fi

echo ""
echo "🚀 Starting API server..."
echo "   → http://localhost:8000"
echo "   → Docs: http://localhost:8000/docs"
echo ""
python serve.py
