-- Every 15 minutes: record the natural voice of any shipped listening clip that doesn't have one yet (/api/tts/warm only makes
-- what is missing, so once every clip exists the run is a few quick checks). Same Vault key as the streak reminders.
select cron.unschedule('listen-voices') where exists (select 1 from cron.job where jobname = 'listen-voices');
select cron.schedule('listen-voices', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://www.parle7.com/api/tts/warm',
    headers := jsonb_build_object('content-type', 'application/json', 'x-p7-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'p7_cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$job$);
