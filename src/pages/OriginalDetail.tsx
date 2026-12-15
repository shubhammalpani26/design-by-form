import { OfferPrice } from "@/components/originals/OfferPrice";
import { salePrice } from "@/lib/originalsOffers";
import { HOLIDAY_OFFER, holidayOffUsd } from "@/lib/originalsOffers";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { SEOHead } from "@/components/SEOHead";
import { JsonLd } from "@/components/JsonLd";
import { ArrowLeft, Camera, ShieldCheck, Truck, Factory } from "lucide-react";
import { getSku, MAX_ENVELOPE_MM } from "@/data/originalsSkus";
import { YouMayAlsoLike } from "@/components/YouMayAlsoLike";
import { PhotoToPieceFlow, type PhotoToPieceFlowHandle } from "@/components/originals/PhotoToPieceFlow";
import { MadeToOrderPolicy } from "@/components/originals/MadeToOrderPolicy";
import { FounderNote } from "@/components/originals/FounderNote";
import { ReviewsSection } from "@/components/originals/ReviewsSection";
import { BuyerPhotoStrip } from "@/components/originals/BuyerPhotoStrip";
import { RealPiecesGallery } from "@/components/originals/RealPiecesGallery";
import { PartnerVideo } from "@/components/originals/PartnerVideo";
import { getVariant, trackExperiment } from "@/lib/experiments";
import { shippingPromise } from "@/lib/shipBy";
import nyraPhoto from "@/assets/nyra-source-photo.jpeg.asset.json";
import nalaaPhoto from "@/assets/pet-action-photo.jpeg.asset.json";


const OriginalDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const sku = getSku(slug);
  const flowRef = useRef<PhotoToPieceFlowHandle>(null);
  const [hasPhoto, setHasPhoto] = useState(false);

  if (!sku) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-24 text-center">
          <h1 className="text-2xl font-light">That Original doesn't exist.</h1>
          <Button className="mt-6 rounded-none" onClick={() => navigate("/")}>Back to the collection</Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={sku.seo?.title ?? `${sku.name} — Personalized Piece | Nyzora Originals`}
        description={
          sku.seo?.description ??
          `${sku.tagline} Made to order in the USA and shipped in 7–8 business days. $${sku.price}.`
        }
        keywords={sku.seo?.keywords}
        type="product"
      />
      <JsonLd
        id={`original-${sku.slug}`}
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: sku.name,
          description: sku.description,
          brand: { "@type": "Brand", name: "Nyzora Originals" },
          offers: {
            "@type": "Offer",
            price: sku.price,
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
        }}
      />
      <Header />

      <div className="container mx-auto px-4 py-4 md:py-8">
        <Link to="/" className="inline-flex items-center text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
          <ArrowLeft className="mr-2 h-3 w-3" /> Collection
        </Link>
      </div>

      <div className="container mx-auto px-4 pb-20 grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-16">
        <div>
          {sku.slug === "pet-silhouette-keepsake" || sku.slug === "pet-portrait-sculpture" ? (
            (() => {
              const isPortrait = sku.slug === "pet-portrait-sculpture";
              const sourceAsset = isPortrait ? nalaaPhoto : nyraPhoto;
              const sourceAlt = isPortrait ? "Original photograph of Nalaa the cat" : "Original photograph of Nyra the dog";
              const sourceLabel = isPortrait ? "Nalaa’s photo" : "Nyra’s photo";
              return (
            <figure>
              <div className="grid grid-cols-2 gap-px border border-border bg-border">
                <div className="min-w-0 bg-muted/20">
                  <div className="aspect-[3/2] sm:aspect-[3/4]">
                    <img src={`https://nyzora.ai${sourceAsset.url}`} alt={sourceAlt} width={672} height={1127} className="h-full w-full object-contain" />
                  </div>
                  <p className="border-t border-border bg-background px-2 py-2 text-center text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{sourceLabel}</p>
                </div>
                <div className="min-w-0 bg-muted/20">
                  <div className="aspect-[3/2] sm:aspect-[3/4]">
                    <img src={sku.image} alt={sku.imageAlt ?? `${sku.name} personalized piece`} width={1024} height={1280} className="h-full w-full object-contain" />
                  </div>
                  <p className="border-t border-border bg-background px-2 py-2 text-center text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Finished piece</p>
                </div>
              </div>
              <figcaption className="mt-2 text-xs text-muted-foreground">{isPortrait ? "Nalaa" : "Nyra"} and the finished sculpture. Yours begins with your own photo.</figcaption>
            </figure>
              );
            })()
          ) : (
            <div className="border border-border bg-muted/20">
              <img src={sku.image} alt={sku.imageAlt ?? `${sku.name} personalized piece`} width={1024} height={1280} className="w-full object-contain" />
            </div>
          )}
        </div>

        <div>
          <p className="hidden text-[11px] tracking-[0.3em] uppercase text-muted-foreground md:block">Nyzora Originals</p>
          <h1 className="text-2xl md:mt-3 md:text-4xl font-light tracking-tight">{sku.name}</h1>
          {sku.sizes.length > 1 ? (
            <div className="mt-2 md:mt-3">
              <ul aria-label="Sizes and prices" className="grid grid-cols-3 gap-px border border-border bg-border">
                {sku.sizes.map((s) => (
                  <li key={s.key} className="bg-background px-2.5 py-2">
                    <span className="block text-sm">{s.label}</span>
                    <span className="block text-[11px] text-muted-foreground">{s.size.replace(" tall", "")}</span>
                    <OfferPrice className="mt-0.5 block text-base" regular={s.price} price={salePrice(sku.slug, s.price)} />
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs uppercase tracking-[0.15em] text-muted-foreground">Free US shipping on every size</p>
            </div>
          ) : (
            <p className="mt-1 text-lg tabular-nums md:mt-2">
              <OfferPrice regular={sku.price} price={salePrice(sku.slug, sku.price)} />
              <span className="ml-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">Free US shipping</span>
            </p>
          )}
          {holidayOffUsd(sku.slug) > 0 && (
            <p className="mt-1 text-xs font-medium uppercase tracking-[0.15em] text-foreground">{HOLIDAY_OFFER.label}</p>
          )}
          {sku.photo && !hasPhoto && (
            <div className="mt-3">
              <Button
                size="lg"
                className="h-14 w-full rounded-none text-base"
                onClick={() => {
                  trackExperiment("render_progress", getVariant("render_progress"), "top_upload_tap", { skuSlug: sku.slug });
                  flowRef.current?.openPicker();
                }}
              >
                <Camera className="mr-2 h-5 w-5" /> Upload your pet's photo
              </Button>
              <p className="mt-1.5 text-center text-xs text-muted-foreground">
                Free preview in about a minute · no card needed
              </p>
            </div>
          )}
          <p className="mt-2 hidden text-xs text-muted-foreground md:block">
            Ordering more than one piece? Add each to your order — one payment, one shipment.
          </p>
          <div className="mt-4">
            <PhotoToPieceFlow ref={flowRef} sku={sku} onPhotoChange={setHasPhoto} />
          </div>

          <p className="mt-6 text-sm text-muted-foreground leading-relaxed">{sku.description}</p>

          <dl className="mt-10 border-t border-border divide-y divide-border text-sm">
            <div className="flex justify-between py-3">
              <dt className="text-muted-foreground">Build envelope</dt>
              <dd>Single part, max {MAX_ENVELOPE_MM} mm cube</dd>
            </div>
          </dl>

          <div className="mt-8 grid grid-cols-3 gap-4 text-[11px] tracking-[0.15em] uppercase text-muted-foreground">
            <div className="flex flex-col gap-2"><Factory className="h-4 w-4" /> Made in the USA</div>
            <div className="flex flex-col gap-2"><Truck className="h-4 w-4" /> {shippingPromise()}</div>
            <div className="flex flex-col gap-2"><ShieldCheck className="h-4 w-4" /> Remake if it's not right</div>
          </div>

          <MadeToOrderPolicy className="mt-8" isPet={!!sku.photo} />
        </div>
      </div>

      <section className="border-t border-border">
        <div className="container mx-auto px-4 py-14 space-y-14">
          <ReviewsSection />
          <BuyerPhotoStrip />
          {sku.photo && (
            <div className="grid gap-10 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-12">
              <PartnerVideo className="mx-auto w-full max-w-[15rem] md:mx-0" />
              <RealPiecesGallery />
            </div>
          )}
        </div>
      </section>


      <section className="border-t border-border">
        <div className="container mx-auto px-4 py-14">
          <FounderNote compact />
        </div>
      </section>

      <div className="border-t border-border pt-10">
        <YouMayAlsoLike giftSlug={sku.slug} />
      </div>

      <Footer />
    </div>
  );
};

export default OriginalDetail;
