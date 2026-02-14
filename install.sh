#!/bin/bash

###########################################
# PLGames Help Old - Production Installer
# Ubuntu 24.04 LTS
# Interactive Installation Script
###########################################

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Banner
show_banner() {
    clear
    echo -e "${PURPLE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║         🛡️  PLGames Help Old - Production Installer          ║"
    echo "║                                                              ║"
    echo "║              AI-Powered Browser Safety Extension            ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}\n"
}

# Print colored message
print_msg() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

# Check if running as root
check_root() {
    if [ "$EUID" -ne 0 ]; then
        print_error "This script must be run as root"
        echo "Please run: sudo bash install.sh"
        exit 1
    fi
}

# Check Ubuntu version
check_ubuntu_version() {
    print_msg "Checking Ubuntu version..."

    if [ -f /etc/os-release ]; then
        . /etc/os-release
        if [[ "$ID" != "ubuntu" ]]; then
            print_error "This script is designed for Ubuntu"
            exit 1
        fi

        VERSION_NUM=$(echo $VERSION_ID | cut -d. -f1)
        if [ "$VERSION_NUM" -lt 20 ]; then
            print_warning "Ubuntu version $VERSION_ID detected. Recommended: 24.04 LTS"
            read -p "Continue anyway? (y/N): " -n 1 -r
            echo
            if [[ ! $REPLY =~ ^[Yy]$ ]]; then
                exit 1
            fi
        fi

        print_success "Ubuntu $VERSION_ID detected"
    else
        print_error "Cannot detect OS version"
        exit 1
    fi
}

# Main menu
show_menu() {
    show_banner
    echo -e "${CYAN}Please select installation type:${NC}\n"
    echo "  1) Full Production Installation (Recommended)"
    echo "     └─ Node.js + Backend + Nginx + SSL + Auto-start"
    echo ""
    echo "  2) Backend Only"
    echo "     └─ Node.js + Backend service (no web server)"
    echo ""
    echo "  3) Development Setup"
    echo "     └─ Node.js + Backend (no systemd service)"
    echo ""
    echo "  4) Update Existing Installation"
    echo "     └─ Pull latest code and restart services"
    echo ""
    echo "  5) Uninstall"
    echo "     └─ Remove all components"
    echo ""
    echo "  6) Check Status"
    echo "     └─ View service status and logs"
    echo ""
    echo "  0) Exit"
    echo ""
    read -p "Enter your choice [0-6]: " choice

    case $choice in
        1) full_installation ;;
        2) backend_only ;;
        3) dev_setup ;;
        4) update_installation ;;
        5) uninstall ;;
        6) check_status ;;
        0) exit 0 ;;
        *)
            print_error "Invalid choice"
            sleep 2
            show_menu
            ;;
    esac
}

# Get configuration
get_config() {
    show_banner
    echo -e "${CYAN}Configuration Setup${NC}\n"

    # Domain
    read -p "Enter your domain name (e.g., api.yourdomain.com): " DOMAIN
    while [[ -z "$DOMAIN" ]]; do
        print_error "Domain cannot be empty"
        read -p "Enter your domain name: " DOMAIN
    done

    # Email for SSL
    read -p "Enter your email for SSL certificate: " SSL_EMAIL
    while [[ -z "$SSL_EMAIL" || ! "$SSL_EMAIL" =~ ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]]; do
        print_error "Invalid email address"
        read -p "Enter your email: " SSL_EMAIL
    done

    # OpenAI API Key
    echo ""
    print_msg "OpenAI API Key (optional, press Enter to skip)"
    read -p "API Key: " OPENAI_KEY

    # Port
    read -p "Backend port (default: 3000): " BACKEND_PORT
    BACKEND_PORT=${BACKEND_PORT:-3000}

    # Installation directory
    read -p "Installation directory (default: /opt/plgames-help): " INSTALL_DIR
    INSTALL_DIR=${INSTALL_DIR:-/opt/plgames-help}

    # User
    read -p "Run as user (default: plgames): " RUN_USER
    RUN_USER=${RUN_USER:-plgames}

    echo ""
    echo -e "${CYAN}Configuration Summary:${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "Domain:          $DOMAIN"
    echo "SSL Email:       $SSL_EMAIL"
    echo "OpenAI Key:      ${OPENAI_KEY:+***configured***}"
    echo "Backend Port:    $BACKEND_PORT"
    echo "Install Dir:     $INSTALL_DIR"
    echo "Run as User:     $RUN_USER"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""

    read -p "Proceed with installation? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        show_menu
    fi
}

