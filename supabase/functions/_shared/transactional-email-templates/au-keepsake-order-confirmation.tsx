import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Hr, Html, Img, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { formatAuDate, formatAud } from '../auKeepsake.ts'

interface Item { name: string; detail?: string; quantity: number; amountAud: number }
interface Props { orderId: string; previewImageUrl: string; items: Item[]; totalAud: number; dispatchEstimate: string; sculptureAdded: boolean }
const safe = (value: unknown) => typeof value === 'string' && value.startsWith('https://') ? value : ''

const Email = (props: Props) => <Html lang="en-AU"><Head /><Preview>Your Australia keepsake pre-order is confirmed.</Preview>
  <Body style={main}><Container style={container}><Text style={eyebrow}>NYZORA · AUSTRALIA</Text><Heading style={h1}>Your pre-order is confirmed</Heading>
    {safe(props.previewImageUrl) ? <Img src={safe(props.previewImageUrl)} alt="Your approved keepsake design" style={hero} /> : null}
    <Text style={body}>This is a pre-order for the design you approved. Your keepsake dispatch estimate is <strong>{formatAuDate(props.dispatchEstimate)}</strong>. We will email tracking when it is sent.</Text>
    {props.items.map((item, index) => <Section key={index} style={itemBox}><Text style={itemTitle}>{item.name} × {item.quantity}</Text>{item.detail ? <Text style={itemMeta}>{item.detail}</Text> : null}<Text style={itemMeta}>{formatAud(item.amountAud)}</Text></Section>)}
    <Text style={totalLine}>Total paid: {formatAud(props.totalAud)} AUD</Text>
    {props.sculptureAdded ? <Text style={body}>Sculpture: made in the USA and shipped separately. Its dispatch timing is separate from the 7-working-day keepsake promise; we will send its own tracking.</Text> : null}
    <Hr style={hr} /><Text style={muted}>Order ID: {props.orderId}</Text><Text style={muted}>Questions about this pre-order? Reply or write to contact@nyzora.ai with your order ID.</Text>
  </Container></Body></Html>

export const template = {
  component: Email,
  subject: 'Your Nyzora Australia pre-order is confirmed',
  displayName: 'AU keepsake order confirmation',
  previewData: { orderId: '8f2c1a90-1111-2222-3333-444455556666', previewImageUrl: 'https://nyzora.ai/og-default.png', items: [{ name: 'Framed print', detail: '30×40 cm · Black frame', quantity: 1, amountAud: 89 }], totalAud: 89, dispatchEstimate: '2026-12-16', sculptureAdded: false },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }
const container = { maxWidth: '520px', margin: '0 auto', padding: '24px' }
const eyebrow = { fontSize: '11px', letterSpacing: '.25em', color: '#6f675e' }
const h1 = { fontSize: '25px', fontWeight: 600, margin: '8px 0 16px', color: '#1f1c19' }
const hero = { width: '100%', borderRadius: '8px', marginBottom: '16px', border: '1px solid #e4ddd2' }
const body = { lineHeight: '1.6', color: '#444444', fontSize: '15px' }
const itemBox = { borderTop: '1px solid #e4ddd2', paddingTop: '14px', marginBottom: '8px' }
const itemTitle = { fontSize: '16px', fontWeight: 600, color: '#1f1c19', margin: '0 0 4px' }
const itemMeta = { fontSize: '14px', color: '#6f675e', margin: '0 0 2px' }
const totalLine = { fontSize: '16px', fontWeight: 600, color: '#1f1c19', borderTop: '1px solid #e4ddd2', paddingTop: '12px' }
const hr = { borderColor: '#e4ddd2', margin: '24px 0' }
const muted = { fontSize: '12px', color: '#6f675e', lineHeight: '1.5' }
