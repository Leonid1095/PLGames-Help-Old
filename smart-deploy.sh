#!/bin/bash

# ==============================================================================
# UNIVERSAL BROWSER AI SAFETY ASSISTANT - SMART DEPLOYMENT SCRIPT
# ==============================================================================
# 
# This script automates the deployment of the backend server.
# It is designed to be idempotent and safe to run multiple times.
#
# Supported OS: Ubuntu 20.04+, Debian 11+
#
# ==============================================================================

set -e

# --- Colors ---
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# --- Helper Functions ---
log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

check_root() {
    if [ "$EUID" -ne 0 ]; then
        log_error "Please run as root (use sudo)"
        exit 1
    fi
}

check_os() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        if [[ "$ID" != "ubuntu" && "$ID" != "debian" ]]; then
            log_warn "This script is tested on Ubuntu/Debian. Your OS ($ID) might not be fully supported."
            read -p "Continue anyway? (y/n) " -n 1 -r
            echo
            if [[ ! $REPLY =~ ^[Yy]$ ]]; then exit 1; fi
        fi
    else
        log_error "Cannot detect OS. Exiting."
        exit 1
    fi
}

install_dependencies() {
    log_info "Checking dependencies..."
    
    # Update package list if we haven't recently
    if [ -z "$(find /var/lib/apt/lists -type f -mmin -60)" ]; then
        apt-get update -qq
    fi

    # Node.js
    if ! command -v node &> /dev/null; then
        log_info "Installing Node.js..."
        curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
        apt-get install -y nodejs
    else
        log_info "Node.js is already installed ($(node -v))"
    fi

    # Nginx
    if ! command -v nginx &> /dev/null; then
        log_info "Installing Nginx..."
        apt-get install -y nginx
    else
        log_info "Nginx is already installed"
    fi

    # Certbot
    if ! command -v certbot &> /dev/null; then
        log_info "Installing Certbot..."
        apt-get install -y certbot python3-certbot-nginx
    else
        log_info "Certbot is already installed"
    fi

    # Build tools for SQLite
    apt-get install -y build-essential python3
}

setup_directory() {
    local target_dir="$1"
    
    if [ ! -d "$target_dir" ]; then
        log_info "Creating installation directory: $target_dir"
        mkdir -p "$target_dir"
    fi

    # Copy files (assuming script is run from project root, or we clone)
    # For this script, we assume the user has copied files or cloned git repo
    # If strictly local -> server, we might need rsync instructions, but let's assume
    # CWD is the source.
    
    if [ "$PWD" != "$target_dir" ]; then
        log_info "Copying backend files to $target_dir..."
        cp -r backend/* "$target_dir/"
        cp -r src "$target_dir/src" # Copy source maps/types if needed
    fi

    # Install NPM packages
    log_info "Installing NPM dependencies..."
    cd "$target_dir"
    npm install --production
}

setup_env() {
    local target_dir="$1"
    local env_file="$target_dir/.env"

    if [ ! -f "$env_file" ]; then
        log_info "Creating .env file..."
        cp .env.example .env 2>/dev/null || touch .env
        
        # Interactive Setup
        read -p "Enter OpenAI API Key (or leave blank for mock): " openai_key
        read -p "Enter Google Safe Browsing Key (optional): " google_key
        read -p "Enter VirusTotal API Key (optional): " vt_key
        
        {
            echo "PORT=3000"
            echo "NODE_ENV=production"
            echo "DB_PATH=./database.sqlite"
            if [ -n "$openai_key" ]; then echo "OPENAI_API_KEY=$openai_key"; fi
            if [ -n "$google_key" ]; then echo "GOOGLE_SAFE_BROWSING_KEY=$google_key"; fi
            if [ -n "$vt_key" ]; then echo "VIRUSTOTAL_API_KEY=$vt_key"; fi
        } >> "$env_file"
    else
        log_info ".env file exists. Skipping interactive setup."
        log_info "Please edit $env_file manually if you need to update keys."
    fi
}

setup_nginx() {
    local domain="$1"
    
    if [ -z "$domain" ]; then
        log_warn "No domain provided. Skipping Nginx setup."
        return
    fi

    log_info "Configuring Nginx for $domain..."

    local config_path="/etc/nginx/sites-available/browser-ai-safety"
    
    cat > "$config_path" <<EOF
server {
    listen 80;
    server_name $domain;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        
        # Security Headers
        add_header X-Content-Type-Options nosniff;
        add_header X-Frame-Options DENY;
        add_header X-XSS-Protection "1; mode=block";
    }
}
EOF

    ln -sf "$config_path" /etc/nginx/sites-enabled/
    rm -f /etc/nginx/sites-enabled/default
    
    nginx -t && systemctl reload nginx
    log_info "Nginx configured."

    # SSL
    read -p "Do you want to setup SSL with Let's Encrypt? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        certbot --nginx -d "$domain" --non-interactive --agree-tos --email "admin@$domain" --redirect
    fi
}

setup_systemd() {
    local target_dir="$1"
    local service_path="/etc/systemd/system/browser-ai-safety.service"
    
    log_info "Configuring Systemd service..."

    cat > "$service_path" <<EOF
[Unit]
Description=Browser AI Safety Backend
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$target_dir
ExecStart=/usr/bin/npm start
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

    systemctl daemon-reload
    systemctl enable browser-ai-safety
    systemctl restart browser-ai-safety
    log_info "Service started."
}

# --- Main Execution ---

check_root
check_os

echo "------------------------------------------------"
echo "  Universal Browser AI Safety - Smart Deploy  "
echo "------------------------------------------------"

read -p "Installation Directory [/opt/browser-ai-safety]: " install_dir
install_dir=${install_dir:-/opt/browser-ai-safety}

read -p "Domain Name (leave blank to skip Nginx): " domain

install_dependencies
setup_directory "$install_dir"
setup_env "$install_dir"
setup_systemd "$install_dir"
setup_nginx "$domain"

echo "------------------------------------------------"
echo -e "${GREEN}Deployment Complete!${NC}"
echo "------------------------------------------------"
echo "Backend is running at: $install_dir"
if [ -n "$domain" ]; then
    echo "Public URL: https://$domain (or http://$domain)"
else
    echo "Local URL: http://localhost:3000"
fi
echo "Systemd Service: browser-ai-safety"
echo "------------------------------------------------"
