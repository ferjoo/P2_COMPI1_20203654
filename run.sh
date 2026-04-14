#!/usr/bin/env bash
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

# ── Colors ──────────────────────────────────────────────
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'

cleanup() {
  echo -e "\n${YELLOW}Stopping servers...${NC}"
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  echo -e "${GREEN}Done.${NC}"
}
trap cleanup EXIT INT TERM

# ── Backend (Node 20 via nvm) ────────────────────────────
echo -e "${CYAN}[Backend] Building grammar and starting server...${NC}"
export NVM_DIR="$HOME/.nvm"
# shellcheck disable=SC1091
[ -s "$NVM_DIR/nvm.sh" ] && source "$NVM_DIR/nvm.sh"
(
  cd "$BACKEND_DIR"
  nvm use 20 --silent
  npm run build:grammar
  npx ts-node src/index.ts
) &
BACKEND_PID=$!

# Wait for backend to be ready
echo -e "${CYAN}[Backend] Waiting for http://localhost:3001 ...${NC}"
for i in $(seq 1 20); do
  if curl -s http://localhost:3001/health > /dev/null 2>&1 || \
     curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/execute \
       -X POST -H "Content-Type: application/json" -d '{"code":""}' 2>/dev/null | grep -qE "^[245]"; then
    break
  fi
  sleep 1
done
echo -e "${GREEN}[Backend] Ready on http://localhost:3001${NC}"

# ── Frontend (Node 22 via nvm) ───────────────────────────
echo -e "${CYAN}[Frontend] Starting Vite dev server...${NC}"
(
  cd "$FRONTEND_DIR"
  nvm use 22 --silent
  npm run dev
) &
FRONTEND_PID=$!

echo -e "${GREEN}"
echo "  Backend  →  http://localhost:3001"
echo "  Frontend →  http://localhost:5173"
echo -e "${NC}Press Ctrl+C to stop both servers.\n"

wait
