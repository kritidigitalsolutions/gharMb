import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  MapPin,
  Maximize2,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { API_BASE_URL } from '../../api/config';
import { formatPropertyLocation } from '../../utils/formatLocation';
import { formatSeoListingTitle } from '../../utils/seoTitle';

const formatPrice = (value) => {
  const price = Number(value);
  if (!value || price <= 0) return 'Price on Request';
  if (price >= 10000000) return `₹${(price / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  if (price >= 100000) return `₹${(price / 100000).toFixed(2).replace(/\.00$/, '')} Lac`;
  return `₹${price.toLocaleString('en-IN')}`;
};

export default function ListingDetail({ type }) {
  const { id } = useParams();
  const [listing, setListing] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function fetchListing() {
      setIsLoading(true);
      setError('');
      setListing(null);

      try {
        const endpoint = type === 'project' ? 'projects' : 'properties';
        const response = await fetch(`${API_BASE_URL}/${endpoint}/${id}`);
        const data = await response.json();

        if (!response.ok || data?.status === 'fail' || data?.status === 'error') {
          throw new Error(data?.message || 'Listing not found.');
        }

        const item = type === 'project'
          ? data?.data?.project
          : data?.data?.property;

        if (!item) throw new Error('Listing details are unavailable.');
        if (isMounted) setListing(item);
      } catch (requestError) {
        if (isMounted) setError(requestError.message || 'Unable to load listing details.');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchListing();
    return () => { isMounted = false; };
  }, [id, type]);

  useEffect(() => {
    if (!listing) {
      document.title = 'Listing Details | GharMB';
      return;
    }
    const seoTitle = formatSeoListingTitle(listing);
    document.title = `${seoTitle} | GharMB`;
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    const loc = formatPropertyLocation(listing);
    metaDesc.content = `${seoTitle}${loc ? ` in ${loc}` : ''} — Verified on GharMB.`;
  }, [listing]);

  if (isLoading) {
    return (
      <div className="min-h-[520px] flex items-center justify-center bg-[#FAF9F7]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#E8E5E1] border-t-brand animate-spin" />
          <p className="text-sm font-semibold text-text-secondary">Loading listing details...</p>
        </div>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="min-h-[520px] flex items-center justify-center bg-[#FAF9F7] px-5">
        <div className="max-w-md w-full text-center bg-white border border-border rounded-3xl p-8 shadow-sm">
          <Building2 size={40} className="mx-auto text-text-muted mb-4" />
          <h1 className="text-xl font-bold text-text-primary mb-2">Listing unavailable</h1>
          <p className="text-sm text-text-secondary mb-6">{error || 'We could not find this listing.'}</p>
          <Link to="/new-projects" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-bold">
            <ArrowLeft size={15} />
            Back to New Projects
          </Link>
        </div>
      </div>
    );
  }

  const isProject = type === 'project';
  const title = listing.projectName || listing.title || 'Property Details';
  const seoTitle = formatSeoListingTitle(listing);
  const location = formatPropertyLocation(listing);
  const photos = isProject
    ? (listing.projectPhotos || listing.photos || listing.images || [])
    : (listing.photos || listing.images || []);
  const videos = isProject
    ? (listing.projectVideos || listing.videos || [])
    : (listing.videos || listing.propertyVideos || []);
  const developerName = isProject
    ? (listing.developerName || listing.companyName || listing.developer?.companyName || listing.owner?.companyName)
    : (listing.owner?.companyName || listing.postedBy?.companyName || listing.developerName);
  const price = listing.formattedPrice || (isProject ? formatPrice(listing.price) : formatPrice(listing.price));
  const typeLabel = isProject
    ? (listing.projectType || listing.propertyType || listing.category)
    : (listing.propertyType || listing.category);
  const units = isProject ? (listing.totalUnits || listing.units) : null;
  const area = listing.carpetArea || listing.builtUpArea || listing.area;
  const bedrooms = listing.bedrooms || listing.bhkSummary;
  const possession = listing.possessionDate;
  const reraNumbers = Array.isArray(listing.reraNumbers)
    ? listing.reraNumbers
    : (listing.reraNumber ? [{ reraNumber: listing.reraNumber }] : []);
  const primaryImage = photos[0] || listing.thumbnail || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1400&h=900&fit=crop';

  return (
    <main className="bg-[#FAF9F7] min-h-screen pb-16">
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 lg:px-12 py-8">
        <Link to="/new-projects" className="inline-flex items-center gap-2 text-sm font-bold text-text-secondary hover:text-brand mb-6">
          <ArrowLeft size={16} />
          Back to New Projects
        </Link>

        <div className="grid lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,.85fr)] gap-6 lg:gap-8">
          <section className="bg-white border border-border rounded-[28px] overflow-hidden shadow-sm">
            <div className="relative aspect-[16/9] bg-slate-100">
              <img src={primaryImage} alt={title} className="w-full h-full object-cover" />
              {listing.isSold && (
                <span className="absolute top-4 left-4 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold">
                  Sold Out
                </span>
              )}
              {listing.reraRegistered && (
                <span className="absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-white/95 text-emerald-700 text-xs font-bold flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  RERA Registered
                </span>
              )}
            </div>

            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2 p-3 border-t border-border">
                {photos.slice(1, 5).map((photo, index) => (
                  <img
                    key={`${photo}-${index}`}
                    src={photo}
                    alt={`${title} ${index + 2}`}
                    className="w-full aspect-[4/3] object-cover rounded-xl"
                  />
                ))}
              </div>
            )}
          </section>

          <aside className="bg-white border border-border rounded-[28px] p-6 sm:p-7 h-fit shadow-sm">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand mb-3">
              <Sparkles size={14} />
              {isProject ? 'Developer Project' : 'Direct Builder Listing'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary leading-tight mb-2">{seoTitle}</h1>
            {developerName && (
              <p className="text-sm font-bold text-text-secondary mb-3">{developerName}</p>
            )}
            <p className="flex items-center gap-1.5 text-sm text-text-secondary mb-5">
              <MapPin size={15} className="text-brand shrink-0" />
              {location || 'Location unavailable'}
            </p>

            <div className="text-2xl font-extrabold text-text-primary pb-5 border-b border-border">
              {price}
            </div>

            <div className="grid grid-cols-2 gap-3 py-5">
              {typeLabel && (
                <div className="bg-[#FAF9F7] border border-border rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">Type</span>
                  <span className="text-sm font-bold text-text-primary mt-1 block">{typeLabel}</span>
                </div>
              )}
              {bedrooms && (
                <div className="bg-[#FAF9F7] border border-border rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1"><BedDouble size={11} /> Configuration</span>
                  <span className="text-sm font-bold text-text-primary mt-1 block">{bedrooms}</span>
                </div>
              )}
              {area && (
                <div className="bg-[#FAF9F7] border border-border rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1"><Maximize2 size={11} /> Area</span>
                  <span className="text-sm font-bold text-text-primary mt-1 block">{Number(area).toLocaleString('en-IN')} sq ft</span>
                </div>
              )}
              {units && (
                <div className="bg-[#FAF9F7] border border-border rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">Units</span>
                  <span className="text-sm font-bold text-text-primary mt-1 block">{units}</span>
                </div>
              )}
              {possession && (
                <div className="bg-[#FAF9F7] border border-border rounded-xl p-3 col-span-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1"><Calendar size={11} /> Possession</span>
                  <span className="text-sm font-bold text-text-primary mt-1 block">{possession}</span>
                </div>
              )}
            </div>

            {reraNumbers.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 mb-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 size={12} />
                  RERA Details
                </span>
                {reraNumbers.map((rera, index) => (
                  <p key={`${rera.reraNumber || rera}-${index}`} className="text-xs font-bold text-emerald-900 mt-1.5">
                    {rera.reraNumber || rera}
                  </p>
                ))}
              </div>
            )}

            {videos.length > 0 && (
              <a
                href={videos[0]}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-purple-600 text-white text-sm font-bold hover:bg-purple-700 transition-colors"
              >
                <Play size={15} className="fill-white" />
                Watch Video Tour
              </a>
            )}
          </aside>
        </div>

        {listing.description && (
          <section className="mt-6 bg-white border border-border rounded-[28px] p-6 sm:p-8">
            <h2 className="text-lg font-bold text-text-primary mb-3">About this {isProject ? 'Project' : 'Property'}</h2>
            <p className="text-sm sm:text-[15px] leading-7 text-text-secondary whitespace-pre-line">{listing.description}</p>
          </section>
        )}
      </div>
    </main>
  );
}
