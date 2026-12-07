-- Buyer personas and a corrected, repeatable Ganpati catalog.
-- Project registration/possession checked against UP-RERA. Unit pricing/specifications supplied by the platform owner.
-- Preserve existing SCO IDs and retire obsolete Oxford rows without breaking foreign keys.
alter table public.properties add column if not exists "bestFor" text[] not null default '{}';
alter table public.properties add column if not exists "bestForBadge" text;
alter table public.properties add column if not exists "bestForExplanation" text;
alter table public.properties add column if not exists "bestForTags" text[] generated always as ("bestFor") stored;
alter table public.properties alter column carpet_area type numeric(12,2) using carpet_area::numeric(12,2);

-- Keep historic listings editable even when they predate current catalog/photo limits.
-- New listings keep the current catalog and photo validation; changed photo sets must still contain 2–4 images.
create or replace function orenzaa_private.guard_property_media_and_publication()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  sale_price numeric;
  rent_price numeric;
  subtype_ok boolean;
begin
  if tg_op = 'INSERT' then
    if coalesce(cardinality(new.photos), 0) not between 2 and 4 then
      raise exception 'Listings require between 2 and 4 property photos';
    end if;
    if new.property_pillar not in ('residential', 'commercial', 'institutional', 'land') then
      raise exception 'Choose one of the four property pillars';
    end if;
    if new.listing_intent not in ('sale', 'rent') then
      raise exception 'Choose sale or rent/lease intent';
    end if;

    sale_price := coalesce(new.price_min, 0);
    rent_price := coalesce(new.monthly_rent, 0);
    subtype_ok := case new.property_pillar
      when 'residential' then new.property_subtype in ('3BHK Apartment', '4BHK Apartment', 'Penthouse', 'Independent Villa', 'Gated Estate')
      when 'commercial' then new.property_subtype in ('Corporate Office Floor', 'High-Street Retail Outlet', 'Showroom', 'Studio / Service Apartment', 'Business Suite', 'Office Space', 'Shop-Cum-Office')
      when 'land' then new.property_subtype in ('PDA / RERA Approved Township', 'Gated Commercial Enclave', 'Development Land')
      when 'institutional' then new.property_subtype in ('Warehouse', 'Logistics Park', 'Cold Storage')
      else false
    end;
    if not subtype_ok then raise exception 'Choose a valid property subtype'; end if;
    if new.listing_intent = 'sale' and sale_price < 5000000 then
      raise exception 'Sale listings must start at INR 50 lakhs';
    end if;
    if new.listing_intent = 'rent' and (new.property_pillar = 'land' or rent_price < 50000) then
      raise exception 'Rent listings must be at least INR 50,000 per month';
    end if;
  elsif new.photos is distinct from old.photos
      and coalesce(cardinality(new.photos), 0) not between 2 and 4 then
    raise exception 'Photo updates require between 2 and 4 property photos';
  end if;

  new.media_review_status := 'approved';
  new.media_reviewed_by := null;
  new.media_reviewed_at := null;
  return new;
end;
$$;


