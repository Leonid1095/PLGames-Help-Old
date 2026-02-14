#!/bin/bash

###############################################
# PLGames Help Old - Release Builder
# Creates release package for GitHub
###############################################

set -e

VERSION="1.0.0"
RELEASE_DIR="release"
PACKAGE_NAME="plgames-help-old-v${VERSION}"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}"
echo "╔═══════════════════════════════════════════╗"
echo "║   PLGames Help Old - Release Builder     ║"
echo "║            Version: $VERSION                ║"
echo "╚═══════════════════════════════════════════╝"
echo -e "${NC}\n"

# Clean previous builds
echo -e "${GREEN}[1/6]${NC} Cleaning previous builds..."
rm -rf "$RELEASE_DIR"
mkdir -p "$RELEASE_DIR/$PACKAGE_NAME"

# Build extension
echo -e "${GREEN}[2/6]${NC} Building extension..."
npm install
npm run build

# Copy extension files
echo -e "${GREEN}[3/6]${NC} Copying extension files..."
mkdir -p "$RELEASE_DIR/$PACKAGE_NAME/extension"
cp -r dist/* "$RELEASE_DIR/$PACKAGE_NAME/extension/"

# Copy backend files (without node_modules)
echo -e "${GREEN}[4/6]${NC} Copying backend files..."
mkdir -p "$RELEASE_DIR/$PACKAGE_NAME/backend"
cp -r backend/* "$RELEASE_DIR/$PACKAGE_NAME/backend/"
rm -rf "$RELEASE_DIR/$PACKAGE_NAME/backend/node_modules"
rm -f "$RELEASE_DIR/$PACKAGE_NAME/backend/.env"
rm -f "$RELEASE_DIR/$PACKAGE_NAME/backend/database.sqlite"

# Copy documentation
echo -e "${GREEN}[5/6]${NC} Copying documentation..."
cp README.md "$RELEASE_DIR/$PACKAGE_NAME/"
cp LICENSE "$RELEASE_DIR/$PACKAGE_NAME/" 2>/dev/null || echo "MIT License" > "$RELEASE_DIR/$PACKAGE_NAME/LICENSE"
cp install.sh "$RELEASE_DIR/$PACKAGE_NAME/"
chmod +x "$RELEASE_DIR/$PACKAGE_NAME/install.sh"

# Create installation guide
cat > "$RELEASE_DIR/$PACKAGE_NAME/INSTALL.txt" <<'EOF'
╔══════════════════════════════════════════════════════════════╗
║          PLGames Help Old - Installation Guide               ║
╚══════════════════════════════════════════════════════════════╝

📦 Содержимое пакета:

  extension/        - Готовое расширение для браузера
  backend/          - Backend сервер (Node.js)
  install.sh        - Автоматический установщик (Ubuntu 24)
  README.md         - Документация
  LICENSE           - Лицензия MIT

═══════════════════════════════════════════════════════════════

🚀 БЫСТРАЯ УСТАНОВКА

Вариант 1: Только расширение (без backend)
-------------------------------------------
1. Откройте Chrome/Edge: chrome://extensions/
2. Включите "Режим разработчика" (Developer mode)
3. Нажмите "Загрузить распакованное расширение" (Load unpacked)
4. Выберите папку: extension/

⚠️  Без backend большинство функций не работает!

Вариант 2: С backend (Ubuntu 24)
---------------------------------
1. Запустите установщик:
   sudo bash install.sh

2. Выберите опцию 1 (Full Production Installation)

3. Следуйте инструкциям на экране

4. После установки обновите extension/manifest.json:
   Замените: "http://localhost:3000/*"
   На: "https://YOUR-DOMAIN.com/*"

5. Установите расширение в браузер (см. Вариант 1)

Вариант 3: Ручная установка backend
------------------------------------
1. Установите Node.js 20.x:
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs

2. Установите зависимости:
   cd backend
   npm install

3. Настройте конфигурацию:
   cp .env.example .env
   nano .env  # Отредактируйте настройки

4. Запустите сервер:
   npm start

   Backend будет доступен на: http://localhost:3000

═══════════════════════════════════════════════════════════════

📖 ПОЛНАЯ ДОКУМЕНТАЦИЯ

GitHub: https://github.com/Leonid1095/PLGames-Help-Old

═══════════════════════════════════════════════════════════════

❓ ПОДДЕРЖКА

Issues: https://github.com/Leonid1095/PLGames-Help-Old/issues

═══════════════════════════════════════════════════════════════
EOF

# Create checksums
echo -e "${GREEN}[6/6]${NC} Creating checksums..."
cd "$RELEASE_DIR"
find "$PACKAGE_NAME" -type f -exec sha256sum {} \; > "${PACKAGE_NAME}_SHA256SUMS.txt"

# Create ZIP archive
echo -e "${GREEN}[ZIP]${NC} Creating archive..."
zip -r "${PACKAGE_NAME}.zip" "$PACKAGE_NAME" > /dev/null

# Create tarball
echo -e "${GREEN}[TAR]${NC} Creating tarball..."
tar -czf "${PACKAGE_NAME}.tar.gz" "$PACKAGE_NAME"

# Get sizes
ZIP_SIZE=$(du -h "${PACKAGE_NAME}.zip" | cut -f1)
TAR_SIZE=$(du -h "${PACKAGE_NAME}.tar.gz" | cut -f1)

cd ..

echo ""
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Release build completed successfully!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "📦 Package: ${BLUE}$PACKAGE_NAME${NC}"
echo -e "📁 Location: ${BLUE}$RELEASE_DIR/${NC}"
echo ""
echo -e "📄 Files created:"
echo -e "  • ${PACKAGE_NAME}.zip         (${ZIP_SIZE})"
echo -e "  • ${PACKAGE_NAME}.tar.gz      (${TAR_SIZE})"
echo -e "  • ${PACKAGE_NAME}_SHA256SUMS.txt"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "  1. Test the release package"
echo "  2. Create GitHub Release"
echo "  3. Upload both ZIP and TAR.GZ files"
echo "  4. Add SHA256SUMS to release notes"
echo ""
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