# Install Node.js
install_nodejs() {
    print_msg "Installing Node.js 20.x LTS..."

    if command -v node &> /dev/null; then
        NODE_VERSION=$(node -v)
        print_warning "Node.js $NODE_VERSION already installed"
        read -p "Reinstall? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            return
        fi
    fi

    # Remove old Node.js
    apt-get remove -y nodejs npm 2>/dev/null || true

    # Install Node.js 20.x
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs

    # Verify installation
    if command -v node &> /dev/null; then
        print_success "Node.js $(node -v) installed"
        print_success "npm $(npm -v) installed"
    else
        print_error "Node.js installation failed"
        exit 1
    fi
}

# Install system dependencies
install_dependencies() {
    print_msg "Installing system dependencies..."

    apt-get update
    apt-get install -y \
        curl \
        git \
        build-essential \
        python3-dev \
        sqlite3 \
        ufw \
        certbot \
        python3-certbot-nginx \
        nginx

    print_success "System dependencies installed"
}

# Create user
create_user() {
    if id "$RUN_USER" &>/dev/null; then
        print_warning "User $RUN_USER already exists"
    else
        print_msg "Creating user $RUN_USER..."
        useradd -r -s /bin/bash -d "$INSTALL_DIR" -m "$RUN_USER"
        print_success "User $RUN_USER created"
    fi
}

# Clone or update repository
setup_repository() {
    print_msg "Setting up repository..."

    if [ -d "$INSTALL_DIR/.git" ]; then
        print_msg "Repository exists, pulling latest changes..."
        cd "$INSTALL_DIR"
        sudo -u "$RUN_USER" git pull
    else
        print_msg "Cloning repository..."
        rm -rf "$INSTALL_DIR"
        mkdir -p "$(dirname "$INSTALL_DIR")"
        git clone https://github.com/Leonid1095/PLGames-Help-Old.git "$INSTALL_DIR"
        chown -R "$RUN_USER:$RUN_USER" "$INSTALL_DIR"
    fi

    print_success "Repository setup complete"
}

# Install backend dependencies
install_backend_deps() {
    print_msg "Installing backend dependencies..."

    cd "$INSTALL_DIR/backend"
    sudo -u "$RUN_USER" npm install --production

    print_success "Backend dependencies installed"
}

# Configure environment
configure_env() {
    print_msg "Configuring environment..."

    cat > "$INSTALL_DIR/backend/.env" <<EOF
# PLGames Help Old - Backend Configuration
# Generated: $(date)

# Server Configuration
PORT=$BACKEND_PORT
NODE_ENV=production

# OpenAI API (AI Assistant)
OPENAI_API_KEY=${OPENAI_KEY:-your-openai-api-key-here}

# Database
DB_PATH=./database.sqlite

# Security
HMAC_SECRET=$(openssl rand -hex 32)

# Rate Limiting
RATE_LIMIT_WINDOW=3600000
RATE_LIMIT_MAX_REQUESTS=100

# AI Assistant Settings
AI_MODEL=gpt-3.5-turbo
AI_MAX_TOKENS=500
AI_TEMPERATURE=0.7
EOF

    chown "$RUN_USER:$RUN_USER" "$INSTALL_DIR/backend/.env"
    chmod 600 "$INSTALL_DIR/backend/.env"

    print_success "Environment configured"
}

# Setup systemd service
setup_systemd() {
    print_msg "Setting up systemd service..."

    cat > /etc/systemd/system/plgames-help.service <<EOF
[Unit]
Description=PLGames Help Old - Backend Service
After=network.target

[Service]
Type=simple
User=$RUN_USER
WorkingDirectory=$INSTALL_DIR/backend
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=plgames-help

# Security
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$INSTALL_DIR/backend

[Install]
WantedBy=multi-user.target
EOF

    systemctl daemon-reload
    systemctl enable plgames-help

    print_success "Systemd service configured"
}

