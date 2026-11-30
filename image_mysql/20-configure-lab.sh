#!/bin/sh
set -eu

# A new Elgg site secret is generated for every fresh datadir.
site_secret="$(head -c 24 /dev/urandom | base64 | tr -d '\n')"

# Hash input is restricted to bcrypt's alphabet by 00-validate.sh, so these
# values can be placed in SQL literals without changing their meaning.
MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket -u root "$MYSQL_DATABASE" <<SQL
INSERT INTO elgg_config (name, value)
VALUES ('__site_secret__', 's:32:"$site_secret";');

UPDATE elgg_metadata
SET value = '$ELGG_ADMIN_PASSWORD_HASH'
WHERE name = 'password_hash' AND entity_guid = 49;

UPDATE elgg_metadata
SET value = '$ELGG_LAB_PASSWORD_HASH'
WHERE name = 'password_hash' AND entity_guid IN (56, 57, 58, 59);
SQL
