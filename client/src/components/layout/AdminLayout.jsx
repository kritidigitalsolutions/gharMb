import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Outlet } from 'react-router-dom';
import { PageLoader } from '../common/AdminLoader';
import Sidebar from './Sidebar';
import Topbar from './Header';

const phoneQuery = '(max-width: 767px)';
function subscribeToPhone(listener) {
  const query = window.matchMedia(phoneQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const isPhone = () => window.matchMedia(phoneQuery).matches;
function AdminLayout() {
  const mobile = useSyncExternalStore(subscribeToPhone, isPhone);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('adminSidebarCollapsed') === 'true');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawer = useRef(null);
  const mobileSidebarOpen = mobile && drawerOpen;
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    localStorage.setItem('adminSidebarCollapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  useEffect(() => {
    function onKeyDown(event) {
      if (mobile || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setSidebarCollapsed((previous) => !previous);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobile]);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const panel = drawer.current;
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel?.querySelector('[data-close-navigation]')?.focus();
    function trapFocus(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
      }
      if (event.key !== 'Tab') return;
      const controls = [...(panel?.querySelectorAll('a[href], button:not([disabled])') || [])].filter((control) => control.getClientRects().length > 0);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trapFocus);
      requestAnimationFrame(() => opener?.isConnected && opener.focus({ preventScroll: true }));
    };
  }, [mobileSidebarOpen, closeDrawer]);

  function changePage() {
    closeDrawer();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <div className="admin-shell flex min-h-dvh bg-[var(--bg-main)] text-[var(--text-primary)]">
      {mobileSidebarOpen && <div className="admin-nav-scrim" onClick={closeDrawer} aria-hidden="true" />}
      <Sidebar
        sidebarRef={drawer}
        mobile={mobile}
        collapsed={!mobile && sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        isOpen={mobileSidebarOpen}
        toggleSidebar={closeDrawer}
        onNavigate={changePage}
      />
      <div inert={mobileSidebarOpen || undefined} className={`admin-main flex min-w-0 flex-1 flex-col bg-[var(--bg-main)] ${sidebarCollapsed ? 'md:ml-[68px]' : 'md:ml-[200px]'}`}>
        <Topbar toggleSidebar={openDrawer} mobileSidebarOpen={mobileSidebarOpen} />
        <main id="admin-main-content" className="admin-content flex-1 min-w-0">
          <div className="admin-page max-w-[1600px] mx-auto min-w-0">
            <Suspense fallback={<PageLoader text="Loading admin section..." />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
