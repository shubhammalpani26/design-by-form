import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendAppEmail } from './appEmail.ts';
import { socialQueueHealth, type QueuePost } from './socialQueueHealth.ts';

/** Read-only watchdog on the existing health timer; never generates or publishes. */
export async function watchSocialQueue() {
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  const now = new Date();
  const [queue, last, state] = await Promise.all([
    admin.from('social_scheduled_posts').select('scheduled_at,status,image_url,engineering_status,slot_type,media_urls')
      .in('status', ['ready', 'publishing']).order('scheduled_at', { ascending: true }).limit(1000),
    admin.from('social_scheduled_posts').select('published_at').eq('status', 'published')
      .order('published_at', { ascending: false }).limit(1).maybeSingle(),
    admin.from('social_scheduler_state').select('paused').eq('id', 'default').maybeSingle(),
  ]);
  if (queue.error || last.error || state.error) throw new Error('Social queue health read failed');
  const health = socialQueueHealth((queue.data ?? []) as QueuePost[], last.data?.published_at ?? null, state.data?.paused === true, now);
  if (!health.alert) return { ...health, alerted: false };
  const day = now.toISOString().slice(0, 10);
  const recent = await admin.from('email_send_log').select('id').eq('template_name', 'social-queue-alert')
    .eq('status', 'sent').gte('created_at', `${day}T00:00:00Z`).limit(1);
  if (recent.error) throw new Error('Social alert history read failed');
  if (recent.data?.length) return { ...health, alerted: false, reason: 'daily cooldown' };
  const result = await sendAppEmail('social-queue-alert', 'contact@nyzora.ai', {
    idempotencyKey: `social-queue-alert-${day}`,
    templateData: { ...health, lastPublished: last.data?.published_at ?? null },
  });
  return { ...health, alerted: result.sent, sendResult: result };
}