do $catalog$
begin
  perform pg_advisory_xact_lock(1266112026);
  update public.properties set "slug"='ganpati-capital-court-studio',"title"='Ganpati Capital Court – Studio / Service Apartment',"builder"='GIDCO / Lucknow Buildwell',"city"='Lucknow',"sector"='Pocket F, Vibhuti Khand',"locality"='Vibhuti Khand, Gomti Nagar',"price_min"=9600000,"price_max"=null,"super_area"=410,"carpet_area"=null,"status"='Under Construction',"rera_number"='UPRERAPRJ126611/06/2026',"possession_date"='Nov 2030',"property_category"='commercial',"property_type"='commercial',"property_pillar"='commercial',"property_subtype"='Studio / Service Apartment',"commercial_type"=null,"listing_intent"='sale',"listing_type"='platform',"bestFor"=array['Rental Investors','NRIs','Business Travelers','Airbnb / Passive Income']::text[],"bestForBadge"='Best For: Rental Investors & NRIs',"bestForExplanation"='Railway-station connectivity and the planned Radisson Blu / Sarovar hospitality ecosystem suit business-travel accommodation; rental use depends on operator agreements and permissions.',"is_active"=true,"is_featured"=true,"photos"=array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],"amenities"=array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],"description"='Studio / service apartment in the Radisson Blu / Sarovar tie-up ecosystem.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 410 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.' where slug='ganpati-capital-court-studio' or (city='Lucknow' and title in ('Ganpati Capital Court – Studio / Service Apartment'));
  if not found then
    insert into public.properties ("slug","title","builder","city","sector","locality","price_min","price_max","super_area","carpet_area","status","rera_number","possession_date","property_category","property_type","property_pillar","property_subtype","commercial_type","listing_intent","listing_type","bestFor","bestForBadge","bestForExplanation","is_active","is_featured","photos","amenities","description") values ('ganpati-capital-court-studio','Ganpati Capital Court – Studio / Service Apartment','GIDCO / Lucknow Buildwell','Lucknow','Pocket F, Vibhuti Khand','Vibhuti Khand, Gomti Nagar',9600000,null,410,null,'Under Construction','UPRERAPRJ126611/06/2026','Nov 2030','commercial','commercial','commercial','Studio / Service Apartment',null,'sale','platform',array['Rental Investors','NRIs','Business Travelers','Airbnb / Passive Income']::text[],'Best For: Rental Investors & NRIs','Railway-station connectivity and the planned Radisson Blu / Sarovar hospitality ecosystem suit business-travel accommodation; rental use depends on operator agreements and permissions.',true,true,array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],'Studio / service apartment in the Radisson Blu / Sarovar tie-up ecosystem.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 410 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.');
  end if;
  update public.properties set "slug"='ganpati-capital-court-business-suite',"title"='Ganpati Capital Court – Grade-A Business Suite',"builder"='GIDCO / Lucknow Buildwell',"city"='Lucknow',"sector"='Pocket F, Vibhuti Khand',"locality"='Vibhuti Khand, Gomti Nagar',"price_min"=10500000,"price_max"=null,"super_area"=365,"carpet_area"=null,"status"='Under Construction',"rera_number"='UPRERAPRJ126611/06/2026',"possession_date"='Nov 2030',"property_category"='commercial',"property_type"='commercial',"property_pillar"='commercial',"property_subtype"='Business Suite',"commercial_type"='Office',"listing_intent"='sale',"listing_type"='platform',"bestFor"=array['Doctors','CAs','Lawyers','Architects','Consultants']::text[],"bestForBadge"='Best For: Doctors, CAs & Lawyers',"bestForExplanation"='A compact professional workspace near the railway station and established Vibhuti Khand business destinations, with access to the High Court.',"is_active"=true,"is_featured"=true,"photos"=array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],"amenities"=array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],"description"='Professional suite in an A-Grade Green Building.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 365 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.' where slug='ganpati-capital-court-business-suite' or (city='Lucknow' and title in ('Ganpati Capital Court – Grade-A Business Suite'));
  if not found then
    insert into public.properties ("slug","title","builder","city","sector","locality","price_min","price_max","super_area","carpet_area","status","rera_number","possession_date","property_category","property_type","property_pillar","property_subtype","commercial_type","listing_intent","listing_type","bestFor","bestForBadge","bestForExplanation","is_active","is_featured","photos","amenities","description") values ('ganpati-capital-court-business-suite','Ganpati Capital Court – Grade-A Business Suite','GIDCO / Lucknow Buildwell','Lucknow','Pocket F, Vibhuti Khand','Vibhuti Khand, Gomti Nagar',10500000,null,365,null,'Under Construction','UPRERAPRJ126611/06/2026','Nov 2030','commercial','commercial','commercial','Business Suite','Office','sale','platform',array['Doctors','CAs','Lawyers','Architects','Consultants']::text[],'Best For: Doctors, CAs & Lawyers','A compact professional workspace near the railway station and established Vibhuti Khand business destinations, with access to the High Court.',true,true,array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],'Professional suite in an A-Grade Green Building.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 365 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.');
  end if;
  update public.properties set "slug"='ganpati-capital-court-bare-shell-office',"title"='Ganpati Capital Court – Bare-Shell Office Space',"builder"='GIDCO / Lucknow Buildwell',"city"='Lucknow',"sector"='Pocket F, Vibhuti Khand',"locality"='Vibhuti Khand, Gomti Nagar',"price_min"=9604000,"price_max"=null,"super_area"=377,"carpet_area"=null,"status"='Under Construction',"rera_number"='UPRERAPRJ126611/06/2026',"possession_date"='Nov 2030',"property_category"='commercial',"property_type"='commercial',"property_pillar"='commercial',"property_subtype"='Office Space',"commercial_type"='Office',"listing_intent"='sale',"listing_type"='platform',"bestFor"=array['Startups','IT Companies','MNCs','Corporate Teams']::text[],"bestForBadge"='Best For: Startups, IT & MNCs',"bestForExplanation"='A bare-shell workspace offers fit-out flexibility for teams seeking a well-connected Gomti Nagar business address.',"is_active"=true,"is_featured"=true,"photos"=array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],"amenities"=array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],"description"='Bare-shell office space with flexibility to design your own fit-out.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 377 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.' where slug='ganpati-capital-court-bare-shell-office' or (city='Lucknow' and title in ('Ganpati Capital Court – Bare-Shell Office Space'));
  if not found then
    insert into public.properties ("slug","title","builder","city","sector","locality","price_min","price_max","super_area","carpet_area","status","rera_number","possession_date","property_category","property_type","property_pillar","property_subtype","commercial_type","listing_intent","listing_type","bestFor","bestForBadge","bestForExplanation","is_active","is_featured","photos","amenities","description") values ('ganpati-capital-court-bare-shell-office','Ganpati Capital Court – Bare-Shell Office Space','GIDCO / Lucknow Buildwell','Lucknow','Pocket F, Vibhuti Khand','Vibhuti Khand, Gomti Nagar',9604000,null,377,null,'Under Construction','UPRERAPRJ126611/06/2026','Nov 2030','commercial','commercial','commercial','Office Space','Office','sale','platform',array['Startups','IT Companies','MNCs','Corporate Teams']::text[],'Best For: Startups, IT & MNCs','A bare-shell workspace offers fit-out flexibility for teams seeking a well-connected Gomti Nagar business address.',true,true,array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],'Bare-shell office space with flexibility to design your own fit-out.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 377 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.');
  end if;
  update public.properties set "slug"='ganpati-capital-court-retail-635',"title"='Ganpati Oxford Street – High-Street Retail Shop',"builder"='GIDCO / Lucknow Buildwell',"city"='Lucknow',"sector"='Pocket F, Vibhuti Khand',"locality"='Vibhuti Khand, Gomti Nagar',"price_min"=12200000,"price_max"=null,"super_area"=635,"carpet_area"=null,"status"='Under Construction',"rera_number"='UPRERAPRJ126611/06/2026',"possession_date"='Nov 2030',"property_category"='commercial',"property_type"='commercial',"property_pillar"='commercial',"property_subtype"='High-Street Retail Outlet',"commercial_type"='Shop',"listing_intent"='sale',"listing_type"='platform',"bestFor"=array['Retail Brands','Franchise Owners','Salons','Clinics','Showrooms']::text[],"bestForBadge"='Best For: Retail Brands & Franchises',"bestForExplanation"='The European open-air retail concept supports storefront visibility and customer-facing businesses; permitted use and footfall must be assessed for the unit.',"is_active"=true,"is_featured"=true,"photos"=array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],"amenities"=array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],"description"='High-street retail space within a European open-air concept.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 635 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.' where slug='ganpati-capital-court-retail-635' or (city='Lucknow' and title in ('Ganpati Oxford Street – High-Street Retail Shop'));
  if not found then
    insert into public.properties ("slug","title","builder","city","sector","locality","price_min","price_max","super_area","carpet_area","status","rera_number","possession_date","property_category","property_type","property_pillar","property_subtype","commercial_type","listing_intent","listing_type","bestFor","bestForBadge","bestForExplanation","is_active","is_featured","photos","amenities","description") values ('ganpati-capital-court-retail-635','Ganpati Oxford Street – High-Street Retail Shop','GIDCO / Lucknow Buildwell','Lucknow','Pocket F, Vibhuti Khand','Vibhuti Khand, Gomti Nagar',12200000,null,635,null,'Under Construction','UPRERAPRJ126611/06/2026','Nov 2030','commercial','commercial','commercial','High-Street Retail Outlet','Shop','sale','platform',array['Retail Brands','Franchise Owners','Salons','Clinics','Showrooms']::text[],'Best For: Retail Brands & Franchises','The European open-air retail concept supports storefront visibility and customer-facing businesses; permitted use and footfall must be assessed for the unit.',true,true,array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],'High-street retail space within a European open-air concept.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 635 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.');
  end if;
  update public.properties set "slug"='ganpati-capital-court-sco-800',"title"='Ganpati Oxford Street – 800 sq.ft. Independent SCO',"builder"='GIDCO / Lucknow Buildwell',"city"='Lucknow',"sector"='Pocket F, Vibhuti Khand',"locality"='Vibhuti Khand, Gomti Nagar',"price_min"=40000000,"price_max"=null,"super_area"=800,"carpet_area"=null,"status"='Under Construction',"rera_number"='UPRERAPRJ126611/06/2026',"possession_date"='Nov 2030',"property_category"='commercial',"property_type"='commercial',"property_pillar"='commercial',"property_subtype"='Shop-Cum-Office',"commercial_type"='Shop',"listing_intent"='sale',"listing_type"='platform',"bestFor"=array['Rooftop Cafes','Restaurants','Banks','Flagship Showrooms','HNI Investors']::text[],"bestForBadge"='Best For: Rooftop Cafes, Banks & HNI',"bestForExplanation"='An independent multi-floor SCO offers space for a flagship business; terrace or rooftop uses require the relevant approvals and written allotment terms.',"is_active"=true,"is_featured"=true,"photos"=array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],"amenities"=array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],"description"='Independent multi-floor block with terrace rights, subject to the executed allotment terms.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 800 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.' where slug='ganpati-capital-court-sco-800' or (city='Lucknow' and title in ('Ganpati Oxford Street – 800 sq.ft. Independent SCO','Ganpati Capital Court - 800 sq.ft. Shop-Cum-Office'));
  if not found then
    insert into public.properties ("slug","title","builder","city","sector","locality","price_min","price_max","super_area","carpet_area","status","rera_number","possession_date","property_category","property_type","property_pillar","property_subtype","commercial_type","listing_intent","listing_type","bestFor","bestForBadge","bestForExplanation","is_active","is_featured","photos","amenities","description") values ('ganpati-capital-court-sco-800','Ganpati Oxford Street – 800 sq.ft. Independent SCO','GIDCO / Lucknow Buildwell','Lucknow','Pocket F, Vibhuti Khand','Vibhuti Khand, Gomti Nagar',40000000,null,800,null,'Under Construction','UPRERAPRJ126611/06/2026','Nov 2030','commercial','commercial','commercial','Shop-Cum-Office','Shop','sale','platform',array['Rooftop Cafes','Restaurants','Banks','Flagship Showrooms','HNI Investors']::text[],'Best For: Rooftop Cafes, Banks & HNI','An independent multi-floor SCO offers space for a flagship business; terrace or rooftop uses require the relevant approvals and written allotment terms.',true,true,array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],'Independent multi-floor block with terrace rights, subject to the executed allotment terms.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 800 sq.ft. Request the unit''s carpet-area statement and approved floor plan. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.');
  end if;
  update public.properties set "slug"='ganpati-capital-court-sco-1600',"title"='Ganpati Oxford Street – 1600 sq.ft. Flagship SCO',"builder"='GIDCO / Lucknow Buildwell',"city"='Lucknow',"sector"='Pocket F, Vibhuti Khand',"locality"='Vibhuti Khand, Gomti Nagar',"price_min"=80000000,"price_max"=null,"super_area"=1600,"carpet_area"=1446.44,"status"='Under Construction',"rera_number"='UPRERAPRJ126611/06/2026',"possession_date"='Nov 2030',"property_category"='commercial',"property_type"='commercial',"property_pillar"='commercial',"property_subtype"='Shop-Cum-Office',"commercial_type"='Shop',"listing_intent"='sale',"listing_type"='platform',"bestFor"=array['Rooftop Cafes','Restaurants','Banks','Flagship Showrooms','HNI Investors']::text[],"bestForBadge"='Best For: Rooftop Cafes, Banks & HNI',"bestForExplanation"='An independent multi-floor SCO offers space for a flagship business; terrace or rooftop uses require the relevant approvals and written allotment terms.',"is_active"=true,"is_featured"=true,"photos"=array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],"amenities"=array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],"description"='Corner main-facing flagship SCO with 1,446.44 sq.ft. carpet area and rooftop cafe rights, subject to permissions and the executed allotment terms.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 1,600 sq.ft. Carpet area: 1,446.44 sq.ft. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.' where slug='ganpati-capital-court-sco-1600' or (city='Lucknow' and title in ('Ganpati Oxford Street – 1600 sq.ft. Flagship SCO','Ganpati Capital Court - 1600 sq.ft. Shop-Cum-Office'));
  if not found then
    insert into public.properties ("slug","title","builder","city","sector","locality","price_min","price_max","super_area","carpet_area","status","rera_number","possession_date","property_category","property_type","property_pillar","property_subtype","commercial_type","listing_intent","listing_type","bestFor","bestForBadge","bestForExplanation","is_active","is_featured","photos","amenities","description") values ('ganpati-capital-court-sco-1600','Ganpati Oxford Street – 1600 sq.ft. Flagship SCO','GIDCO / Lucknow Buildwell','Lucknow','Pocket F, Vibhuti Khand','Vibhuti Khand, Gomti Nagar',80000000,null,1600,1446.44,'Under Construction','UPRERAPRJ126611/06/2026','Nov 2030','commercial','commercial','commercial','Shop-Cum-Office','Shop','sale','platform',array['Rooftop Cafes','Restaurants','Banks','Flagship Showrooms','HNI Investors']::text[],'Best For: Rooftop Cafes, Banks & HNI','An independent multi-floor SCO offers space for a flagship business; terrace or rooftop uses require the relevant approvals and written allotment terms.',true,true,array['https://ganpatilucknow.com/images/about.webp','https://ganpatilucknow.com/images/slider-1.webp']::text[],array['Parking','Power Backup','24hr Security','High-Speed Elevators']::text[],'Corner main-facing flagship SCO with 1,446.44 sq.ft. carpet area and rooftop cafe rights, subject to permissions and the executed allotment terms.

Part of Ganpati Capital Court''s approximately 5.24-acre mixed-use campus at Pocket F, Vibhuti Khand, Gomti Nagar, near Gomti Nagar Railway Station. Developer: GIDCO / Lucknow Buildwell.

Listed size: 1,600 sq.ft. Carpet area: 1,446.44 sq.ft. Expected possession: November 2030.

Book a VIP site visit to compare the layout, connectivity and suitability for your business. Starting price is indicative; taxes, PLC, other charges and availability require confirmation. Project registration does not certify unit prices, leasing returns or business-use permissions. Images are project illustrations.');
  end if;
  update public.properties set is_active=false, is_featured=false, rera_number=null
  where city='Lucknow' and title in ('Ganpati Oxford Street - Commercial Shop in Vibhuti Khand','Ganpati Oxford Street - Retail Space in Vibhuti Khand','Ganpati Oxford Street - Shop-Cum-Office in Gomti Nagar');
end;
$catalog$;
