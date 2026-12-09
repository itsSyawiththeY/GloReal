# RealShot (tanpa npm / tanpa build)

1. Supabase: jalankan `supabase.sql` di SQL Editor. Tambah user admin (Authentication > Users). Matikan "Allow new users to sign up".
2. Edit `config.js`: isi URL dan anon key.
3. Push ke GitHub (di root repo harus ada index.html).
4. Vercel: Framework Preset = Other, Build Command kosong, Output Directory kosong. Deploy.
