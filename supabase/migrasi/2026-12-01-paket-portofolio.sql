-- Paket portofolio fasilitator (1 Des 2026): pre/post-test, survei reaksi anonim,
-- rencana sesi, laporan sesi, laporan kunci salah. Diterapkan ke proyek udnfdxmlvhitcojuuqhd.

-- 1. Sesi: mode, tahap, survei, rencana.
alter table public.sessions
  add column if not exists mode_jalan text not null default 'kuis' check (mode_jalan in ('kuis','pre_post')),
  add column if not exists tahap text not null default 'main' check (tahap in ('pre','main','post')),
  add column if not exists survei_aktif boolean not null default false,
  add column if not exists rencana jsonb check (rencana is null or pg_column_size(rencana) <= 8192);

-- Klien (fasilitator) boleh mengubah mode, survei, dan rencana; tahap hanya lewat host_set_tahap.
grant update (mode_jalan, survei_aktif, rencana) on public.sessions to authenticated;

-- 2. Jawaban per tahap: soal yang sama bisa dijawab di pre dan di post.
alter table public.answers add column if not exists tahap text not null default 'main' check (tahap in ('pre','main','post'));
alter table public.answers drop constraint if exists answers_player_id_question_id_key;
drop index if exists public.answers_player_id_question_id_key;
create unique index if not exists answers_player_question_tahap_key on public.answers (player_id, question_id, tahap);

-- Penanda pengisian survei. Jawaban survei sendiri tidak membawa player_id.
alter table public.players add column if not exists survei_at timestamptz;

-- 3. Survei reaksi anonim (Kirkpatrick level 1).
create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  skor jsonb not null,
  saran text check (saran is null or char_length(saran) <= 300),
  hari date not null default current_date
);
create index if not exists survey_responses_session on public.survey_responses (session_id);
alter table public.survey_responses enable row level security;
revoke all on public.survey_responses from anon, authenticated;
grant select on public.survey_responses to authenticated;
drop policy if exists sr_select on public.survey_responses;
create policy sr_select on public.survey_responses for select to authenticated using (is_session_host(session_id));

