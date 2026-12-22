-- Run before enabling checkout. This migration never removes purchases.
-- Preflight if it stops:
-- SELECT user_id, array_agg(stripe_subscription_id) FROM public.subscriptions
-- GROUP BY user_id HAVING count(*) > 1;
-- Reconcile duplicates with Stripe, preserving the history separately and
-- keeping the current subscription per user. Do not select by delivery order.
BEGIN;
DO $$
BEGIN
  IF EXISTS (
    SELECT user_id FROM public.subscriptions GROUP BY user_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Reconcile duplicate subscriptions per user before applying 0037';
  END IF;
END $$;

-- Existing service upserts on user_id. Migration 0004 only provided a
-- non-unique index on that column.
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_one_per_user
  ON public.subscriptions(user_id);

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('active', 'trialing', 'past_due', 'canceled', 'inactive',
                    'unpaid', 'incomplete', 'incomplete_expired', 'paused'));

-- Repair only missing, unambiguous links. If a user has several customers,
-- review their invoices and subscriptions in Stripe before linking manually.
WITH links AS (
  SELECT id AS user_id, stripe_customer_id AS customer FROM public.profiles
  UNION SELECT user_id, stripe_customer_id FROM public.subscriptions
  UNION SELECT user_id, stripe_customer_id FROM public.one_time_purchases
), candidates AS (
  SELECT user_id, customer,
         count(*) OVER (PARTITION BY user_id) AS per_user,
         count(*) OVER (PARTITION BY customer) AS per_customer
  FROM links WHERE customer IS NOT NULL AND customer <> ''
)
UPDATE public.profiles p
SET stripe_customer_id = c.customer
FROM candidates c
WHERE p.id = c.user_id AND p.stripe_customer_id IS NULL
  AND c.per_user = 1 AND c.per_customer = 1;
COMMIT;
