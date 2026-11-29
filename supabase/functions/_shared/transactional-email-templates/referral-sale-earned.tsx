import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Section, Text, Hr } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  partnerName?: string
  codes?: string
  rates?: string
  orderPaidUsd?: number
  orderEarnedUsd?: number
  monthLabel?: string
  monthEarnedUsd?: number
  monthOrders?: number
  monthPendingUsd?: number
  monthDeliveredUsd?: number
  netPayableUsd?: number
  adjustmentUsd?: number
}
const usd = (n = 0) => `$${Number(n).toFixed(2)}`
const Email = (p: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your code earned {usd(p.orderEarnedUsd)} — {usd(p.monthEarnedUsd)} earned this month.</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>NYZORA · PARTNER UPDATE</Text>
        <Heading style={heading}>Your code brought in an order</Heading>
        <Text style={body}>Hi {p.partnerName || 'there'}, a customer has paid for an order using {p.codes || 'your referral code'}.</Text>
        <Section style={summary}>
          <Text style={body}>Customer paid: {usd(p.orderPaidUsd)}<br />Your share ({p.rates || 'partner commission'}): <strong>{usd(p.orderEarnedUsd)}</strong></Text>
        </Section>
        <Heading as="h2" style={subheading}>{p.monthLabel || 'This month'} so far</Heading>
        <Text style={body}>Paid referral orders: {p.monthOrders ?? 0}<br />Total commission earned: <strong>{usd(p.monthEarnedUsd)}</strong><br />Awaiting delivery: {usd(p.monthPendingUsd)}<br />Already delivered: {usd(p.monthDeliveredUsd)}</Text>
        <Hr style={rule} />
        <Text style={body}>Net payable from completed months: <strong>{usd(p.netPayableUsd)}</strong></Text>
        {(p.adjustmentUsd ?? 0) < 0 ? <Text style={note}>Adjustment carried forward: {usd(p.adjustmentUsd)}</Text> : null}
        <Text style={note}>Amounts are in USD. Commission is based on the amount paid after discounts. Current-month earnings are not yet payable: orders must be delivered and the month completed. Payments are settled manually; this email does not confirm a payout. Cancelled or refunded orders are removed from earnings.</Text>
        <Text style={note}>Questions? Email contact@nyzora.ai.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'You earned commission on a new Nyzora order',
  displayName: 'Partner sale and month-to-date earnings',
  previewData: { partnerName: 'Alex', codes: 'PAWS5', rates: '20%', orderPaidUsd: 56.05, orderEarnedUsd: 11.21, monthLabel: 'November 2026', monthEarnedUsd: 37.62, monthOrders: 3, monthPendingUsd: 11.21, monthDeliveredUsd: 26.41, netPayableUsd: 18.50 },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }
const container = { maxWidth: '520px', margin: '0 auto', padding: '28px 24px' }
const brand = { color: '#888888', fontSize: '11px' }
const heading = { color: '#111111', fontSize: '24px', fontWeight: 600 }
const subheading = { color: '#111111', fontSize: '18px', fontWeight: 600 }
const body = { color: '#444444', fontSize: '15px', lineHeight: '1.7' }
const note = { color: '#666666', fontSize: '12px', lineHeight: '1.6' }
const summary = { borderTop: '1px solid #eeeeee', borderBottom: '1px solid #eeeeee' }
const rule = { borderColor: '#eeeeee', margin: '24px 0' }