-- 4. Laporan sesi (dokumen 6C), hanya pemilik sesi.
create table if not exists public.session_reports (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  tempat text check (char_length(tempat) <= 200),
  penyelenggara text check (char_length(penyelenggara) <= 200),
  ringkasan_materi text check (char_length(ringkasan_materi) <= 3000),
  kesimpulan text check (char_length(kesimpulan) <= 3000),
  rekomendasi text check (char_length(rekomendasi) <= 3000),
  tautan jsonb not null default '[]'::jsonb check (jsonb_typeof(tautan) = 'array' and pg_column_size(tautan) <= 4096),
  terkirim_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.session_reports enable row level security;
revoke all on public.session_reports from anon, authenticated;
grant select, insert, update on public.session_reports to authenticated;
drop policy if exists rep_select on public.session_reports;
drop policy if exists rep_insert on public.session_reports;
drop policy if exists rep_update on public.session_reports;
create policy rep_select on public.session_reports for select to authenticated using (is_session_host(session_id));
create policy rep_insert on public.session_reports for insert to authenticated with check (is_session_host(session_id));
create policy rep_update on public.session_reports for update to authenticated using (is_session_host(session_id)) with check (is_session_host(session_id));

-- 5. Laporan kunci salah dari fasilitator.
create table if not exists public.question_flags (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  reporter uuid not null default auth.uid(),
  catatan text not null check (char_length(catatan) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.question_flags enable row level security;
revoke all on public.question_flags from anon, authenticated;
grant select, insert on public.question_flags to authenticated;
drop policy if exists qf_select on public.question_flags;
drop policy if exists qf_insert on public.question_flags;
create policy qf_select on public.question_flags for select to authenticated using (reporter = auth.uid());
create policy qf_insert on public.question_flags for insert to authenticated
  with check (reporter = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false));

-- 6. Fungsi.
create or replace function public.host_set_tahap(p_session uuid, p_tahap text)
returns sessions language plpgsql security definer set search_path to 'public' as $$
declare v_row sessions;
begin
  if not is_session_host(p_session) then raise exception 'Bukan host sesi ini'; end if;
  if p_tahap not in ('pre','main','post') then raise exception 'Tahap tidak valid'; end if;
  update sessions set tahap = p_tahap, status = 'lobby', current_question_id = null, question_started_at = null
  where id = p_session returning * into v_row;
  return v_row;
end $$;

-- submit_answer: pada tahap pre dan post tidak ada poin, streak, atau umpan balik benar/salah.
create or replace function public.submit_answer(p_session uuid, p_question uuid, p_jawaban jsonb)
returns table(benar boolean, poin integer, skor integer, streak integer)
language plpgsql security definer set search_path to 'public' as $$
declare
  v_s sessions; v_p players; v_q questions; v_k jsonb;
  v_ms int; v_dur_ms int; v_benar boolean; v_poin int := 0; v_frac numeric := 1;
  v_hits int; v_wrong int; v_n int; v_streak int; v_uji boolean;
begin
  if p_jawaban is null or pg_column_size(p_jawaban) > 4096 then raise exception 'Jawaban tidak valid'; end if;
  select * into v_s from sessions where id = p_session for update;
  if not found or v_s.status <> 'running' then raise exception 'Soal tidak sedang berjalan'; end if;
  if v_s.current_question_id is distinct from p_question then raise exception 'Bukan soal aktif'; end if;
  select * into v_p from players where session_id = p_session and auth_uid = auth.uid();
  if not found then raise exception 'Belum bergabung di sesi'; end if;
  select * into v_q from questions where id = p_question;
  select kunci into v_k from question_secrets where question_id = p_question;
  v_uji := v_s.tahap in ('pre','post');

  v_ms := (extract(epoch from (now() - v_s.question_started_at)) * 1000)::int;
  v_dur_ms := (case when v_q.game in ('kuis_live','terima_tolak','tebak_delik') and v_s.durasi_detik is not null
                    then v_s.durasi_detik else v_q.durasi_detik end) * 1000;
  if v_ms > v_dur_ms + 1500 then raise exception 'Waktu habis'; end if;
  v_ms := least(greatest(v_ms, 0), v_dur_ms);

  if v_q.game in ('kuis_live','terima_tolak','tebak_delik') then
    v_benar := upper(trim(p_jawaban->>'pilihan')) = upper(trim(v_k #>> '{}'));
  elsif v_q.game = 'susun_alur' then
    v_benar := (p_jawaban->'urutan') = v_k;
  elsif v_q.game = 'detektif_spj' then
    if jsonb_typeof(coalesce(p_jawaban->'pilihan','[]'::jsonb)) <> 'array' then raise exception 'Jawaban tidak valid'; end if;
    select count(*) filter (where e in (select jsonb_array_elements(v_k))),
           count(*) filter (where e not in (select jsonb_array_elements(v_k)))
      into v_hits, v_wrong
      from (select distinct e from jsonb_array_elements(coalesce(p_jawaban->'pilihan','[]'::jsonb)) e) d;
    v_n := jsonb_array_length(v_k);
    v_benar := v_hits = v_n and v_wrong = 0;
    v_frac := least(1, greatest(0, (v_hits - v_wrong))::numeric / v_n);
  elsif v_q.game = 'dilema' then
    v_benar := null;
    v_poin := coalesce((v_k ->> lower(p_jawaban->>'pilihan'))::int, 0);
  end if;

  if v_uji then
    v_streak := v_p.streak; v_poin := 0;
  elsif v_q.game <> 'dilema' then
    if v_benar or v_frac > 0 and v_q.game = 'detektif_spj' then
      v_streak := case when v_benar then v_p.streak + 1 else 0 end;
      v_poin := round(1000 * (1 - (v_ms::numeric / v_dur_ms) / 2) * v_frac)
                + case when v_benar then least(v_p.streak * 100, 500) else 0 end;
    else
      v_streak := 0; v_poin := 0;
    end if;
  else
    v_streak := v_p.streak;
  end if;

  insert into answers(session_id, player_id, question_id, jawaban, benar, waktu_ms, poin, tahap)
  values (p_session, v_p.id, p_question, p_jawaban, v_benar, v_ms, v_poin, v_s.tahap);

  update players set skor = players.skor + v_poin, streak = v_streak where id = v_p.id
  returning players.skor, players.streak into v_p.skor, v_p.streak;

  return query select case when v_uji then null else v_benar end, v_poin, v_p.skor, v_p.streak;
exception when unique_violation then
  raise exception 'Sudah menjawab soal ini';
end $$;

-- Survei: peserta sesi, sekali per orang, jawaban tanpa identitas.
create or replace function public.submit_survey(p_session uuid, p_skor jsonb, p_saran text default null)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_s sessions; v_p players; v_k text; v_v jsonb;
begin
  select * into v_s from sessions where id = p_session;
  if not found or not v_s.survei_aktif then raise exception 'Survei tidak aktif'; end if;
  select * into v_p from players where session_id = p_session and auth_uid = auth.uid() for update;
  if not found then raise exception 'Belum bergabung di sesi'; end if;
  if v_p.survei_at is not null then raise exception 'Survei sudah diisi'; end if;
  if p_skor is null or jsonb_typeof(p_skor) <> 'object' or pg_column_size(p_skor) > 512 then raise exception 'Isian tidak valid'; end if;
  for v_k, v_v in select * from jsonb_each(p_skor) loop
    if v_k not in ('materi','penyampaian','fasilitator','penerapan') then raise exception 'Isian tidak valid'; end if;
    if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[1-5]$' then raise exception 'Nilai harus 1 sampai 5'; end if;
  end loop;
  if jsonb_object_keys_count(p_skor) < 1 then raise exception 'Isi minimal satu penilaian'; end if;
  insert into survey_responses(session_id, skor, saran) values (p_session, p_skor, nullif(left(trim(coalesce(p_saran,'')), 300), ''));
  update players set survei_at = now() where id = v_p.id;
  return true;
end $$;

create or replace function public.jsonb_object_keys_count(j jsonb) returns int
language sql immutable set search_path to 'public' as $$ select count(*)::int from jsonb_object_keys(j) $$;

-- Hasil pre/post pribadi peserta, per topik.
create or replace function public.get_prepost_result(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_p players; v_out jsonb;
begin
  select * into v_p from players where session_id = p_session and auth_uid = auth.uid();
  if not found then raise exception 'Belum bergabung di sesi'; end if;
  select jsonb_build_object(
    'pre_benar', count(*) filter (where a.tahap = 'pre' and a.benar),
    'pre_total', count(*) filter (where a.tahap = 'pre'),
    'post_benar', count(*) filter (where a.tahap = 'post' and a.benar),
    'post_total', count(*) filter (where a.tahap = 'post'),
    'topik', coalesce((
      select jsonb_agg(jsonb_build_object('topik', t.topik,
        'pre', round(100.0 * t.pb / nullif(t.pt, 0)), 'post', round(100.0 * t.qb / nullif(t.qt, 0))))
      from (select q2.topik,
              count(*) filter (where a2.tahap = 'pre' and a2.benar) pb, count(*) filter (where a2.tahap = 'pre') pt,
              count(*) filter (where a2.tahap = 'post' and a2.benar) qb, count(*) filter (where a2.tahap = 'post') qt
            from answers a2 join questions q2 on q2.id = a2.question_id
            where a2.player_id = v_p.id and a2.tahap in ('pre','post') group by q2.topik) t), '[]'::jsonb))
  into v_out from answers a where a.player_id = v_p.id;
  return v_out;
end $$;

-- Rangkuman evaluasi untuk fasilitator pemilik sesi.
create or replace function public.get_session_eval(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_s sessions; v_out jsonb;
begin
  select * into v_s from sessions where id = p_session;
  if not found or v_s.host_id <> auth.uid() then raise exception 'Bukan host sesi ini'; end if;
  with pl as (select id from players where session_id = p_session),
  per as (select a.player_id,
            100.0 * count(*) filter (where a.tahap = 'pre' and a.benar) / nullif(count(*) filter (where a.tahap = 'pre'), 0) pre,
            100.0 * count(*) filter (where a.tahap = 'post' and a.benar) / nullif(count(*) filter (where a.tahap = 'post'), 0) post
          from answers a where a.session_id = p_session group by a.player_id),
  tp as (select q.topik,
            round(avg(100.0 * (a.benar)::int) filter (where a.tahap = 'pre')) pre,
            round(avg(100.0 * (a.benar)::int) filter (where a.tahap = 'post')) post
          from answers a join questions q on q.id = a.question_id where a.session_id = p_session and a.tahap in ('pre','post') group by q.topik),
  sv as (select skor, saran from survey_responses where session_id = p_session)
  select jsonb_build_object(
    'peserta', (select count(*) from pl),
    'soal', coalesce(jsonb_array_length(v_s.soal_ids), 0),
    'menit', (select round(extract(epoch from (max(created_at) - min(created_at))) / 60) from answers where session_id = p_session),
    'pre_rata', (select round(avg(pre)) from per where pre is not null),
    'post_rata', (select round(avg(post)) from per where post is not null),
    'meningkat', (select count(*) from per where pre is not null and post is not null and post > pre),
    'berpasangan', (select count(*) from per where pre is not null and post is not null),
    'topik', coalesce((select jsonb_agg(jsonb_build_object('topik', topik, 'pre', pre, 'post', post)) from tp), '[]'::jsonb),
    'responden', (select count(*) from sv),
    'reaksi', jsonb_build_object(
      'materi', (select round(avg((skor->>'materi')::numeric), 1) from sv),
      'penyampaian', (select round(avg((skor->>'penyampaian')::numeric), 1) from sv),
      'fasilitator', (select round(avg((skor->>'fasilitator')::numeric), 1) from sv),
      'penerapan', (select round(avg((skor->>'penerapan')::numeric), 1) from sv)),
    'saran', coalesce((select jsonb_agg(saran) from sv where saran is not null), '[]'::jsonb))
  into v_out;
  return v_out;
end $$;

-- Hak eksekusi: hanya pengguna masuk (fasilitator dan peserta anonim), tidak anon tanpa login.
revoke all on function public.host_set_tahap(uuid, text), public.submit_survey(uuid, jsonb, text),
  public.get_prepost_result(uuid), public.get_session_eval(uuid), public.jsonb_object_keys_count(jsonb) from public, anon;
grant execute on function public.host_set_tahap(uuid, text), public.submit_survey(uuid, jsonb, text),
  public.get_prepost_result(uuid), public.get_session_eval(uuid), public.jsonb_object_keys_count(jsonb) to authenticated;

-- 7. Tinjau soal: fasilitator login melihat soal beserta kunci sebelum sesi dibuka.
create or replace function public.get_review_questions(p_ids uuid[])
returns table(id uuid, game text, prompt text, payload jsonb, kunci jsonb, pembahasan text, dasar_hukum text, topik text, kode text)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'Hanya fasilitator yang login dengan email';
  end if;
  if p_ids is null or cardinality(p_ids) > 80 then raise exception 'Daftar soal tidak valid'; end if;
  return query
    select q.id, q.game, q.prompt, q.payload, sc.kunci, sc.pembahasan, q.dasar_hukum, q.topik, q.kode
    from questions q join question_secrets sc on sc.question_id = q.id
    where q.id = any(p_ids) and q.status = 'terverifikasi' and can_read_bank(q.bank_id);
end $$;
revoke all on function public.get_review_questions(uuid[]) from public, anon;
grant execute on function public.get_review_questions(uuid[]) to authenticated;

-- 8. get_reveal: pada tahap pre dan post peserta tidak boleh melihat kunci.
create or replace function public.get_reveal(p_session uuid)
returns table(question_id uuid, kunci jsonb, pembahasan text, dasar_hukum text, refleksi text)
language plpgsql stable security definer set search_path to 'public' as $$
declare v_s sessions;
begin
  select * into v_s from sessions where id = p_session;
  if not found then raise exception 'Sesi tidak ditemukan'; end if;
  if not (v_s.host_id = auth.uid() or is_session_player(p_session)) then raise exception 'Tidak berhak'; end if;
  if v_s.status not in ('reveal','ended') and v_s.host_id <> auth.uid() then raise exception 'Belum waktunya'; end if;
  if v_s.tahap in ('pre','post') and v_s.host_id <> auth.uid() then return; end if;
  return query select q.id, sc.kunci, sc.pembahasan, q.dasar_hukum, q.refleksi
    from questions q join question_secrets sc on sc.question_id = q.id
    where q.id = v_s.current_question_id and q.bank_id = v_s.bank_id;
end $$;
