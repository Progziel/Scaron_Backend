#!/bin/sh

set -eu

: "${DATABASE_URL:?DATABASE_URL must be set in .env}"
: "${PORT:?PORT must be set in .env}"

npx prisma migrate deploy

npm start
