-- ============================================================================
-- SOUTHERN BASE — Security, Hashing, RLS & Storage Migration Script
-- Jalankan script ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Aktifkan ekstensi pgcrypto untuk bcrypt password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Tambahkan kolom tambahan (phone, avatar_url, division) pada tabel users jika belum ada
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS division TEXT;

-- 2b. Tambahkan kolom Historical Rate Lock pada transactions & lampiran nota pada expenses
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS weeks_covered INTEGER,
  ADD COLUMN IF NOT EXISTS applied_rate INTEGER;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS receipt_url TEXT;

-- 3. Hash password plaintext eksisting secara aman (idempotent)
UPDATE public.users
SET password = crypt(password, gen_salt('bf', 10))
WHERE password IS NOT NULL
  AND password <> ''
  AND password NOT LIKE '$2%';

-- 4. Trigger otomatis: setiap INSERT atau UPDATE password di tabel users selalu di-hash
CREATE OR REPLACE FUNCTION public.hash_user_password()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.password IS NOT NULL
     AND NEW.password <> ''
     AND NEW.password NOT LIKE '$2%' THEN
    NEW.password := crypt(NEW.password, gen_salt('bf', 10));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hash_user_password ON public.users;
CREATE TRIGGER trg_hash_user_password
  BEFORE INSERT OR UPDATE OF password ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.hash_user_password();

-- 5. Fungsi RPC Login Aman (mengembalikan JSONB profil tanpa kolom password)
CREATE OR REPLACE FUNCTION public.verify_user_login(p_email TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.users%ROWTYPE;
  v_clean_email TEXT := lower(trim(COALESCE(p_email, '')));
BEGIN
  SELECT * INTO v_user
  FROM public.users
  WHERE lower(trim(email)) = v_clean_email
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Cocokkan hash bcrypt (atau upgrade jika masih ada plaintext tersisa)
  IF v_user.password LIKE '$2%' THEN
    IF v_user.password <> crypt(p_password, v_user.password) THEN
      RETURN NULL;
    END IF;
  ELSE
    IF v_user.password <> p_password THEN
      RETURN NULL;
    END IF;
    UPDATE public.users
    SET password = crypt(p_password, gen_salt('bf', 10))
    WHERE id = v_user.id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_user.id,
    'name', v_user.name,
    'email', v_user.email,
    'role', COALESCE(v_user.role, 'anggota'),
    'phone', v_user.phone
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_user_login(TEXT, TEXT) TO anon, authenticated;

-- 6. Fungsi RPC Update Profil Sendiri (mengganti nama/password dengan aman)
CREATE OR REPLACE FUNCTION public.update_user_profile_rpc(
  p_user_id TEXT,
  p_name TEXT,
  p_new_password TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_updated public.users%ROWTYPE;
BEGIN
  UPDATE public.users
  SET
    name = trim(COALESCE(p_name, name)),
    password = CASE
      WHEN p_new_password IS NOT NULL AND trim(p_new_password) <> ''
      THEN crypt(trim(p_new_password), gen_salt('bf', 10))
      ELSE password
    END
  WHERE id::TEXT = p_user_id
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User tidak ditemukan';
  END IF;

  RETURN jsonb_build_object(
    'id', v_updated.id,
    'name', v_updated.name,
    'email', v_updated.email,
    'role', COALESCE(v_updated.role, 'anggota'),
    'phone', v_updated.phone
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_user_profile_rpc(TEXT, TEXT, TEXT) TO anon, authenticated;

-- 7. Batasi akses kolom password agar tidak bisa di-SELECT dari client anon
REVOKE SELECT ON public.users FROM anon, authenticated;
GRANT SELECT (id, name, email, role, phone, avatar_url, division) ON public.users TO anon, authenticated;
GRANT INSERT (name, email, password, role, phone, avatar_url, division) ON public.users TO anon, authenticated;
GRANT UPDATE (name, email, password, role, phone, avatar_url, division) ON public.users TO anon, authenticated;
GRANT DELETE ON public.users TO anon, authenticated;

-- 8. Aktifkan Row Level Security (RLS) di semua tabel utama
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Policy tabel users (kolom password tetap terlindungi oleh column-level privilege di atas)
DROP POLICY IF EXISTS "users_select_safe" ON public.users;
CREATE POLICY "users_select_safe" ON public.users
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "users_insert_policy" ON public.users;
CREATE POLICY "users_insert_policy" ON public.users
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "users_update_policy" ON public.users;
CREATE POLICY "users_update_policy" ON public.users
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "users_delete_policy" ON public.users;
CREATE POLICY "users_delete_policy" ON public.users
  FOR DELETE TO anon, authenticated
  USING (true);

-- Policy tabel transactions
DROP POLICY IF EXISTS "transactions_select_policy" ON public.transactions;
CREATE POLICY "transactions_select_policy" ON public.transactions
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "transactions_insert_policy" ON public.transactions;
CREATE POLICY "transactions_insert_policy" ON public.transactions
  FOR INSERT TO anon, authenticated
  WITH CHECK (amount >= 5000);

DROP POLICY IF EXISTS "transactions_update_policy" ON public.transactions;
CREATE POLICY "transactions_update_policy" ON public.transactions
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (amount >= 5000);

DROP POLICY IF EXISTS "transactions_delete_policy" ON public.transactions;
CREATE POLICY "transactions_delete_policy" ON public.transactions
  FOR DELETE TO anon, authenticated
  USING (true);

-- Policy tabel expenses
DROP POLICY IF EXISTS "expenses_select_policy" ON public.expenses;
CREATE POLICY "expenses_select_policy" ON public.expenses
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "expenses_insert_policy" ON public.expenses;
CREATE POLICY "expenses_insert_policy" ON public.expenses
  FOR INSERT TO anon, authenticated
  WITH CHECK (amount > 0);

DROP POLICY IF EXISTS "expenses_delete_policy" ON public.expenses;
CREATE POLICY "expenses_delete_policy" ON public.expenses
  FOR DELETE TO anon, authenticated
  USING (true);

-- 9. Pastikan bucket Storage 'receipts' tersedia & publik untuk pratinjau bukti
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "receipts_public_read" ON storage.objects;
CREATE POLICY "receipts_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'receipts');

DROP POLICY IF EXISTS "receipts_anon_upload" ON storage.objects;
CREATE POLICY "receipts_anon_upload" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'receipts');

-- 10. Aktifkan Realtime publication untuk transactions & expenses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'expenses'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses;
  END IF;
END $$;
