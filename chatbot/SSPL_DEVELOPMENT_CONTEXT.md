	# SSPL Digital Commerce Platform — AI Agent Development Context

> Source: `Super Scent Pvt. Ltd. · Digital Commerce Platform Proposal · Confidential · July 2026`
> Reference: `SSPL_New_Website_Custom_Digital_Commerce`
> Purpose: Single source of truth for any AI coding agent working on this project.
> Stats: 4 Phases · 9 Platforms · 221+ Features
> Client: Super Scent Pvt. Ltd. (SSPL)

## 0. How to use this file

- This is a **custom build, 100% custom code**. No Shopify, WooCommerce, templates, or off-the-shelf e-commerce.
- Every phase is a **standalone go-live**. Do not break earlier phases when adding later phases.
- If information conflicts (e.g. timelines), both values are preserved below with labels `scope_overview` vs `delivery_timeline`.
- Pricing table in source PDF was blank/redacted. Do not invent prices.
- No 2D/3D preview in Phase 4 — explicitly deferred. Do not implement it.

## 1. Project facts

- **What:** Complete digital commerce + brand personalisation ecosystem, not just a website.
- **Audiences (4):**
  1. `retail_consumer` — B2C D2C buyer
  2. `corporate_b2b` — B2B bulk / branding buyer
  3. `dealer_distributor` — partner network
  4. `internal_ops` — SSPL admin / operations team
- **Goals:**
  - Phase 1: corporate credibility + SEO presence
  - Phase 2: D2C retail + corporate bulk ordering online
  - Phase 3: dealer/distributor ecosystem digitally
  - Phase 4: configure / brand / order customised fragrance products

## 2. Platforms (9 total)

1. `corporate_website_public` — Phase 1
2. `b2c_storefront` — Phase 2A
3. `b2b_ordering_portal` — Phase 2B
4. `ecommerce_b2b_admin` — Phase 2B shared admin
5. `dealer_distributor_portal` — Phase 3A
6. `corporate_dashboard` — Phase 3B, reuses B2B credentials
7. `phase3_admin_panel` — Phase 3B management
8. `customization_customer` — Phase 4 customer configurator
9. `customization_admin` — Phase 4 admin

## 3. Phase-by-phase scope

### Phase 1 — Corporate Informative Website — ~55 features

- `scope_overview_timeline`: Month 1, Week 1-3
- `delivery_timeline`: Design Wk 1-3 → Development Wk 3-7 → Content, SEO & QA Wk 7-8 → Go-live
- `ui_constraint`: 100% custom UI, no templates.
- `pages`: 12 page types.

Modules:

- **homepage:** animated hero banners (CMS-managed), company intro, industry solutions highlights, product carousel, corporate branding section, manufacturing showcase, testimonials slider, multiple CTA blocks, global footer
- **about_us:** company profile, vision & mission, manufacturing process walkthrough, certifications display, quality assurance page
- **industry_solutions (14 pages, each with messaging + use cases + lead CTA):**
  1. Automobile Dealers
  2. Hotels
  3. Hospitals
  4. Educational Institutions
  5. Restaurants
  6. Real Estate
  7. Political Campaigns
  8. Religious Orgs
  9. FMCG
  10. Luxury Brands
  11. Influencers
  12. Event Companies
  13. Corporate Gifting
  14. NGOs
- **products_fragrances:**
  - display-only catalogue, 6 categories
  - individual product pages with `Enquire Now` CTA (no cart in Phase 1)
  - fragrance showcase: 9 collections with fragrance profile pages
- **corporate_gifting:** landing page for bulk/branded gifting; sub-sections: Employee Kits, Dealer Gifts, Festive Hampers, Client Gifts, Promotional Campaigns
- **gallery_blog:** galleries for product, manufacturing, packaging, events, branding samples; full SEO blog with categories, tags, author, admin CMS
- **lead_generation:**
  - 4 forms: General, Bulk, Dealer, Corporate
  - lead storage in admin + email/WhatsApp notifications
  - WhatsApp click-to-chat floating button
- **cms_seo:** dynamic CMS for all pages, menu management, media library, per-page SEO meta, XML sitemap, robots.txt, GA4 integration, cookie consent banner

### Phase 2 — B2C E-commerce + B2B Ordering Portal + Admin — ~106 features

- `scope_overview_timeline`: Month 1-2
- `delivery_split`:
  - 2A B2C E-commerce: Month 1-2, Week 3-6
  - 2B B2B Portal + Admin: Month 2, Week 5-8

#### B2C Auth
- OTP-based registration/login, email/mobile verification, social login Google/Facebook, forgot password, session management

#### B2C Catalogue
- category/sub-category browsing, PLP with filters, sorting, pagination, PDP with image gallery/zoom, variants (fragrance, size, pack), real-time stock status

#### B2C Cart & Checkout
- add to cart, mini cart, multi-step: Cart → Address → Shipping → Payment → Confirmation, address management, coupon codes

