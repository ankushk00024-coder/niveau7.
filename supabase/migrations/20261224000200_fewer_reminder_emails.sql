-- 5,000 e-mails a month: fewer reminder e-mails so all of them fit in the day's room (about 129). Push and the in-app pop-up keep their pace.
update private.engage_config set rules = rules || jsonb_build_object('push_on_every_days', 5, 'winback_email_days', jsonb_build_array(2, 7, 21));
