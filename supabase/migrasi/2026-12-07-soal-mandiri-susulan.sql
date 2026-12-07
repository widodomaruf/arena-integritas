-- Susulan: 4 pembahasan yang masih menyebut 'Buku'.
begin;
update public.question_secrets set pembahasan = $q$Sikap permisif, yaitu menganggap korupsi biasa dan dimaklumi, menjadi salah satu sebab korupsi mengakar. Uang terima kasih termasuk contohnya.$q$ where question_id = (select id from public.questions where kode = 'PNB12');
update public.question_secrets set pembahasan = $q$Layanan publik serba online dan sistem pengawasan terintegrasi menutup celah yang timbul dari prosedur rumit.$q$ where question_id = (select id from public.questions where kode = 'STR05');
update public.question_secrets set pembahasan = $q$Ketujuh elemen berposisi sama penting. Jika satu saja tidak jalan, pemberantasan korupsi sulit berhasil.$q$ where question_id = (select id from public.questions where kode = 'STR12');
update public.question_secrets set pembahasan = $q$Sasaran edukasi mencakup mahasiswa dan masyarakat umum, juga anak usia dini, taman kanak-kanak, dan sekolah dasar.$q$ where question_id = (select id from public.questions where kode = 'STR13');
commit;
