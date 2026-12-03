-- Which card versions count as a rework, edited by the admin from the Reworks page.
-- The card catalogs (card-catalogs bucket: cartas_pb.json / cartas_fx.json) keep their
-- own isRework flag; a row here overrides it for that card when the catalog loads.
CREATE TABLE public.card_rework_overrides (
  format text NOT NULL CHECK (format IN ('pb', 'fx')),
  card_id integer NOT NULL,
  is_rework boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  PRIMARY KEY (format, card_id)
);

CREATE INDEX card_rework_overrides_updated_by_idx ON public.card_rework_overrides (updated_by);

ALTER TABLE public.card_rework_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY card_rework_overrides_select ON public.card_rework_overrides FOR SELECT USING (true);
CREATE POLICY card_rework_overrides_admin_insert ON public.card_rework_overrides FOR INSERT WITH CHECK ((select public.is_tournament_admin()));
CREATE POLICY card_rework_overrides_admin_update ON public.card_rework_overrides FOR UPDATE USING ((select public.is_tournament_admin())) WITH CHECK ((select public.is_tournament_admin()));
CREATE POLICY card_rework_overrides_admin_delete ON public.card_rework_overrides FOR DELETE USING ((select public.is_tournament_admin()));
