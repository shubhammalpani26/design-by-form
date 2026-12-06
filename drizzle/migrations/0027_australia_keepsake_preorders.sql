CREATE TABLE public.au_keepsake_previews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid,
 ip_hash text NOT NULL,
 design_path text NOT NULL CHECK (design_path IN ('upload','ai')),
 pet_name text NOT NULL DEFAULT '',
 source_paths text[] NOT NULL DEFAULT '{}',
 design_file_path text NOT NULL,
 preview_image_url text NOT NULL,
 image_width integer,
 image_height integer,
 low_resolution boolean NOT NULL DEFAULT false,
 tweak text NOT NULL DEFAULT '',
 photo_screen text,
 sculpture_preview_id uuid REFERENCES public.originals_previews(id),
 sculpture_preview_url text,
 approved_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.au_keepsake_previews TO authenticated;
GRANT ALL ON public.au_keepsake_previews TO service_role;
ALTER TABLE public.au_keepsake_previews ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_read ON public.au_keepsake_previews FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX au_keepsake_previews_ip_created_idx ON public.au_keepsake_previews (ip_hash, created_at desc);
CREATE INDEX au_keepsake_previews_user_created_idx ON public.au_keepsake_previews (user_id, created_at desc) WHERE user_id IS NOT NULL;

CREATE TABLE public.au_keepsake_email_optins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 preview_id uuid NOT NULL REFERENCES public.au_keepsake_previews(id) ON DELETE CASCADE,
 email text NOT NULL,
 token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
 ip_hash text NOT NULL,
 user_id uuid,
 sent_at timestamptz,
 reminder_due_at timestamptz NOT NULL,
 reminder_sent_at timestamptz,
 reminder_skipped_reason text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (preview_id, email)
);
GRANT SELECT ON public.au_keepsake_email_optins TO authenticated;
GRANT ALL ON public.au_keepsake_email_optins TO service_role;
ALTER TABLE public.au_keepsake_email_optins ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_read ON public.au_keepsake_email_optins FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX au_keepsake_email_optins_reminder_idx ON public.au_keepsake_email_optins (reminder_due_at) WHERE reminder_sent_at IS NULL AND reminder_skipped_reason IS NULL;
CREATE INDEX au_keepsake_email_optins_email_created_idx ON public.au_keepsake_email_optins (lower(email), created_at desc);

CREATE TABLE public.au_keepsake_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 preview_id uuid NOT NULL REFERENCES public.au_keepsake_previews(id),
 user_id uuid,
 customer_name text NOT NULL,
 customer_email text NOT NULL,
 customer_phone text NOT NULL DEFAULT '',
 shipping_address jsonb NOT NULL,
 items jsonb NOT NULL,
 frame_color text CHECK (frame_color IN ('black','white','oak')),
 design_path text NOT NULL CHECK (design_path IN ('upload','ai')),
 design_file_path text NOT NULL,
 preview_image_url text NOT NULL,
 sculpture_preview_id uuid REFERENCES public.originals_previews(id),
 sculpture_preview_url text,
 total_aud numeric NOT NULL CHECK (total_aud > 0),
 currency text NOT NULL DEFAULT 'AUD' CHECK (currency = 'AUD'),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','cancelled')),
 provider_order_id text UNIQUE,
 provider_payment_id text,
 approved_at timestamptz NOT NULL,
 dispatch_estimate date NOT NULL,
 paid_at timestamptz,
 keepsake_fulfillment_status text NOT NULL DEFAULT 'not_started' CHECK (keepsake_fulfillment_status IN ('not_started','ready','sent')),
 keepsake_sent_at timestamptz,
 sculpture_fulfillment_status text NOT NULL DEFAULT 'not_added' CHECK (sculpture_fulfillment_status IN ('not_added','awaiting_admin_approval','sent')),
 sculpture_sent_at timestamptz,
 tracking_number text,
 sculpture_tracking_number text,
 meta_tracking jsonb,
 meta_capi_sent_at timestamptz,
 confirmation_email_sent_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.au_keepsake_orders TO authenticated;
GRANT ALL ON public.au_keepsake_orders TO service_role;
ALTER TABLE public.au_keepsake_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_read ON public.au_keepsake_orders FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY admin_update ON public.au_keepsake_orders FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX au_keepsake_orders_created_idx ON public.au_keepsake_orders (created_at desc);
CREATE INDEX au_keepsake_orders_preview_idx ON public.au_keepsake_orders (preview_id);
CREATE INDEX au_keepsake_orders_user_created_idx ON public.au_keepsake_orders (user_id, created_at desc) WHERE user_id IS NOT NULL;
CREATE INDEX au_keepsake_orders_provider_idx ON public.au_keepsake_orders (provider_order_id) WHERE provider_order_id IS NOT NULL;