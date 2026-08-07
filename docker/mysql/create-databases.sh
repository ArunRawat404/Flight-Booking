#!/bin/sh
# Runs once, when MySQL starts with an empty volume. One database per service.
set -e

for db in flight_gateway_db flight_service_db flight_booking_db; do
    mysql -u root -p"$MYSQL_ROOT_PASSWORD" <<SQL
CREATE DATABASE IF NOT EXISTS $db;
CREATE DATABASE IF NOT EXISTS ${db}_test;
GRANT ALL PRIVILEGES ON $db.* TO '$MYSQL_USER'@'%';
GRANT ALL PRIVILEGES ON ${db}_test.* TO '$MYSQL_USER'@'%';
SQL
done
