#!/bin/bash
# Recreate a local DB with Supabase stand-ins and apply every migration (+ optional extra SQL files).
SP=/tmp/claude-0/-home-user-niveau7-/a61f00a8-92f4-507e-a128-926fb0dab520/scratchpad
W=/tmp/n7sql; rm -rf $W; mkdir -p $W; cp $SP/stub.sql $W/; cp /home/user/niveau7./supabase/migrations/*.sql $W/; for x in "$@"; do cp "$x" $W/; done; sed -i "/create extension if not exists pg_net/d" $W/*.sql; chmod -R a+r $W; chmod a+x $W
cd /tmp
su postgres -c "dropdb --if-exists n7test; createdb n7test" 2>/dev/null
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d n7test -f $W/stub.sql" || exit 1
for f in $W/2026*.sql; do echo "-- $(basename $f)"; su postgres -c "psql -q -v ON_ERROR_STOP=1 -d n7test -f $f" 2>&1 | grep -v "^NOTICE" | head -8; done
for x in "$@"; do echo "-- $(basename $x)"; su postgres -c "psql -q -v ON_ERROR_STOP=1 -d n7test -f $W/$(basename $x)" 2>&1 | grep -v "^NOTICE" | head -40; done