#### B2C Payments & Orders
- Razorpay: UPI, card, net banking, wallets; COD option
- order tracking state machine: `Placed → Processing → Shipped → Delivered`
- GST invoice download, returns & refund workflow

#### B2C Promotions
- coupon engine (% or flat, usage limits, validity), gift pack bundling, review & rating system with moderation

#### B2B Ordering Portal
- corporate registration with GST verification, admin approval before activation, custom pricing display post-login, MOQ enforcement
- bulk ordering interface grid/spreadsheet style, quotation request + status tracking, purchase history, GST invoices

#### Admin — Products
- full CRUD products, categories, variants, bulk CSV/Excel import, inventory per SKU, pricing & discount config

#### Admin — Orders
- consolidated B2C+B2B order management, status updates with tracking entry, cancel/refund processing, invoice/packing slip generation, export to Excel

#### Admin — Operations
- customer list + corporate account approval, shipping zones & rates, GST/tax config
- RBAC roles: Super Admin, Catalogue Manager, Order Manager, Support
- audit logs

### Phase 3 — Dealer & Distributor + Corporate Dashboard — ~38 features

- `scope_overview_timeline`: Weeks 21-28
- `delivery_split`:
  - 3A Dealer & Distributor Portal: Month 2-3, Week 7-10
  - 3B Corporate Dashboard + Phase 3 Admin: Month 3, Week 9-12

#### Dealer & Distributor Portal
- self-service registration + document KYC upload, admin approval workflow, personalized dashboards with performance metrics, territory allocation (no channel overlap), order placement + tracking, inventory visibility, commission management + statements, sales reports, support ticket management, marketing material + training document downloads

#### Corporate Dashboard
- secure login reusing B2B credentials, company profile management, artwork upload (logo/files) with format validation, brand asset library, branding order history + tracking, invoice downloads, support ticket management, communication history per order

#### Phase 3 Admin Panel
- dealer + distributor management (view/edit/deactivate), corporate account oversight, centralized approvals queue, territory management + partner mapping, consolidated cross-portal reporting, commission payout tracking, marketing content management, notification management by partner segment

### Phase 4 — Product Customization Platform — ~22 features

- `timeline`: Month 3, Week 10-13
- `explicit_exclusion`: no 2D/3D preview

#### Customer Configurator — ordered steps
1. Choose product shape
2. Select material
3. Choose size
4. Select fragrance (from existing catalogue)
5. Choose packaging
6. Upload logo/artwork
7. Choose branding style
8. Set quantity
9. Add special instructions
- live configuration summary, save as draft, submit as quote request or general enquiry, My saved configurations list

#### Phase 4 Admin
- filterable customization request list
- lifecycle: `Received → Under Review → Quoted → Approved → Rejected → Completed`
- artwork download for production review, in-platform communication thread per request, quote creation and dispatch, configuration template library for recurring requests

## 4. Technology stack & architecture

| Layer | Technology | Rationale / Notes for agents |
|---|---|---|
| Frontend | React.js / Next.js | SSR required for SEO (critical Phase 1); component architecture must scale across all 9 platforms |
| Backend / API | Node.js + Express OR Laravel (PHP) — undecided | RESTful API; single backend serving website, B2C, B2B, dealer portal, corporate dashboard, admins. Agent: do not create separate backends per portal |
| Database | MySQL / PostgreSQL + Redis — undecided RDBMS | Relational DB for orders, products, users, commissions; Redis for session + caching |
| Payment | Razorpay | UPI, cards, netbanking, wallets; GST-invoice ready; COD logic at backend |
| File Storage | AWS S3 | Product images, artwork uploads Phase 4, certificates, marketing materials; secure, scalable, CDN-backed |
| Email/SMS/WhatsApp | AWS SES + MSG91 / Twilio | OTP, order updates, lead notifications; WhatsApp Business API for enquiry alerts |
| Search | Elasticsearch / Typesense | Fast typo-tolerant product + fragrance search, Phase 2+ |
| Admin Panels | React.js custom | Unified RBAC architecture shared Phase 2 + Phase 3 |
| Hosting | AWS / DigitalOcean cloud | Auto-scalable; staging + production; daily backups; CDN |
| Security | SSL + OWASP + CAPTCHA | HTTPS, input sanitization, bot protection, RBAC, audit logs on all admin surfaces |
| Analytics | GA4 + Search Console | Conversion tracking; goal events on all lead forms; monthly reporting dashboard |
| Future hooks | API-first | Must allow ERP/CRM (Tally, SAP), shipping aggregator (Shiprocket), mobile app (Android/iOS) without rebuild |

Key constraint: full code ownership, no recurring platform licensing fees.

## 5. Data entities (inferred, implement in schema)

