-- Sudah diterapkan ke produksi pada 2026-12-15.
-- Nama tempat fiktif menggantikan kata "fiktif" di prompt 11 soal SDG baru (contoh: Desa Sukamaju).
update public.questions set prompt = replace(prompt,'Petugas desa fiktif','Petugas Desa Sukamaju') where kode='SDG1-KL01';
update public.questions set prompt = replace(prompt,'Dana desa fiktif untuk','Dana Desa Sukamaju untuk') where kode='SDG1-KL04';
update public.questions set prompt = replace(prompt,'bantuan pangan fiktif','bantuan pangan CV Maju Bersama') where kode='SDG2-KL01';
update public.questions set prompt = replace(prompt,'di desa fiktif','di Desa Sukamaju') where kode='SDG2-KL03';
update public.questions set prompt = 'Anggaran program makan siang siswa SD Negeri 3 Sukamaju dikurangi lewat porsi dan mutu yang diperkecil. Apa dampak jangka panjangnya?' where kode='SDG2-KL04';
update public.questions set prompt = replace(prompt,'program pangan fiktif','program pangan Kabupaten Sukamaju') where kode='SDG2-TD01';
update public.questions set prompt = replace(prompt,'Rumah sakit fiktif','RS Harapan Sukamaju') where kode='SDG3-KL01';
update public.questions set prompt = replace(prompt,'puskesmas fiktif','Puskesmas Sukamaju') where kode='SDG3-KL03';
update public.questions set prompt = replace(prompt,'Klinik fiktif','Klinik Sehat Sentosa') where kode='SDG3-KL04';
update public.questions set prompt = replace(prompt,'alat kesehatan fiktif','alat kesehatan RS Harapan') where kode='SDG3-TD01';
update public.questions set prompt = replace(prompt,'Dana BOS fiktif','Dana BOS SMP Negeri 2 Sukamaju') where kode='SDG4-KL01';
-- Label SDG tambahan: dilema, tiga soal dampak korupsi.
update public.questions set sdg='{4}' where game='dilema' and topik='kejujuran_akademik';
update public.questions set sdg='{4}' where game='dilema' and kode like 'MHS-DB2-%';
update public.questions set sdg='{1}' where game='dilema' and kode like 'ASN-DB2-%';
update public.questions set sdg='{1}' where kode in ('UMUM-KL20','DMP11');
update public.questions set sdg='{4}' where kode='DMP02';
-- 20 soal SDG baru diverifikasi.
update public.questions set status='terverifikasi' where kode like 'SDG%-%' and status='draf';
