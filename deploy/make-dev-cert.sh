#!/usr/bin/env sh
# Self-signed certificate for LOCAL testing of the nginx setup only. Use a real certificate in production.
set -eu
mkdir -p deploy/certs
openssl req -x509 -nodes -newkey rsa:2048 -days 30 \
  -keyout deploy/certs/privkey.pem -out deploy/certs/fullchain.pem \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"
echo "deploy/certs created (self-signed, local testing only)"
