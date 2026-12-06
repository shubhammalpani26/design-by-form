import type * as React from 'npm:react@18.3.1'
import { template as originalsOrderConfirmation } from './originals-order-confirmation.tsx'
import { template as originalsOrderShipped } from './originals-order-shipped.tsx'
import { template as originalsReviewRequest } from './originals-review-request.tsx'
import { template as fulfillmentFailed } from './fulfillment-failed.tsx'
import { template as contactFormSubmission } from './contact-form-submission.tsx'
import { template as partnerRefundRequest } from './partner-refund-request.tsx'
import { template as manufacturingOrderPlaced } from './manufacturing-order-placed.tsx'
import { template as orderHeldForReview } from './order-held-for-review.tsx'
import { template as partnerOrderCancelled } from './partner-order-cancelled.tsx'
import { template as orderWatchDigest } from './order-watch-digest.tsx'
import { template as generationFailing } from './generation-failing.tsx'
import { template as originalsPreviewSaved } from './originals-preview-saved.tsx'
import { template as originalsPreviewReminder } from './originals-preview-reminder.tsx'
import { template as socialQueueAlert } from './social-queue-alert.tsx'
import { template as referralSaleEarned } from './referral-sale-earned.tsx'
import { savedTemplate as auKeepsakePreviewSaved, reminderTemplate as auKeepsakePreviewReminder } from './au-keepsake-preview.tsx'
import { template as auKeepsakeOrderConfirmation } from './au-keepsake-order-confirmation.tsx'

export interface TemplateEntry {
  component: (props: any) => React.ReactElement
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  to?: string
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  'originals-order-confirmation': originalsOrderConfirmation,
  'originals-order-shipped': originalsOrderShipped,
  'originals-review-request': originalsReviewRequest,
  'fulfillment-failed': fulfillmentFailed,
  'contact-form-submission': contactFormSubmission,
  'partner-refund-request': partnerRefundRequest,
  'manufacturing-order-placed': manufacturingOrderPlaced,
  'order-held-for-review': orderHeldForReview,
  'partner-order-cancelled': partnerOrderCancelled,
  'order-watch-digest': orderWatchDigest,
  'generation-failing': generationFailing,
  'originals-preview-saved': originalsPreviewSaved,
  'originals-preview-reminder': originalsPreviewReminder,
  'social-queue-alert': socialQueueAlert,
  'referral-sale-earned': referralSaleEarned,
  'au-keepsake-preview-saved': auKeepsakePreviewSaved,
  'au-keepsake-preview-reminder': auKeepsakePreviewReminder,
  'au-keepsake-order-confirmation': auKeepsakeOrderConfirmation,
}
