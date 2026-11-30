#!/bin/sh
set -eu

# The account hashes are generated outside the image using PHP password_hash().
# They are supplied only when a fresh database is initialized.
: "${MYSQL_DATABASE:?MYSQL_DATABASE is required}"
: "${MYSQL_USER:?MYSQL_USER is required}"
: "${MYSQL_PASSWORD:?MYSQL_PASSWORD is required}"
: "${MYSQL_ROOT_PASSWORD:?MYSQL_ROOT_PASSWORD is required}"
: "${ELGG_ADMIN_PASSWORD_HASH:?ELGG_ADMIN_PASSWORD_HASH is required}"
: "${ELGG_LAB_PASSWORD_HASH:?ELGG_LAB_PASSWORD_HASH is required}"

for hash in "$ELGG_ADMIN_PASSWORD_HASH" "$ELGG_LAB_PASSWORD_HASH"; do
    if ! printf '%s\n' "$hash" | grep -Eq '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'; then
        echo 'Expected a PHP bcrypt password hash for each lab account.' >&2
        exit 1
    fi
done
