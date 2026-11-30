FROM mysql:8.0.22

# Official MySQL initialization runs these files only for an empty datadir.
# Compose will provide MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD and
# MYSQL_ROOT_PASSWORD at runtime; no credential is embedded in this image.
COPY 00-validate.sh /docker-entrypoint-initdb.d/
COPY elgg.sql /docker-entrypoint-initdb.d/10-elgg.sql
COPY 20-configure-lab.sh /docker-entrypoint-initdb.d/
RUN chmod 0755 /docker-entrypoint-initdb.d/00-validate.sh \
    /docker-entrypoint-initdb.d/20-configure-lab.sh