- `user`: retail, corporate, dealer, distributor, admin; fields: auth (OTP/social), verification, territory_id, approval_status
- `corporate_account`: GST number, verification_status, approval_status, custom_pricing_tier, MOQ rules
- `product`, `category`, `variant` (fragrance, size, pack), `sku_inventory`
- `fragrance_collection` (9), `fragrance_profile`
- `order` (B2C+B2B+dealer): status, tracking_id, invoice, packing_slip
- `quotation`: request, status tracking, custom pricing
- `coupon`: type %/flat, limits, validity
- `review`: rating, moderation_status
- `lead`: type General/Bulk/Dealer/Corporate, notifications sent
- `dealer_distributor`: KYC docs, territory, commission, performance metrics
- `territory`: mapping, no-overlap rule
- `commission_statement`, `payout`
- `support_ticket`, `communication_thread`
- `brand_asset`, `artwork_upload`
- `customization_request`: shape, material, size, fragrance_id, packaging, artwork, branding_style, quantity, instructions, draft/saved, lifecycle status
- `content`: pages, blog post, gallery, testimonial, menu, media
- `shipping_zone`, `tax_rule`, `audit_log`, `role`

## 6. User roles & RBAC

- `super_admin`: full access
- `catalogue_manager`: products, categories, variants, CMS, blog
- `order_manager`: orders, quotations, customization requests, commissions
- `support`: leads, tickets, communication threads, reviews moderation
- All admin actions must write `audit_log`.

## 7. Workflows / state machines

- **B2C order:** Placed → Processing → Shipped → Delivered + Cancel/Refund branches
- **B2B onboarding:** Register + GST → Admin approval → Active → Custom pricing visible → Bulk order / Quotation
- **Dealer onboarding:** Register + KYC upload → Admin approval → Territory assign → Active
- **Customization:** Received → Under Review → Quoted → Approved/Rejected → Completed; with per-request communication thread

## 8. Delivery timeline (3 months, parallel tracks, staggered go-live)

- Phase 1 Corporate Website: Design Wk1-3 → Dev Wk3-7 → Content/SEO/QA Wk7-8 → Go-live end Month 1
- Phase 2A B2C: Wk3-6 → QA → Launch Month 2
- Phase 2B B2B + Admin: Wk5-8 → QA → Launch Month 2
- Phase 3A Dealer Portal: Wk7-10 → QA → Launch
- Phase 3B Corporate Dashboard + Phase3 Admin: Wk9-12 → QA → Launch
- Phase 4 Customization: Wk10-13 → QA → Launch end Month 3
- Strategy: SSPL gets working product each month, full platform live end Month 3.

## 9. Commercial & support (for context, not implementation)

- Currency INR, per-phase invoicing independent.
- Payment per phase: 30% advance → 30% mid-phase (staging/design approval) → 40% completion/go-live. +18% GST.
- Excluded (do not assume free): Razorpay fees, SMS gateway, WhatsApp Business API, GST validation API, domain, hosting/storage monthly, SSL, future ERP/CRM/shipping integrations, content creation (client provides copy/photography/descriptions).
- 3 months complimentary post-launch support per phase: bug fixes, minor adjustments, technical queries. AMC separate.

## 10. Deliverables per phase (definition of done)

- [ ] complete source code via Git, SSPL owns fully
- [ ] staging + production deployed and tested
- [ ] DB schema + seed data (product, fragrance, config)
- [ ] admin panel with RBAC
- [ ] REST API docs per phase, future-ready mobile/integration
- [ ] SEO: GA4, Search Console, XML sitemap, schema markup, Core Web Vitals from Phase 1
- [ ] CMS training for SSPL team
- [ ] technical docs: architecture, deployment guide, handover
- [ ] 3 months post-launch support

## 11. Inputs required to begin (blockers)

- brand assets: logo SVG/PNG, colours, typography
- product + fragrance catalogue: SKUs, names, categories, pricing (rough list ok Phase 1)
- photography: product, manufacturing, team
- industry page content: messaging + use cases for 14 pages
- Razorpay account access at dev stage Phase 2
- domain + hosting access / provider preference
- dealer/distributor list + commission structure Phase 3
- customization master list: shapes, materials, sizes, fragrances, branding styles Phase 4

## 12. Agent implementation rules

1. API-first: single REST backend for all 9 platforms.
2. SSR for public/SEO pages; CSR allowed for portals/admins.
3. Reuse B2B auth for Corporate Dashboard — do not duplicate user tables.
4. Enforce MOQ server-side for B2B; custom pricing only post-login post-approval.
5. Territory no-overlap validation server-side.
6. File validation for artwork/logo uploads (type/size) + S3 storage.
7. GST invoice generation for B2C/B2B/dealer orders.
8. Audit logs + RBAC checks on every admin endpoint.
9. Notifications: email/SMS on OTP, order updates, leads; WhatsApp for enquiries.
10. Do not implement 2D/3D preview.
11. SEO defaults from Phase 1 onward: meta, sitemap, robots, GA4, cookie consent, schema, Core Web Vitals.

## 13. Glossary

- SSPL = Super Scent Pvt. Ltd.
- PLP = Product Listing Page, PDP = Product Detail Page
- MOQ = Minimum Order Quantity
- KYC = Know Your Customer docs
- RBAC = Role-Based Access Control
- SKU = Stock Keeping Unit
- D2C = Direct to Consumer
