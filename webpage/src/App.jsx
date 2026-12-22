import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ScrollToTop from './components/common/ScrollToTop';

import Home from './pages/Home/Home';
import Blog from './pages/Blog/Blog';
import BlogDetail from './pages/BlogDetail/BlogDetail';
import LegalPolicy from './pages/Legal/LegalPolicy';
import DeleteProfile from './pages/Legal/DeleteProfile';

import Properties from './pages/Properties/Properties';
import Commercial from './pages/Commercial/Commercial';
import Developers from './pages/Developers/Developers';
import NewProjects from './pages/NewProjects/NewProjects';
import ListingDetail from './pages/ListingDetail/ListingDetail';

function WhatsAppWidget() {
  const whatsappUrl =
    'https://wa.me/918355929272?text=' +
    encodeURIComponent('Hi GharMB Team, I would like to inquire about a property.');

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with GharMB on WhatsApp"
      title="Chat on WhatsApp"
      className="fixed bottom-5 right-4 sm:bottom-7 sm:right-7 z-[70] group"
    >
      <span className="absolute inset-0 rounded-full bg-[#25D366] opacity-25 animate-ping group-hover:animate-none" />
      <span className="relative flex items-center justify-center w-14 h-14 sm:w-[58px] sm:h-[58px] rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_rgba(37,211,102,0.35)] border-2 border-white hover:bg-[#20BD5A] hover:-translate-y-0.5 transition-all duration-200">
        <svg
          viewBox="0 0 32 32"
          className="w-7 h-7 shrink-0 fill-current"
          aria-hidden="true"
        >
          <path d="M16.04 3C8.86 3 3.04 8.82 3.04 16c0 2.29.6 4.52 1.75 6.49L3 29l6.68-1.75A13 13 0 0 0 16.04 29C23.22 29 29 23.18 29 16S23.22 3 16.04 3Zm0 23.71c-2.1 0-4.16-.56-5.96-1.62l-.43-.25-3.96 1.04 1.06-3.86-.28-.45A10.72 10.72 0 0 1 5.28 16c0-5.94 4.83-10.77 10.76-10.77A10.73 10.73 0 0 1 26.8 16c0 5.94-4.82 10.71-10.76 10.71Zm5.9-8.02c-.32-.16-1.91-.94-2.21-1.05-.3-.1-.51-.16-.73.16-.21.32-.84 1.05-1.02 1.26-.19.22-.38.24-.7.08-.32-.16-1.36-.5-2.59-1.6-.96-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.38.48-.57.16-.19.21-.32.32-.54.11-.21.05-.4-.03-.56-.08-.16-.73-1.75-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.22 0-.57.08-.86.4-.3.32-1.13 1.1-1.13 2.69s1.16 3.12 1.32 3.34c.16.21 2.28 3.48 5.52 4.88.77.33 1.37.53 1.84.68.77.25 1.47.21 2.03.13.62-.09 1.91-.78 2.18-1.53.27-.75.27-1.4.19-1.53-.08-.14-.3-.22-.62-.38Z" />
        </svg>
      </span>
    </a>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <div className="flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/properties" element={<Properties />} />
            <Route path="/commercial" element={<Commercial />} />
            <Route path="/developers" element={<Developers />} />
            <Route path="/new-projects" element={<NewProjects />} />
            <Route path="/projects" element={<NewProjects />} />
            <Route path="/properties/:id" element={<ListingDetail type="property" />} />
            <Route path="/projects/:id" element={<ListingDetail type="project" />} />
            <Route path="/insights" element={<Blog />} />
            <Route path="/insights/:slug" element={<BlogDetail />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogDetail />} />
            <Route path="/privacy-policy" element={<LegalPolicy type="privacy-policy" />} />
            <Route path="/terms-of-service" element={<LegalPolicy type="terms" />} />
            <Route path="/delete-profile" element={<DeleteProfile />} />
            <Route path="/delete-account" element={<DeleteProfile />} />
            <Route path="/account-deletion" element={<DeleteProfile />} />
            <Route path="/:slug" element={<LegalPolicy />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <WhatsAppWidget />
      </div>
    </BrowserRouter>
  );
}

export default App;