# Configure Nginx
configure_nginx() {
    print_msg "Configuring Nginx..."

    cat > "/etc/nginx/sites-available/$DOMAIN" <<EOF
server {
    listen 80;
    server_name $DOMAIN;

    # Redirect to HTTPS (will be configured by Certbot)
    return 301 https://\$server_name\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $DOMAIN;

    # SSL certificates (will be added by Certbot)
    # ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    # ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # CORS
    add_header Access-Control-Allow-Origin "*" always;
    add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS, PATCH" always;
    add_header Access-Control-Allow-Headers "Authorization, Content-Type" always;

    # Proxy to backend
    location / {
        proxy_pass http://127.0.0.1:$BACKEND_PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Logging
    access_log /var/log/nginx/${DOMAIN}_access.log;
    error_log /var/log/nginx/${DOMAIN}_error.log;
}
EOF

    ln -sf "/etc/nginx/sites-available/$DOMAIN" "/etc/nginx/sites-enabled/$DOMAIN"

    # Test Nginx configuration
    nginx -t

    print_success "Nginx configured"
}

# Setup SSL with Certbot
setup_ssl() {
    print_msg "Setting up SSL certificate..."

    # Stop nginx temporarily
    systemctl stop nginx

    # Get certificate
    certbot certonly --standalone \
        --non-interactive \
        --agree-tos \
        --email "$SSL_EMAIL" \
        -d "$DOMAIN"

    if [ $? -eq 0 ]; then
        # Update Nginx config to use SSL
        sed -i "s|# ssl_certificate|ssl_certificate|g" "/etc/nginx/sites-available/$DOMAIN"

        # Setup auto-renewal
        systemctl enable certbot.timer

        print_success "SSL certificate obtained"
    else
        print_error "Failed to obtain SSL certificate"
        print_warning "You can try manually later with: sudo certbot --nginx -d $DOMAIN"
    fi

    # Start nginx
    systemctl start nginx
}

# Configure firewall
configure_firewall() {
    print_msg "Configuring firewall..."

    # Allow SSH, HTTP, HTTPS
    ufw allow OpenSSH
    ufw allow 'Nginx Full'

    # Enable firewall
    echo "y" | ufw enable

    print_success "Firewall configured"
}

# Initialize database
init_database() {
    print_msg "Initializing database..."

    cd "$INSTALL_DIR/backend"
    sudo -u "$RUN_USER" node seed-help-center.js

    print_success "Database initialized"
}

# Full production installation
full_installation() {
    get_config

    show_banner
    echo -e "${CYAN}Starting Full Production Installation...${NC}\n"

    check_root
    check_ubuntu_version
    install_dependencies
    install_nodejs
    create_user
    setup_repository
    install_backend_deps
    configure_env
    init_database
    setup_systemd
    configure_nginx
    setup_ssl
    configure_firewall

    # Start services
    systemctl start plgames-help
    systemctl restart nginx

    show_banner
    print_success "Installation completed successfully!"
    echo ""
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}Your backend is now running at:${NC}"
    echo -e "  🌐 https://$DOMAIN"
    echo ""
    echo -e "${CYAN}Service Management:${NC}"
    echo -e "  Status:  ${GREEN}sudo systemctl status plgames-help${NC}"
    echo -e "  Stop:    ${YELLOW}sudo systemctl stop plgames-help${NC}"
    echo -e "  Start:   ${GREEN}sudo systemctl start plgames-help${NC}"
    echo -e "  Restart: ${GREEN}sudo systemctl restart plgames-help${NC}"
    echo -e "  Logs:    ${CYAN}sudo journalctl -u plgames-help -f${NC}"
    echo ""
    echo -e "${CYAN}Next Steps:${NC}"
    echo "  1. Update extension manifest.json:"
    echo "     \"http://localhost:3000/*\" → \"https://$DOMAIN/*\""
    echo "  2. Rebuild extension: npm run build"
    echo "  3. Test API: curl https://$DOMAIN/api/stats/test-user"
    echo ""
    if [[ -z "$OPENAI_KEY" ]]; then
        print_warning "OpenAI API key not configured. AI assistant will use mock responses."
        echo "  To add later: edit $INSTALL_DIR/backend/.env"
    fi
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

# Backend only installation
backend_only() {
    get_config

    show_banner
    echo -e "${CYAN}Starting Backend Only Installation...${NC}\n"

    check_root
    check_ubuntu_version
    install_nodejs
    create_user
    setup_repository
    install_backend_deps
    configure_env
    init_database
    setup_systemd

    systemctl start plgames-help

    print_success "Backend installation completed!"
    echo ""
    echo "Backend running on port: $BACKEND_PORT"
    echo "Access via: http://YOUR_SERVER_IP:$BACKEND_PORT"
    echo ""
}

# Development setup
dev_setup() {
    show_banner
    echo -e "${CYAN}Starting Development Setup...${NC}\n"

    read -p "Installation directory (default: ./plgames-help): " INSTALL_DIR
    INSTALL_DIR=${INSTALL_DIR:-./plgames-help}

    install_nodejs

    print_msg "Cloning repository..."
    git clone https://github.com/Leonid1095/PLGames-Help-Old.git "$INSTALL_DIR"

    cd "$INSTALL_DIR/backend"
    npm install

    cp .env.example .env

    print_success "Development setup complete!"
    echo ""
    echo "To start backend:"
    echo "  cd $INSTALL_DIR/backend"
    echo "  npm start"
    echo ""
}

# Update installation
update_installation() {
    show_banner
    echo -e "${CYAN}Updating Installation...${NC}\n"

    check_root

    INSTALL_DIR=${INSTALL_DIR:-/opt/plgames-help}

    if [ ! -d "$INSTALL_DIR" ]; then
        print_error "Installation not found at $INSTALL_DIR"
        exit 1
    fi

    print_msg "Pulling latest changes..."
    cd "$INSTALL_DIR"
    git pull

    print_msg "Updating dependencies..."
    cd "$INSTALL_DIR/backend"
    npm install --production

    print_msg "Restarting service..."
    systemctl restart plgames-help

    print_success "Update completed!"
    systemctl status plgames-help --no-pager
}

# Check status
check_status() {
    show_banner
    echo -e "${CYAN}System Status${NC}\n"

    # Service status
    if systemctl is-active --quiet plgames-help; then
        print_success "Backend service: RUNNING"
    else
        print_error "Backend service: STOPPED"
    fi

    # Nginx status
    if systemctl is-active --quiet nginx; then
        print_success "Nginx: RUNNING"
    else
        print_warning "Nginx: STOPPED"
    fi

    # Check ports
    echo ""
    print_msg "Listening ports:"
    netstat -tlnp | grep -E ':(80|443|3000)\s' || echo "  No relevant ports found"

    echo ""
    print_msg "Recent logs (last 20 lines):"
    journalctl -u plgames-help -n 20 --no-pager

    echo ""
    read -p "Press Enter to return to menu..."
    show_menu
}

# Uninstall
uninstall() {
    show_banner
    echo -e "${RED}⚠️  UNINSTALLATION${NC}\n"

    print_warning "This will remove:"
    echo "  - Backend service"
    echo "  - Nginx configuration"
    echo "  - Installation directory"
    echo "  - SSL certificate"
    echo ""

    read -p "Are you sure? (yes/NO): " confirm
    if [[ "$confirm" != "yes" ]]; then
        show_menu
    fi

    check_root

    print_msg "Stopping services..."
    systemctl stop plgames-help 2>/dev/null || true
    systemctl disable plgames-help 2>/dev/null || true

    print_msg "Removing service..."
    rm -f /etc/systemd/system/plgames-help.service
    systemctl daemon-reload

    print_msg "Removing Nginx config..."
    rm -f /etc/nginx/sites-enabled/$DOMAIN 2>/dev/null || true
    rm -f /etc/nginx/sites-available/$DOMAIN 2>/dev/null || true
    systemctl reload nginx 2>/dev/null || true

    print_msg "Removing installation directory..."
    rm -rf /opt/plgames-help

    print_msg "Removing user..."
    userdel -r plgames 2>/dev/null || true

    print_success "Uninstallation completed"
    echo ""
    read -p "Press Enter to exit..."
    exit 0
}

# Main
main() {
    show_menu
}

main
