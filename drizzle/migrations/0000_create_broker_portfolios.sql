CREATE TABLE public.portfolios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT ''::text,
  location text,
  contact_phone text,
  logo_url text,
  cover_image_url text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.portfolios TO authenticated;
GRANT ALL ON public.portfolios TO service_role;
GRANT SELECT ON public.portfolios TO anon;

ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read published broker portfolios"
  ON public.portfolios FOR SELECT TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Admins can read all broker portfolios"
  ON public.portfolios FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can create broker portfolios"
  ON public.portfolios FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can update broker portfolios"
  ON public.portfolios FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can delete broker portfolios"
  ON public.portfolios FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER TABLE public.listings
  ADD COLUMN portfolio_id uuid REFERENCES public.portfolios(id) ON DELETE SET NULL;

CREATE INDEX listings_portfolio_id_idx ON public.listings(portfolio_id);

CREATE OR REPLACE FUNCTION public.set_portfolios_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER portfolios_updated_at
  BEFORE UPDATE ON public.portfolios
  FOR EACH ROW
  EXECUTE FUNCTION public.set_portfolios_updated_at();

CREATE OR REPLACE FUNCTION public.set_portfolio_listings(_portfolio_id uuid, _listing_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only administrators can update portfolio listings'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.portfolios WHERE id = _portfolio_id) THEN
    RAISE EXCEPTION 'Portfolio not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.listings
  SET portfolio_id = NULL
  WHERE portfolio_id = _portfolio_id;

  IF COALESCE(array_length(_listing_ids, 1), 0) > 0 THEN
    UPDATE public.listings
    SET portfolio_id = _portfolio_id
    WHERE id = ANY(_listing_ids);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_portfolio_listings(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_portfolio_listings(uuid, uuid[]) TO authenticated, service_role;