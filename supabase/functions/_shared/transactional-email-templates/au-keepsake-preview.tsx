import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Img, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props { petName?: string; previewUrl?: string; link?: string; reminder?: boolean }
const clean = (value: unknown) => typeof value === 'string'
  ? value.replace(/[<>\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 40)
  : ''
const safe = (value: unknown) => typeof value === 'string' && value.startsWith('https://') ? value : ''

const Email = (props: Props) => {
  const name = clean(props.petName)
  const title = name ? `${name}'s keepsake preview` : 'Your keepsake preview'
  const image = safe(props.previewUrl)
  const link = safe(props.link)
  return <Html lang="en-AU"><Head /><Preview>{props.reminder ? 'Your saved design is here whenever you are ready.' : 'Your approved-design preview, saved for you.'}</Preview>
    <Body style={main}><Container style={container}><Text style={eyebrow}>NYZORA · AUSTRALIA</Text>
      <Heading style={h1}>{props.reminder ? 'Still thinking it over?' : title}</Heading>
      {image ? <Img src={image} alt={title} style={hero} /> : null}
      <Text style={body}>{props.reminder
        ? 'Your keepsake design is still saved. Open it to choose a framed print or photo mug and check out in Australian dollars.'
        : 'Your design is saved for 48 hours. Open your private link to see your keepsakes and check out in Australian dollars.'}</Text>
      {link ? <Section style={{ margin: '20px 0' }}><Button href={link} style={button}>Open my saved design</Button></Section> : null}
      <Text style={body}>Framed 30×40 cm print A$89 · Photo mug A$34.95. Keepsakes are made in Australia and ship within 7 working days from design approval.</Text>
      <Hr style={hr} /><Text style={muted}>{props.reminder
        ? 'This is your one reminder, as requested. Your private link works for 48 hours from when you saved the design.'
        : 'You asked to save this preview. We will send one gentle reminder tomorrow, and nothing else.'} Questions? Reply or write to contact@nyzora.ai.</Text>
    </Container></Body></Html>
}

const makeTemplate = (reminder: boolean): TemplateEntry => ({
  component: (props: Props) => <Email {...props} reminder={reminder} />,
  subject: (data: Record<string, any>) => {
    const name = clean(data.petName)
    return reminder ? `${name ? `${name}'s` : 'Your'} keepsake preview is saved` : `${name ? `${name}'s` : 'Your'} keepsake preview, saved for you`
  },
  displayName: reminder ? 'AU keepsake preview reminder' : 'AU keepsake preview saved',
  previewData: { petName: 'Cavoodle', previewUrl: 'https://nyzora.ai/og-default.png', link: 'https://nyzora.ai/au/pet-keepsakes?saved=example' },
})
export const savedTemplate = makeTemplate(false)
export const reminderTemplate = makeTemplate(true)

const main = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }
const container = { maxWidth: '520px', margin: '0 auto', padding: '24px' }
const eyebrow = { fontSize: '11px', letterSpacing: '.25em', color: '#6f675e' }
const h1 = { fontSize: '25px', fontWeight: 600, margin: '8px 0 16px', color: '#1f1c19' }
const hero = { width: '100%', borderRadius: '8px', marginBottom: '16px', border: '1px solid #e4ddd2' }
const body = { lineHeight: '1.6', color: '#444444', fontSize: '15px' }
const button = { backgroundColor: '#2f5d50', color: '#ffffff', padding: '13px 22px', fontSize: '13px', textDecoration: 'none', borderRadius: '24px' }
const hr = { borderColor: '#e4ddd2', margin: '24px 0' }
const muted = { fontSize: '12px', color: '#6f675e', lineHeight: '1.5' }
