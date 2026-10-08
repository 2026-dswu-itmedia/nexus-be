#!/usr/bin/env bash
# Ubuntu host with Nginx, snap Certbot >= 5.4, and Docker already installed.
# Usage: sudo bash scripts/configure-ip-https.sh ELASTIC_IP [CONTACT_EMAIL]
set -euo pipefail

ip="${1:?An Elastic IPv4 address is required}"
email="${2:-}"
contact=(--register-unsafely-without-email)
if [[ -n "$email" ]]; then
  contact=(--email "$email")
fi
if [[ "$EUID" -ne 0 ]]; then
  echo 'Run this script with sudo.' >&2
  exit 1
fi
python3 -c 'import ipaddress, sys; ipaddress.IPv4Address(sys.argv[1])' "$ip"
test -x /snap/bin/certbot
command -v nginx >/dev/null
version=$(/snap/bin/certbot --version | awk '{print $2}')
dpkg --compare-versions "$version" ge 5.4.0

install -d -m 755 /var/www/letsencrypt /etc/letsencrypt/renewal-hooks/deploy
http_config=/etc/nginx/sites-available/nexus-http.conf
tls_config=/etc/nginx/sites-available/nexus-https.conf

# Only ACME verification is served over HTTP. API requests use HTTPS.
cat > "$http_config" <<EOF
server {
    listen 80;
    server_name $ip;
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/letsencrypt;
        default_type text/plain;
        try_files \$uri =404;
    }
    location / { return 308 https://$ip\$request_uri; }
}
EOF
ln -sfn "$http_config" /etc/nginx/sites-enabled/nexus-http.conf
nginx -t
systemctl reload nginx

cat > /etc/letsencrypt/renewal-hooks/deploy/reload-nexus-nginx <<'EOF'
#!/bin/sh
set -eu
/usr/sbin/nginx -t
/usr/bin/systemctl reload nginx
EOF
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nexus-nginx

/snap/bin/certbot certonly --non-interactive --agree-tos "${contact[@]}" \
  --preferred-profile shortlived --webroot --webroot-path /var/www/letsencrypt \
  --cert-name "$ip" --ip-address "$ip" --keep-until-expiring

cat > "$tls_config" <<EOF
server {
    listen 443 ssl;
    server_name $ip;
    ssl_certificate /etc/letsencrypt/live/$ip/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$ip/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    server_tokens off;
    client_max_body_size 1m;
    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        # Replace untrusted incoming forwarding headers at this public edge.
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Connection "";
        proxy_read_timeout 30s;
    }
}
EOF
ln -sfn "$tls_config" /etc/nginx/sites-enabled/nexus-https.conf
nginx -t
systemctl reload nginx

# The official snap supplies a renewal timer; fail if it is not enabled.
systemctl enable --now snap.certbot.renew.timer
systemctl is-active snap.certbot.renew.timer
/snap/bin/certbot renew --cert-name "$ip" --dry-run --run-deploy-hooks --no-random-sleep-on-renew
printf 'HTTPS configured: https://%s/api\n' "$ip"
