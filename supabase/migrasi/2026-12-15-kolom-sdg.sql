-- Label SDG per soal (hanya SDG 1-4 sebagai dampak korupsi; G / SDG 16.5 berlaku untuk semua soal).
alter table public.questions add column if not exists sdg smallint[] not null default '{}';
alter table public.questions drop constraint if exists questions_sdg_rentang;
alter table public.questions add constraint questions_sdg_rentang check (sdg <@ array[1,2,3,4]::smallint[]);
-- Pelabelan awal, konservatif: hanya soal yang jelas menyebut pendidikan atau kesehatan.
update public.questions set sdg = array[4]::smallint[] where kode in ('SD-KL16','SD-KL27');
update public.questions set sdg = array[3,4]::smallint[] where kode = 'DMP12';
