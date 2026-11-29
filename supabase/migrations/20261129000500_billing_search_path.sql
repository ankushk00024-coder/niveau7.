-- Pin search_path on the small billing helpers (Supabase advisor 0011).
alter function private.ts(numeric) set search_path = '';
alter function private.feature_known(text) set search_path = '';
alter function private.feature_free(text) set search_path = '';
