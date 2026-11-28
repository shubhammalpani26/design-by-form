import * as React from 'npm:react@18.3.1';
import { Html, Head, Preview, Body, Container, Heading, Text, Link } from 'npm:@react-email/components@0.0.22';
import type { TemplateEntry } from './registry.ts';

interface Props { missing?: string[]; paused?: boolean; stalled?: boolean; overdue?: number; lastPublished?: string | null; }
const Email = ({ missing = [], paused, stalled, overdue, lastPublished }: Props) => (
  <Html><Head /><Preview>Nyzora’s daily social posts need attention</Preview><Body><Container>
    <Heading>Social posting needs attention</Heading>
    <Text>Daily posting is set to one post per day on Instagram, mirrored to Facebook.</Text>
    {paused ? <Text>Publishing is paused. Check the posting connection and pause reason.</Text> : null}
    {stalled ? <Text>No Instagram post has been recorded in the last 36 hours. Last recorded post: {lastPublished ?? 'none'}.</Text> : null}
    {overdue ? <Text>{overdue} ready post(s) are more than three hours late.</Text> : null}
    {missing.length ? <Text>Ready media is missing for: {missing.join(', ')}. Add finished photos or Reels before these daily slots.</Text> : null}
    <Text>No new creatives are generated automatically and no advertising settings have changed.</Text>
    <Link href="https://nyzora.ai/admin?tab=social">Open Social posting</Link>
  </Container></Body></Html>
);
export const template: TemplateEntry = { component: Email, subject: 'Nyzora — daily social posting needs attention',
  displayName: 'Social queue alert', to: 'contact@nyzora.ai',
  previewData: { missing: ['2026-11-29'], stalled: true, overdue: 0, lastPublished: '2026-11-19' } };