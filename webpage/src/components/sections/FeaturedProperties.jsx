import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SectionHeader from '../common/SectionHeader';
import PropertyCard from '../property/PropertyCard';
import { properties as fallbackProperties } from '../../data/properties';
import { API_BASE_URL, DEFAULT_PUBLIC_CITY } from '../../api/config';
import { formatPropertyLocation } from '../../utils/formatLocation';

export default function FeaturedProperties() {
  const [properties, setProperties] = useState([]);

  useEffect(() => {
    let isMounted = true;

    async function fetchFeaturedProperties() {
      try {
        const params = new URLSearchParams({
          city: DEFAULT_PUBLIC_CITY,
          limit: '4',
          includeSold: 'true',
        });
        const res = await fetch(`${API_BASE_URL}/properties?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to fetch featured properties');

        const data = await res.json();
        if (data?.status === 'success' && Array.isArray(data.data?.properties)) {
          const liveProperties = data.data.properties.slice(0, 4).map((property) => ({
            id: property._id || property.id,
            title: property.title,
            location: formatPropertyLocation(property),
            type: property.propertyType || property.category,
            bedrooms: property.bedrooms || 2,
            area: property.carpetArea || property.builtUpArea || 1200,
            price: property.price,
            priceLabel: property.formattedPrice || (property.price ? `₹${property.price.toLocaleString('en-IN')}` : 'Price on Request'),
            status: property.isSold ? 'sold' : (property.isFeatured ? 'premium' : 'verified'),
            image: property.photos?.[0] || property.thumbnail || fallbackProperties[0].image,
            badge: property.isSold ? 'Sold Out' : (property.listingFor === 'Rent' ? 'Rent' : 'Verified'),
            listingType: property.listingFor?.toLowerCase() || 'buy',
            rating: property.rating || 4.9,
            reviewsCount: property.reviewsCount || 4,
            allowTokenBooking: property.allowTokenBooking ?? true,
            tokenAmount: property.tokenAmount || 100000,
            isSold: Boolean(property.isSold),
            saleStatus: property.saleStatus || (property.isSold ? 'sold' : 'available'),
          }));
          if (isMounted) setProperties(liveProperties);
          return;
        }
        throw new Error('No featured properties returned');
      } catch (_) {
        if (isMounted) setProperties([]);
      }
    }

    fetchFeaturedProperties();
    return () => { isMounted = false; };
  }, []);

  return (
    <section className="bg-section-bg py-16 sm:py-20 lg:py-24">
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 lg:px-12">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10 lg:mb-12">
          <SectionHeader
            eyebrow="Featured"
            title="Properties worth exploring."
            subtitle="Verified listings curated for genuine home buyers and investors."
          />
          <Link
            to="/properties"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:text-brand-dark transition-colors shrink-0 group"
          >
            View all
            <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
          {properties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </div>
    </section>
  );
}
