-- Free plan: every feature outside the always-free ones (writing, listening, vocabulary, score tools, French from zero) can be
-- tried for 5 minutes a day (was 60). feature_access / feature_trial_take read this value, so the AI routes stop at 5 minutes too.
update private.billing_config set trial_minutes = 5 where id;
