-- Card edits the admin makes from Explorar cartas, applied over the card catalogs
-- (card-catalogs bucket: cartas_pb.json / cartas_fx.json) when they load.
--   data:   the card fields that replace the catalog's (for a new card, the whole card)
--   is_new: a card the catalog doesn't have
--   hidden: the card is left out of the catalog
-- Rework marks stay in card_rework_overrides.
CREATE TABLE public.card_overrides (
  format text NOT NULL CHECK (format IN ('pb', 'fx')),
  card_id integer NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  is_new boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  PRIMARY KEY (format, card_id)
);

CREATE INDEX card_overrides_updated_by_idx ON public.card_overrides (updated_by);

ALTER TABLE public.card_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY card_overrides_select ON public.card_overrides FOR SELECT USING (true);
CREATE POLICY card_overrides_admin_insert ON public.card_overrides FOR INSERT WITH CHECK ((select public.is_tournament_admin()));
CREATE POLICY card_overrides_admin_update ON public.card_overrides FOR UPDATE USING ((select public.is_tournament_admin())) WITH CHECK ((select public.is_tournament_admin()));
CREATE POLICY card_overrides_admin_delete ON public.card_overrides FOR DELETE USING ((select public.is_tournament_admin()));
