-- Café, Graça & Fralda · banco v30: agendador dos e-mails semanais (chama a função "enviar-semanal" de 15 em 15 minutos).
-- Rode SÓ DEPOIS de publicar a função (ver _docs/EMAIL-SEMANAL.md) e do v29. Pode rodar de novo sem problema.
-- A função só envia o que estiver programado para o horário (quartas, 20h30), então chamar de 15 em 15 minutos é seguro.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'email-semanal';
select cron.schedule('email-semanal', '*/15 * * * *', $cron$
  select net.http_post(url := 'https://ckzeechkxghhmoshgzyv.supabase.co/functions/v1/enviar-semanal', headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb);
$cron$);
select jobname, schedule, active from cron.job where jobname = 'email-semanal';
