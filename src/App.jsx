import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Edit3,
  Heart,
  Info,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Minus,
  Plus,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';

const categories = ['all', 'concert', 'conference', 'sports', 'theatre', 'workshop', 'other'];
const emptyEvent = {
  event_code: '',
  name: '',
  venue: '',
  category: 'concert',
  starts_at: '',
  ticket_price: '',
  total_seats: '',
  seats_available: '',
  description: '',
  visual_key: 'coral',
};

const categoryLabels = {
  all: 'All events',
  concert: 'Concerts',
  conference: 'Conferences',
  sports: 'Sports',
  theatre: 'Theatre',
  workshop: 'Workshops',
  other: 'Other',
};

function routeFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { view: 'discover', authMode: null, eventId: null, editEventId: null };
  if (path === '/organizer/login') return { view: 'auth', authMode: 'organizerSignin', eventId: null, editEventId: null };
  if (path === '/organizer/register') return { view: 'auth', authMode: 'organizerSignup', eventId: null, editEventId: null };
  if (path === '/login') return { view: 'auth', authMode: 'signin', eventId: null, editEventId: null };
  if (path === '/register') return { view: 'auth', authMode: 'signup', eventId: null, editEventId: null };
  if (path === '/dashboard') return { view: 'userDashboard', authMode: null, eventId: null, editEventId: null };
  if (path === '/bookings' || path === '/my-bookings') return { view: 'bookings', authMode: null, eventId: null, editEventId: null };
  if (path === '/organizer') return { view: 'organizerDashboard', authMode: null, eventId: null, editEventId: null };
  if (path === '/organizer/events' || path === '/organizer/events/new') return { view: 'organizerEvents', authMode: null, eventId: null, editEventId: null };
  const organizerEditMatch = path.match(/^\/organizer\/events\/([^/]+)\/edit$/);
  if (organizerEditMatch) return { view: 'organizerEvents', authMode: null, eventId: null, editEventId: organizerEditMatch[1] };
  const eventMatch = path.match(/^\/events\/([^/]+)$/);
  if (eventMatch) return { view: 'discover', authMode: null, eventId: eventMatch[1], editEventId: null };
  return { view: 'notFound', authMode: null, eventId: null, editEventId: null };
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value));
}

function formatDate(dateValue, options = {}) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...options }).format(new Date(dateValue));
}

function formatLongDate(dateValue) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(dateValue));
}

function formatTime(dateValue) {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(dateValue));
}

function getErrorMessage(error, fallback) {
  const message = error?.message || '';
  if (/already started/i.test(message)) return 'This event has already started.';
  if (/Only \d+ seats remain|not enough seats available/i.test(message)) return 'There are not enough seats left for that request.';
  if (/Choose at least one ticket/i.test(message)) return 'Choose at least one ticket.';
  if (/already cancelled/i.test(message)) return 'This booking is already cancelled.';
  if (/Booking not found/i.test(message)) return 'That booking could not be found.';
  if (/invalid login credentials|invalid email or password/i.test(message)) return 'That email and password combination was not recognized.';
  if (/does not have event organizer access/i.test(message)) return 'This account is for event attendees. Sign in with an organizer account to manage events.';
  if (/attendee sign-in page/i.test(message)) return 'This account is for event organizers. Use the organizer sign-in page to continue.';
  if (/password of at least 6 characters/i.test(message)) return 'Choose a password with at least 6 characters.';
  if (/email is already registered/i.test(message)) return 'An account already exists for that email.';
  if (/unique value already exists/i.test(message)) return 'That event code is already in use.';
  if (/user already registered/i.test(message)) return 'An account may already exist for that email.';
  if (/weak_password|known to be weak/i.test(message)) return 'Choose a stronger password with 6 or more characters.';
  if (error?.code === '23505') return 'That event code is already in use.';
  return fallback;
}

function getGreeting(name) {
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${timeGreeting}, ${name.split(' ')[0]}` : 'Curated experiences, made easy';
}

function App() {
  const initialRoute = routeFor(window.location.pathname);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [managedEvents, setManagedEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [organizerSummary, setOrganizerSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState(initialRoute.view);
  const [authMode, setAuthMode] = useState(initialRoute.authMode);
  const [bookingEvent, setBookingEvent] = useState(null);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [editingEventId, setEditingEventId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [routeEventId, setRouteEventId] = useState(initialRoute.eventId);
  const [routeEditEventId, setRouteEditEventId] = useState(initialRoute.editEventId);
  const [sortBy, setSortBy] = useState('date');

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  };

  const loadEvents = async () => {
    try {
      const { events: rows } = await api('/events');
      setEvents(rows || []);
    } catch (error) {
      notify(getErrorMessage(error, 'Events could not be loaded.'));
    }
  };

  const loadManagedEvents = async (activeSession = session) => {
    if (!activeSession?.access_token || activeSession.user?.role !== 'organizer') {
      setManagedEvents([]);
      return;
    }
    try {
      const { events: rows } = await api('/events/mine', { token: activeSession.access_token });
      setManagedEvents(rows || []);
    } catch (error) {
      notify(getErrorMessage(error, 'Your managed events could not be loaded.'));
    }
  };

  const loadProfile = async (user) => {
    if (!user) { setProfile(null); return null; }
    const role = ['user', 'organizer'].includes(user.role) ? user.role : 'user';
    const nextProfile = { id: user.id, full_name: user.full_name || '', email: user.email, role };
    setProfile(nextProfile);
    return nextProfile;
  };

  const loadBookings = async (activeSession = session) => {
    if (!activeSession?.access_token) { setBookings([]); return; }
    try {
      const { bookings: rows } = await api('/bookings/me', { token: activeSession.access_token });
      setBookings(rows || []);
    } catch (error) {
      notify(getErrorMessage(error, 'Your bookings could not be loaded.'));
    }
  };

  const refreshData = async () => {
    await loadEvents();
    if (session) await loadBookings(session);
    if (session?.user?.role === 'organizer') await loadManagedEvents(session);
  };

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      const saved = localStorage.getItem('eventide_session');
      let nextSession = null;
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const { user } = await api('/auth/me', { token: parsed.access_token });
          nextSession = { ...parsed, user };
          localStorage.setItem('eventide_session', JSON.stringify(nextSession));
        } catch {
          localStorage.removeItem('eventide_session');
        }
      }
      if (!mounted) return;
      setSession(nextSession);
      await loadEvents();
      if (nextSession) {
        await loadProfile(nextSession.user);
        await loadBookings(nextSession);
        if (nextSession.user.role === 'organizer') await loadManagedEvents(nextSession);
      }
      const currentPath = window.location.pathname;
      if (nextSession && ['/', '/login', '/register', '/organizer/login', '/organizer/register'].includes(currentPath)) {
        const role = nextSession.user.role;
        const nextView = role === 'organizer' ? 'organizerDashboard' : 'userDashboard';
        const nextPath = role === 'organizer' ? '/organizer' : '/dashboard';
        setView(nextView);
        setAuthMode(null);
        window.history.replaceState({}, '', nextPath);
      }
      if (mounted) setLoading(false);
    };
    bootstrap();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const route = routeFor(window.location.pathname);
      setView(route.view);
      setAuthMode(route.authMode);
      setRouteEventId(route.eventId);
      setRouteEditEventId(route.editEventId);
      setSelectedEvent(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!routeEventId || loading) return;
    const event = events.find((item) => item.id === routeEventId || item._id === routeEventId);
    setSelectedEvent(event || null);
    if (!event) setView('notFound');
  }, [events, loading, routeEventId]);

  useEffect(() => {
    if (!routeEditEventId || loading || profile?.role !== 'organizer') return;
    const event = [...events, ...managedEvents].find((item) => item.id === routeEditEventId || item._id === routeEditEventId);
    if (!event) {
      setView('notFound');
      return;
    }
    setEditingEventId(event.id);
    setEventForm({ ...event, starts_at: new Date(event.starts_at).toISOString().slice(0, 16) });
  }, [events, managedEvents, loading, profile, routeEditEventId]);

  useEffect(() => {
    if (view !== 'organizerDashboard' || profile?.role !== 'organizer' || !session?.access_token) return undefined;
    let active = true;
    api('/organizer/dashboard', { token: session.access_token })
      .then((summary) => { if (active) setOrganizerSummary(summary); })
      .catch((error) => { if (active) notify(getErrorMessage(error, 'Dashboard data could not be loaded.')); });
    return () => { active = false; };
  }, [view, profile, session]);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matchingEvents = events.filter((event) => {
      const searchable = `${event.name} ${event.venue} ${event.category} ${event.event_code}`.toLowerCase();
      const matchesQuery = !query || searchable.includes(query);
      const matchesCategory = category === 'all' || event.category === category;
      const matchesMinPrice = !minPrice || Number(event.ticket_price) >= Number(minPrice);
      const matchesPrice = !maxPrice || Number(event.ticket_price) <= Number(maxPrice);
      const date = new Date(event.starts_at);
      const matchesStart = !startDate || date >= new Date(`${startDate}T00:00:00`);
      const matchesEnd = !endDate || date <= new Date(`${endDate}T23:59:59`);
      return matchesQuery && matchesCategory && matchesMinPrice && matchesPrice && matchesStart && matchesEnd;
    });
    return [...matchingEvents].sort((first, second) => {
      if (sortBy === 'price') return Number(first.ticket_price) - Number(second.ticket_price);
      if (sortBy === 'availability') return Number(first.seats_available) - Number(second.seats_available);
      return new Date(first.starts_at) - new Date(second.starts_at);
    });
  }, [events, search, category, minPrice, maxPrice, startDate, endDate, sortBy]);

  const featuredEvent = events[0];
  const currentName = profile?.full_name || session?.user?.full_name || session?.user?.email?.split('@')[0] || '';
  const totalSeats = events.reduce((sum, event) => sum + Number(event.seats_available), 0);
  const cities = new Set(events.map((event) => event.venue.split(',').pop()?.trim())).size;
  const activeBookingCount = bookings.filter((booking) => booking.status === 'confirmed').length;
  const filtersActive = Boolean(search || category !== 'all' || minPrice || maxPrice || startDate || endDate);

  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
  };

  const openBooking = (event) => {
    if (!session) {
      changeAuthMode('signin');
      notify('Sign in to reserve your place.');
      return;
    }
    setBookingEvent(event);
  };

  const changeAuthMode = (mode) => {
    setAuthMode(mode);
    setView('auth');
    const paths = {
      signup: '/register',
      organizerSignup: '/organizer/register',
      organizerSignin: '/organizer/login',
      signin: '/login'
    };
    const path = paths[mode] || '/login';
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
  };

  const openEventDetails = (event) => {
    setSelectedEvent(event);
    setRouteEventId(null);
    window.history.pushState({}, '', `/events/${event.id}`);
  };

  const closeEventDetails = () => {
    setSelectedEvent(null);
    setRouteEventId(null);
    if (window.location.pathname.startsWith('/events/')) window.history.pushState({}, '', '/');
  };

  const handleAuth = async ({ mode, name, email, password }) => {
    const isSignup = ['signup', 'organizerSignup'].includes(mode);
    const result = isSignup
      ? await api('/auth/register', { method: 'POST', body: { name, email, password, role: mode === 'organizerSignup' ? 'organizer' : 'user' } })
      : await api('/auth/login', { method: 'POST', body: { email, password, role: mode === 'organizerSignin' ? 'organizer' : 'user' } });
    const nextSession = { access_token: result.token, user: result.user };
    localStorage.setItem('eventide_session', JSON.stringify(nextSession));
    setSession(nextSession);
    await loadProfile(result.user);
    await loadBookings(nextSession);
    if (result.user.role === 'organizer') await loadManagedEvents(nextSession);
    setAuthMode(null);
    if (['/login', '/register', '/organizer/login', '/organizer/register'].includes(window.location.pathname)) {
      const nextView = result.user.role === 'organizer' ? 'organizerDashboard' : 'userDashboard';
      const nextPath = result.user.role === 'organizer' ? '/organizer' : '/dashboard';
      setView(nextView);
      window.history.replaceState({}, '', nextPath);
    }
    notify(mode === 'organizerSignup' ? 'Your organizer account is ready.' : isSignup ? 'Welcome to Eventide.' : 'Welcome back.');
    return '';
  };

  const signOut = async () => {
    localStorage.removeItem('eventide_session');
    setSession(null); setProfile(null); setBookings([]); setManagedEvents([]); setOrganizerSummary(null); setView('discover');
    window.history.pushState({}, '', '/');
    notify('You have been signed out.');
  };

  const confirmBooking = async (tickets) => {
    if (!bookingEvent || !session?.access_token) return;
    try {
      await api(`/events/${bookingEvent.id}/book`, { method: 'POST', token: session.access_token, body: { tickets } });
      setBookingEvent(null);
      await refreshData();
      navigate('userDashboard');
      notify('Your tickets are confirmed.');
    } catch (error) { notify(getErrorMessage(error, 'That booking could not be completed.')); }
  };

  const cancelBooking = async (bookingId) => {
    try {
      await api(`/bookings/${bookingId}/cancel`, { method: 'POST', token: session?.access_token });
      await refreshData();
      notify('Booking cancelled and seats returned.');
    } catch (error) { notify(getErrorMessage(error, 'That booking could not be cancelled.')); }
  };

  const updateEventForm = (field, value) => setEventForm((current) => ({ ...current, [field]: value }));

  const submitEvent = async (event) => {
    event.preventDefault();
    const payload = { ...eventForm, ticket_price: Number(eventForm.ticket_price), total_seats: Number(eventForm.total_seats), seats_available: Number(eventForm.seats_available || eventForm.total_seats) };
    try {
      if (editingEventId) await api(`/events/${editingEventId}`, { method: 'PUT', token: session?.access_token, body: payload });
      else await api('/events', { method: 'POST', token: session?.access_token, body: payload });
      setEventForm(emptyEvent); setEditingEventId(null); await loadEvents();
      await loadManagedEvents();
      if (/^\/organizer\/events\/(?:new|[^/]+\/edit)$/.test(window.location.pathname)) {
        window.history.replaceState({}, '', '/organizer/events');
      }
      notify(editingEventId ? 'Event updated.' : 'Event published.');
    } catch (error) { notify(getErrorMessage(error, 'The event could not be saved.')); }
  };

  const editEvent = (event) => {
    setEditingEventId(event.id);
    setEventForm({ ...event, starts_at: new Date(event.starts_at).toISOString().slice(0, 16) });
    setRouteEditEventId(event.id);
    const basePath = '/organizer/events';
    window.history.pushState({}, '', `${basePath}/${event.id}/edit`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const newEvent = () => {
    setEventForm(emptyEvent);
    setEditingEventId(null);
    setRouteEditEventId(null);
    const basePath = '/organizer/events';
    if (window.location.pathname !== `${basePath}/new`) window.history.pushState({}, '', `${basePath}/new`);
    setView('organizerEvents');
  };

  const deleteEvent = async (eventId) => {
    if (!window.confirm('Archive this event? Booking history will be preserved.')) return;
    try { await api(`/events/${eventId}`, { method: 'DELETE', token: session?.access_token }); await loadEvents(); await loadManagedEvents(); notify('Event archived.'); }
    catch (error) { notify(getErrorMessage(error, 'The event could not be deleted.')); }
  };

  const addSeats = async (event, amount) => {
    if (!Number.isInteger(amount) || amount < 1) {
      notify('Enter a whole number of at least one seat.');
      return false;
    }
    try { await api(`/events/${event.id}/add-seats`, { method: 'POST', token: session?.access_token, body: { seats: amount } }); await loadEvents(); await loadManagedEvents(); notify(`${amount} seats added.`); }
    catch (error) { notify(getErrorMessage(error, 'Seats could not be added.')); return false; }
    return true;
  };

  const navigate = (nextView, replace = false) => {
    const paths = {
      discover: '/',
      userDashboard: '/dashboard',
      bookings: '/bookings',
      organizerDashboard: '/organizer',
      organizerEvents: '/organizer/events'
    };
    const nextPath = paths[nextView] || '/';
    if (replace) window.history.replaceState({}, '', nextPath);
    else if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    setView(nextView);
    setAuthMode(null);
    setSelectedEvent(null);
    setRouteEventId(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (loading) return;
    if (view === 'bookings' && !session) {
      setAuthMode('signin');
      setView('auth');
      window.history.replaceState({}, '', '/login');
    }
    if (view === 'userDashboard' && !session) {
      setAuthMode('signin');
      setView('auth');
      window.history.replaceState({}, '', '/login');
    } else if (view === 'userDashboard' && profile?.role === 'organizer') {
      navigate('organizerDashboard', true);
    }
    if (['organizerDashboard', 'organizerEvents'].includes(view) && !session) {
      setView('auth');
      setAuthMode('organizerSignin');
      window.history.replaceState({}, '', '/organizer/login');
    } else if (view === 'organizerDashboard' && profile?.role && profile.role !== 'organizer') {
      notify('Organizer access is required.');
      navigate('discover', true);
    } else if (view === 'organizerEvents' && profile?.role && profile.role !== 'organizer') {
      notify('Event organizer access is required.');
      navigate('discover', true);
    }
  }, [loading, view, session, profile]);

  if (loading) {
    return <div className="loading"><div className="spinner" /></div>;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container nav-inner">
          <button className="brand" onClick={() => navigate(profile?.role === 'organizer' ? 'organizerDashboard' : session ? 'userDashboard' : 'discover')} aria-label="Go to discover">
            <span className="brand-mark"><Ticket size={17} strokeWidth={2.5} /></span>
            eventide
          </button>
          <nav className={`nav-links ${mobileMenuOpen ? 'mobile-open' : ''}`}>
            {profile?.role === 'organizer' ? (
              <>
                <button className={`nav-link ${view === 'organizerDashboard' ? 'active' : ''}`} onClick={() => navigate('organizerDashboard')}>Dashboard</button>
                <button className={`nav-link ${view === 'organizerEvents' ? 'active' : ''}`} onClick={() => navigate('organizerEvents')}>My events</button>
                <button className="nav-link" onClick={() => navigate('discover')}>Discover</button>
              </>
            ) : (
              <>
                {session && <button className={`nav-link ${view === 'userDashboard' ? 'active' : ''}`} onClick={() => navigate('userDashboard')}>Dashboard</button>}
                <button className={`nav-link ${view === 'discover' ? 'active' : ''}`} onClick={() => navigate('discover')}>Discover</button>
                <button className={`nav-link ${view === 'bookings' ? 'active' : ''}`} onClick={() => navigate('bookings')}>My bookings {session && activeBookingCount > 0 && <span className="booking-count">{activeBookingCount}</span>}</button>
              </>
            )}
          </nav>
          <div className="nav-actions">
            {session ? (
              <>
                <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-[var(--ink-600)]"><span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--primary-900)] text-white">{currentName.slice(0, 1).toUpperCase()}</span>{currentName.split(' ')[0]}</div>
                <button className="btn btn-ghost btn-sm" onClick={signOut}><LogOut size={14} /> Sign out</button>
              </>
            ) : (
              <>
                <button className="btn btn-secondary btn-sm" onClick={() => changeAuthMode('signin')}><LogIn size={14} /> Sign in</button>
                <button className="btn btn-ghost btn-sm" onClick={() => changeAuthMode('organizerSignup')}><Plus size={14} /> Host events</button>
                <button className="btn btn-primary btn-sm" onClick={() => changeAuthMode('signup')}>Join Eventide</button>
              </>
            )}
            <button className="btn btn-ghost btn-sm md:hidden" onClick={() => setMobileMenuOpen((open) => !open)} aria-label="Toggle menu"><Menu size={18} /></button>
          </div>
        </div>
      </header>

      <main>
        {view === 'auth' && authMode && <AuthModal mode={authMode} standalone onModeChange={changeAuthMode} onClose={() => navigate('discover', true)} onSubmit={handleAuth} />}
        {view === 'userDashboard' && profile?.role === 'user' && <AttendeeDashboard name={currentName} events={events} bookings={bookings} onBook={openBooking} onDetails={openEventDetails} onCancel={cancelBooking} onDiscover={() => navigate('discover')} />}
        {view === 'discover' && (
          <>
            <section className="hero">
              <div className="container hero-grid">
                <div>
                  <div className="eyebrow"><span className="eyebrow-dot" /> {getGreeting(currentName)}</div>
                  <h1 className="display">Make room for <span>something good.</span></h1>
                  <p className="hero-copy">Discover the concerts, conversations, and moments worth showing up for. Your next memorable night starts here.</p>
                  <div className="hero-note"><div className="avatar-stack"><span>AR</span><span>JM</span><span>SK</span><span>+</span></div><span><strong className="text-[var(--ink-950)]">12,000+</strong> people finding their people</span></div>
                  <button className="booking-spotlight" onClick={() => navigate('bookings')}><span className="booking-spotlight-icon"><Ticket size={16} /></span><span><small>{session ? 'Your booking desk' : 'Ready to make a plan?'}</small><strong>{session ? (activeBookingCount ? `${activeBookingCount} confirmed ${activeBookingCount === 1 ? 'booking' : 'bookings'}` : 'No bookings yet') : 'Sign in to see your bookings'}</strong></span><ArrowRight size={15} /></button>
                </div>
                {featuredEvent && <button className={`feature-card text-left art-${featuredEvent.visual_key}`} onClick={() => openEventDetails(featuredEvent)}>
                  <div className="feature-meta"><span className="pill">Featured this week</span><span className="mono">{featuredEvent.event_code}</span></div>
                  <div className="feature-content"><div className="eyebrow !text-white"><span className="eyebrow-dot !bg-white" /> {categoryLabels[featuredEvent.category]}</div><h2>{featuredEvent.name}</h2><p>{formatDate(featuredEvent.starts_at, { weekday: 'long', month: 'long', day: 'numeric' })} · {featuredEvent.venue}</p></div>
                  <span className="feature-arrow"><ArrowRight size={19} /></span>
                </button>}
              </div>
            </section>

            <section className="container">
              <div className="dashboard-grid">
                <div className="stat-card"><span className="stat-label">Live events</span><strong className="stat-value">{events.length}</strong><span className="stat-note">and more being added</span></div>
                <div className="stat-card"><span className="stat-label">Cities covered</span><strong className="stat-value">{cities || 0}</strong><span className="stat-note">across India</span></div>
                <div className="stat-card"><span className="stat-label">Seats open</span><strong className="stat-value">{totalSeats.toLocaleString()}</strong><span className="stat-note">ready when you are</span></div>
                <div className="stat-card"><span className="stat-label">For every mood</span><strong className="stat-value">{categories.length - 1}</strong><span className="stat-note">ways to spend your time</span></div>
              </div>

              <div className="section-head"><div><p className="section-kicker">The good stuff</p><h2 className="section-title">Find something to look forward to</h2></div><span className="mono text-xs text-[var(--ink-600)]">{filteredEvents.length.toString().padStart(2, '0')} results</span></div>
              <div className="category-rail"><div className="category-chips">{categories.map((item) => <button key={item} className={`category-chip ${category === item ? 'active' : ''}`} onClick={() => setCategory(item)}>{categoryLabels[item]}</button>)}</div><button className="surprise-button" onClick={() => filteredEvents.length && openEventDetails(filteredEvents[Math.floor(Math.random() * filteredEvents.length)])}><Heart size={14} /> Surprise me</button></div>
              <div className="filter-bar">
                <div className="search-wrap"><Search size={16} /><input className="field search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events, venues, cities..." /></div>
                <div className="filter-label"><SlidersHorizontal size={14} /> Refine</div>
                <input className="field filter-control" type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="Min ₹" aria-label="Minimum price" /><select className="field select filter-control" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} aria-label="Maximum price"><option value="">Any maximum</option><option value="500">Up to ₹500</option><option value="1000">Up to ₹1,000</option><option value="2000">Up to ₹2,000</option><option value="5000">Up to ₹5,000</option></select>
                <label className="date-range-filter">From<input className="field filter-control" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} aria-label="Start date" /></label>
                <label className="date-range-filter">To<input className="field filter-control" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} aria-label="End date" /></label>
                <select className="field select filter-control" value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort events"><option value="date">Soonest</option><option value="price">Price: low to high</option><option value="availability">Fewest seats left</option></select>
                {filtersActive && <button className="clear-filter" onClick={clearFilters}>Clear</button>}
              </div>
              {filteredEvents.length ? <div className="event-grid">{filteredEvents.map((event) => <EventCard key={event.id} event={event} onBook={openBooking} onDetails={openEventDetails} />)}</div> : events.length === 0 ? <div className="empty-state"><CalendarDays size={26} /><strong>No upcoming events yet.</strong><p className="mt-2 text-xs">Events created by organizers will appear here, ready to book.</p></div> : <div className="empty-state"><Search size={26} /><strong>No events match those filters.</strong><p className="mt-2 text-xs">Try widening your search or choosing another category.</p><button className="btn btn-secondary btn-sm mt-4" onClick={clearFilters}>Reset filters</button></div>}
            </section>
          </>
        )}

        {view === 'bookings' && <BookingsPage bookings={bookings} onCancel={cancelBooking} onDiscover={() => navigate('discover')} />}
        {view === 'organizerDashboard' && profile?.role === 'organizer' && <OrganizerDashboard summary={organizerSummary} events={organizerSummary?.upcomingEvents || managedEvents} onManageEvents={() => navigate('organizerEvents')} onNewEvent={newEvent} />}
        {view === 'organizerEvents' && profile?.role === 'organizer' && <OrganizerPage events={managedEvents} form={eventForm} editingEventId={editingEventId} onChange={updateEventForm} onSubmit={submitEvent} onNew={newEvent} onEdit={editEvent} onDelete={deleteEvent} onAddSeats={addSeats} onReset={() => { setEventForm(emptyEvent); setEditingEventId(null); setRouteEditEventId(null); window.history.replaceState({}, '', '/organizer/events'); }} />}
        {view === 'notFound' && <section className="container page-header"><div className="eyebrow"><span className="eyebrow-dot" /> Lost in the crowd</div><h1 className="display">That page isn't here.</h1><p>Try heading back to discover the next event worth showing up for.</p><button className="btn btn-primary mt-6" onClick={() => navigate('discover')}>Explore events <ArrowRight size={15} /></button></section>}
      </main>

      <footer className="footer"><div className="container footer-inner"><span>© 2027 Eventide. Make time for what matters.</span><span className="mono">EVERY NIGHT IS A STORY</span></div></footer>

      {selectedEvent && <EventDetailsModal event={selectedEvent} onClose={closeEventDetails} onBook={(event) => { closeEventDetails(); openBooking(event); }} />}
      {bookingEvent && <BookingModal event={bookingEvent} onClose={() => setBookingEvent(null)} onConfirm={confirmBooking} />}
      {toast && <div className="toast"><Check size={16} /> {toast}</div>}
    </div>
  );
}

function EventCard({ event, onBook, onDetails }) {
  const isSoldOut = Number(event.seats_available) === 0;
  const hasStarted = new Date(event.starts_at) <= new Date();
  const unavailable = isSoldOut || hasStarted;
  const lowSeats = Number(event.seats_available) < 30;
  return (
    <article className="event-card">
      <div className={`event-art art-${event.visual_key}`}>
        <div className="event-top"><span className="pill">{categoryLabels[event.category]}</span><span className="event-code mono">{event.event_code}</span></div>
        <div className="art-date"><strong>{formatDate(event.starts_at, { day: '2-digit' })}</strong><span>{formatDate(event.starts_at, { month: 'short', year: 'numeric' })}</span></div>
      </div>
      <div className="event-body"><div className="event-title-row"><h3>{event.name}</h3><button className="details-button" onClick={(clickEvent) => { clickEvent.stopPropagation(); onDetails(event); }} aria-label={`View details for ${event.name}`}><Info size={15} /></button></div><div className="event-venue"><MapPin size={13} /> {event.venue}</div><p className="event-description">{event.description}</p><div className="event-footer"><div className="price"><strong>{formatCurrency(event.ticket_price)}</strong><span>per ticket</span></div><div className="text-right"><span className={`seats block mb-2 ${isSoldOut ? 'sold' : lowSeats ? 'low' : ''}`}>{isSoldOut ? 'Sold out' : `${event.seats_available} seats left`}</span><button className="btn btn-primary btn-sm" disabled={unavailable} onClick={(clickEvent) => { clickEvent.stopPropagation(); onBook(event); }}>{unavailable ? (isSoldOut ? 'Sold out' : 'Started') : 'Book now'} {!unavailable && <ArrowRight size={13} />}</button></div></div></div>
    </article>
  );
}

function EventDetailsModal({ event, onClose, onBook }) {
  const isSoldOut = Number(event.seats_available) === 0;
  const hasStarted = new Date(event.starts_at) <= new Date();
  const unavailable = isSoldOut || hasStarted;
  const remainingPercent = Math.max(0, Math.min(100, (Number(event.seats_available) / Number(event.total_seats)) * 100));
  return <div className="overlay" onMouseDown={(mouseEvent) => mouseEvent.target === mouseEvent.currentTarget && onClose()}><div className="modal modal-wide detail-modal"><button className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><div className={`detail-art art-${event.visual_key}`}><span className="pill">{categoryLabels[event.category]}</span><span className="mono">{event.event_code}</span><div className="detail-art-date"><strong>{formatDate(event.starts_at, { day: '2-digit' })}</strong><span>{formatDate(event.starts_at, { month: 'long', year: 'numeric' })}</span></div></div><div className="detail-content"><div className="eyebrow"><Sparkles size={14} /> Worth showing up for</div><h2>{event.name}</h2><p className="modal-subtitle">{event.description}</p><div className="detail-facts"><div><CalendarDays size={16} /><span>{formatLongDate(event.starts_at)}</span></div><div><Clock3 size={16} /><span>{formatTime(event.starts_at)}</span></div><div><MapPin size={16} /><span>{event.venue}</span></div></div><div className="capacity-block"><div><strong>{isSoldOut ? 'Sold out' : `${event.seats_available} seats remaining`}</strong><span>{event.total_seats} total seats</span></div><div className="capacity-track"><span style={{ width: `${remainingPercent}%` }} /></div></div><div className="modal-footer"><div className="detail-price"><span>Tickets from</span><strong>{formatCurrency(event.ticket_price)}</strong></div><button className="btn btn-primary" disabled={unavailable} onClick={() => onBook(event)}>{isSoldOut ? 'Sold out' : hasStarted ? 'Event started' : 'Choose tickets'} <ArrowRight size={15} /></button></div></div></div></div>;
}

function AttendeeDashboard({ name, events, bookings, onBook, onDetails, onCancel, onDiscover }) {
  const confirmedBookings = bookings.filter((booking) => booking.status === 'confirmed');
  const reservedTickets = confirmedBookings.reduce((total, booking) => total + Number(booking.tickets), 0);

  return (
    <section className="container page-header attendee-dashboard">
      <div className="attendee-dashboard-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> Your Eventide</div>
          <h1 className="display">Welcome back{name ? `, ${name.split(' ')[0]}` : ''}.</h1>
          <p>Discover an event, book your tickets, and keep all your plans together.</p>
        </div>
        <button className="btn btn-primary" onClick={onDiscover}>Explore all events <ArrowRight size={14} /></button>
      </div>

      <div className="attendee-dashboard-stats">
        <div className="stat-card"><span className="stat-label">Upcoming events</span><strong className="stat-value">{events.length}</strong><span className="stat-note">ready to discover</span></div>
        <div className="stat-card"><span className="stat-label">Active bookings</span><strong className="stat-value">{confirmedBookings.length}</strong><span className="stat-note">confirmed plans</span></div>
        <div className="stat-card"><span className="stat-label">Tickets reserved</span><strong className="stat-value">{reservedTickets}</strong><span className="stat-note">across your bookings</span></div>
      </div>

      <section className="attendee-dashboard-section">
        <div className="section-head">
          <div><p className="section-kicker">Find your next plan</p><h2 className="section-title">Upcoming events</h2></div>
          <button className="section-link" onClick={onDiscover}>Browse events <ArrowRight size={14} /></button>
        </div>
        {events.length ? (
          <div className="event-grid">
            {events.map((event) => <EventCard key={event.id} event={event} onBook={onBook} onDetails={onDetails} />)}
          </div>
        ) : (
          <div className="empty-state"><CalendarDays size={26} /><strong>No upcoming events yet.</strong><p className="mt-2 text-xs">Events published by organizers will appear here, ready to book.</p></div>
        )}
      </section>

      <section className="attendee-dashboard-section">
        <div className="section-head">
          <div><p className="section-kicker">Your plans</p><h2 className="section-title">All my bookings</h2></div>
          <span className="mono text-xs text-[var(--ink-600)]">{bookings.length} total</span>
        </div>
        {bookings.length ? (
          <div className="booking-list">{bookings.map((booking) => <BookingRow key={booking.id} booking={booking} onCancel={onCancel} />)}</div>
        ) : (
          <div className="empty-state"><Ticket size={26} /><strong>Your bookings will show up here.</strong><p className="mt-2 text-xs">Choose an event above and reserve tickets to get started.</p></div>
        )}
      </section>
    </section>
  );
}

function BookingsPage({ bookings, onCancel, onDiscover }) {
  const confirmedCount = bookings.filter((booking) => booking.status === 'confirmed').length;
  const ticketCount = bookings.reduce((total, booking) => total + (booking.status === 'confirmed' ? Number(booking.tickets) : 0), 0);
  return (
    <section className="container page-header">
      <div className="eyebrow"><span className="eyebrow-dot" /> Your plans</div>
      <h1 className="display">My bookings</h1>
      <p>Everything you have reserved, in one calm little place.</p>
      {bookings.length > 0 && <div className="booking-summary-stats"><div><strong>{confirmedCount}</strong><span>upcoming bookings</span></div><div><strong>{ticketCount}</strong><span>tickets reserved</span></div></div>}
      <div className="mt-10">{bookings.length ? <div className="booking-list">{bookings.map((booking) => <BookingRow key={booking.id} booking={booking} onCancel={onCancel} />)}</div> : <div className="empty-state"><CalendarDays size={26} /><strong>Your next story is waiting.</strong><p className="mt-2 text-xs">Browse the discover page and reserve something worth remembering.</p><button className="btn btn-primary btn-sm mt-4" onClick={onDiscover}>Explore events <ArrowRight size={14} /></button></div>}</div>
    </section>
  );
}

function BookingRow({ booking, onCancel }) {
  const event = booking.events;
  const canCancel = booking.status === 'confirmed' && event && new Date(event.starts_at) > new Date();
  return <div className="booking-row"><div className="booking-icon"><Ticket size={21} /></div><div><h3>{event?.name || 'Event booking'}</h3><p>{event?.venue} · {event?.starts_at && formatLongDate(event.starts_at)} at {event?.starts_at && formatTime(event.starts_at)}</p></div><div className="booking-meta"><strong>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</strong><span>{formatCurrency(booking.total_price)}</span></div><div className="text-right"><span className={`status ${booking.status === 'cancelled' ? 'cancelled' : ''}`}>{booking.status}</span>{canCancel && <button className="btn btn-ghost btn-sm mt-2" onClick={() => onCancel(booking.id)}>Cancel booking</button>}</div></div>;
}

function OrganizerDashboard({ summary, events, onManageEvents, onNewEvent }) {
  const stats = summary?.stats;
  const metrics = [
    { label: 'Upcoming events', value: stats?.upcomingEvents, note: 'currently published' },
    { label: 'Seats available', value: stats?.seatsAvailable, note: 'across upcoming events' },
    { label: 'Seats reserved', value: stats?.seatsReserved, note: 'capacity already booked' },
    { label: 'Confirmed bookings', value: stats?.confirmedBookings, note: 'active ticket orders' },
  ];

  return (
    <section className="container page-header admin-dashboard">
      <div className="admin-dashboard-heading">
        <div>
          <div className="eyebrow"><CalendarDays size={14} /> Organizer workspace</div>
          <h1 className="display">Your organizer dashboard</h1>
          <p>Create and manage your events, track ticket capacity, and follow your bookings.</p>
        </div>
        <div className="admin-dashboard-actions">
          <button className="btn btn-secondary" onClick={onManageEvents}>Manage events <ArrowRight size={14} /></button>
          <button className="btn btn-primary" onClick={onNewEvent}><Plus size={14} /> Create event</button>
        </div>
      </div>

      <div className="admin-dashboard-stats">
        {metrics.map((metric) => (
          <div className="stat-card" key={metric.label}>
            <span className="stat-label">{metric.label}</span>
            <strong className="stat-value">{metric.value === undefined ? '—' : Number(metric.value).toLocaleString()}</strong>
            <span className="stat-note">{metric.note}</span>
          </div>
        ))}
      </div>

      <div className="admin-dashboard-panel panel">
        <div className="admin-dashboard-panel-heading">
          <div>
            <span className="section-kicker">Your calendar</span>
            <h2>Upcoming events</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onManageEvents}>View all <ArrowRight size={13} /></button>
        </div>
        {events.length ? (
          <div className="admin-dashboard-events">
            {events.slice(0, 5).map((event) => (
              <div className="admin-dashboard-event" key={event.id}>
                <span className={`admin-event-marker art-${event.visual_key}`}><CalendarDays size={16} /></span>
                <div className="admin-dashboard-event-info">
                  <strong>{event.name}</strong>
                  <span>{formatDate(event.starts_at, { month: 'short', day: 'numeric', year: 'numeric' })} · {event.venue}</span>
                </div>
                <div className="admin-dashboard-capacity">
                  <strong>{Number(event.seats_available).toLocaleString()}</strong>
                  <span>seats left</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <CalendarDays size={24} />
            <strong>No upcoming events yet.</strong>
            <p>Publish your first event to start the calendar.</p>
            <button className="btn btn-primary btn-sm mt-4" onClick={onNewEvent}>Create an event <ArrowRight size={13} /></button>
          </div>
        )}
      </div>
    </section>
  );
}

function OrganizerPage({ events, form, editingEventId, onChange, onSubmit, onNew, onEdit, onDelete, onAddSeats, onReset }) {
  const [seatEvent, setSeatEvent] = useState(null);
  const [seatCount, setSeatCount] = useState('50');
  const [seatError, setSeatError] = useState('');
  const [addingSeats, setAddingSeats] = useState(false);
  const seatsAvailable = events.reduce((total, event) => total + Number(event.seats_available), 0);
  const seatsBooked = events.reduce((total, event) => total + Number(event.total_seats) - Number(event.seats_available), 0);

  const submitSeats = async (submitEvent) => {
    submitEvent.preventDefault();
    const amount = Number(seatCount);
    if (!Number.isInteger(amount) || amount < 1) {
      setSeatError('Enter a whole number of at least one seat.');
      return;
    }
    setAddingSeats(true);
    const succeeded = await onAddSeats(seatEvent, amount);
    setAddingSeats(false);
    if (succeeded) {
      setSeatEvent(null);
      setSeatError('');
    }
  };

  return (
    <section className="container page-header">
      <div className="eyebrow"><CalendarDays size={14} /> Organizer workspace</div>
      <h1 className="display">Manage your events</h1>
      <p>Create, update, and manage ticket inventory for your upcoming events.</p>
      <div className="admin-stats">
        <div className="stat-card"><span className="stat-label">Upcoming events</span><strong className="stat-value">{events.length}</strong><span className="stat-note">published on Eventide</span></div>
        <div className="stat-card"><span className="stat-label">Seats available</span><strong className="stat-value">{seatsAvailable.toLocaleString()}</strong><span className="stat-note">across upcoming events</span></div>
        <div className="stat-card"><span className="stat-label">Seats reserved</span><strong className="stat-value">{seatsBooked.toLocaleString()}</strong><span className="stat-note">capacity already booked</span></div>
      </div>
      <div className="admin-layout mt-10">
        <div className="panel">
          <div className="admin-form-heading"><h2>{editingEventId ? 'Edit event' : 'Publish an event'}</h2>{editingEventId && <button className="btn btn-ghost btn-sm" type="button" onClick={onNew}>New event</button>}</div>
          <form className="form-stack" onSubmit={onSubmit}>
            <label className="form-label">Event code<input className="field" required value={form.event_code} onChange={(event) => onChange('event_code', event.target.value.toUpperCase())} placeholder="EVT-006" /></label>
            <label className="form-label">Event name<input className="field" required value={form.name} onChange={(event) => onChange('name', event.target.value)} placeholder="A night to remember" /></label>
            <label className="form-label">Venue<input className="field" required value={form.venue} onChange={(event) => onChange('venue', event.target.value)} placeholder="Venue, City" /></label>
            <label className="form-label">Category<select className="field select" value={form.category} onChange={(event) => onChange('category', event.target.value)}>{categories.filter((item) => item !== 'all').map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}</select></label>
            <label className="form-label">Date and time<input className="field" required type="datetime-local" value={form.starts_at} onChange={(event) => onChange('starts_at', event.target.value)} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="form-label">Ticket price<input className="field" required min="0" type="number" value={form.ticket_price} onChange={(event) => onChange('ticket_price', event.target.value)} placeholder="50" /></label>
              <label className="form-label">Total seats<input className="field" required min="1" type="number" value={form.total_seats} onChange={(event) => { onChange('total_seats', event.target.value); if (!editingEventId) onChange('seats_available', event.target.value); }} placeholder="250" /></label>
            </div>
            <label className="form-label">Artwork style<select className="field select" value={form.visual_key} onChange={(event) => onChange('visual_key', event.target.value)}>{['coral', 'blue', 'amber', 'mint', 'sand', 'midnight'].map((style) => <option key={style} value={style}>{style[0].toUpperCase() + style.slice(1)}</option>)}</select></label>
            <label className="form-label">Description<textarea className="field h-24 resize-none py-3" required value={form.description} onChange={(event) => onChange('description', event.target.value)} placeholder="Tell people why this one matters." /></label>
            <div className="flex gap-2"><button className="btn btn-primary flex-1" type="submit">{editingEventId ? 'Save changes' : 'Publish event'} <ArrowRight size={14} /></button>{editingEventId && <button className="btn btn-secondary" type="button" onClick={onReset}>Cancel</button>}</div>
          </form>
        </div>
        <div className="panel">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="mb-1">Calendar</h2><p className="m-0 text-xs text-[var(--ink-600)]">{events.length} active events</p></div><div className="flex items-center gap-2"><span className="pill bg-[var(--paper-100)] text-[var(--primary-700)]">Live</span><button className="btn btn-primary btn-sm" type="button" onClick={onNew}>New event <Plus size={13} /></button></div></div>
          <div className="admin-event-list">{events.length ? events.map((event) => <div className="admin-event" key={event.id}><div><h3>{event.name}</h3><p>{formatDate(event.starts_at, { month: 'short', day: 'numeric', year: 'numeric' })} · {event.seats_available}/{event.total_seats} seats</p></div><div className="admin-actions"><button className="btn btn-secondary btn-sm" onClick={() => { setSeatEvent(event); setSeatCount('50'); setSeatError(''); }}><Plus size={13} /> Seats</button><button className="btn btn-ghost btn-sm" onClick={() => onEdit(event)} aria-label={`Edit ${event.name}`}><Edit3 size={14} /></button><button className="btn btn-ghost btn-sm" onClick={() => onDelete(event.id)} aria-label={`Delete ${event.name}`}><Trash2 size={14} /></button></div></div>) : <div className="empty-state"><CalendarDays size={24} /><strong>No upcoming events yet.</strong><p>Publish your first event to start the calendar.</p></div>}</div>
        </div>
      </div>
      {seatEvent && <div className="overlay" onMouseDown={(mouseEvent) => mouseEvent.target === mouseEvent.currentTarget && setSeatEvent(null)}><form className="modal form-stack" onSubmit={submitSeats}><button className="modal-close" type="button" onClick={() => setSeatEvent(null)} aria-label="Close"><X size={17} /></button><div className="eyebrow"><Plus size={14} /> Capacity update</div><h2 className="mt-3">Add seats</h2><p className="modal-subtitle">{seatEvent.name} currently has {seatEvent.seats_available} seats available.</p><label className="form-label">Number of seats<input className="field" type="number" min="1" step="1" required value={seatCount} onChange={(event) => { setSeatCount(event.target.value); setSeatError(''); }} /></label>{seatError && <p className="form-error">{seatError}</p>}<div className="modal-footer"><button className="btn btn-secondary" type="button" onClick={() => setSeatEvent(null)}>Cancel</button><button className="btn btn-primary" type="submit" disabled={addingSeats}>{addingSeats ? 'Adding seats...' : 'Confirm'} <Check size={14} /></button></div></form></div>}
    </section>
  );
}

function AuthModal({ mode, onModeChange, onClose, onSubmit, standalone = false }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isSignup = ['signup', 'organizerSignup'].includes(mode);
  const isOrganizer = ['organizerSignup', 'organizerSignin'].includes(mode);
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const result = await onSubmit({ mode, name, email, password });
      if (result) setMessage(result);
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Please check your details and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={standalone ? 'auth-page-shell' : 'overlay'} onMouseDown={(event) => !standalone && event.target === event.currentTarget && onClose()}>
      <div className={`modal ${standalone ? 'auth-page-card' : ''}`}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button>
        <div className="brand mb-6"><span className="brand-mark"><Ticket size={17} /></span> eventide</div>
        <div className="eyebrow">{isOrganizer ? 'Event organizer' : 'Attendee account'}</div>
        <h2 className="mt-3">{isSignup ? `Create your ${isOrganizer ? 'organizer' : 'attendee'} account.` : isOrganizer ? 'Welcome back, organizer.' : 'Welcome back.'}</h2>
        <p className="modal-subtitle">{isSignup ? isOrganizer ? 'Publish events, manage ticket inventory, and track bookings for events you create.' : 'Create an account to discover events and manage your bookings.' : isOrganizer ? 'Sign in to create and manage your own events.' : 'Sign in to explore events, reserve tickets, and manage your bookings.'}</p>
        <form className="form-stack" onSubmit={submit}>
          {isSignup && <label className="form-label">Your name<input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" required /></label>}
          <label className="form-label">Email address<input className="field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
          <label className="form-label">Password<input className="field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="6+ characters" minLength="6" required /></label>
          {error && <p className="form-error">{error}</p>}
          {message && <p className="rounded-lg bg-[var(--paper-100)] px-3 py-2 text-[11px] text-[var(--success-400)]">{message}</p>}
          <button className="btn btn-primary mt-2 w-full" disabled={submitting}>{submitting ? 'Please wait...' : isSignup ? `Create ${isOrganizer ? 'organizer' : 'attendee'} account` : 'Sign in'} <ArrowRight size={14} /></button>
        </form>
        <p className="modal-note">{isOrganizer ? 'Organizer permissions apply only to events you create.' : 'Your account keeps your tickets and plans in sync.'}</p>
        <button className="auth-switch" onClick={() => {
          setError('');
          setMessage('');
          onModeChange(isOrganizer ? isSignup ? 'organizerSignin' : 'organizerSignup' : isSignup ? 'signin' : 'signup');
        }}>
          {isOrganizer ? isSignup ? 'Already an organizer? Sign in' : 'New to hosting? Create an organizer account' : isSignup ? 'Already have an attendee account? Sign in' : 'New to Eventide? Create an attendee account'}
        </button>
        {!isOrganizer && <button className="auth-switch" onClick={() => { setError(''); setMessage(''); onModeChange(isSignup ? 'organizerSignup' : 'organizerSignin'); }}>{isSignup ? 'Want to host events? Create an organizer account' : 'Event organizer? Sign in here'}</button>}
        {isOrganizer && <button className="auth-switch" onClick={() => { setError(''); setMessage(''); onModeChange(isSignup ? 'signup' : 'signin'); }}>Attending events instead? {isSignup ? 'Create an attendee account' : 'Sign in as an attendee'}</button>}
      </div>
    </div>
  );
}

function BookingModal({ event, onClose, onConfirm }) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const maxTickets = Math.min(Number(event.seats_available), 10);
  const total = Number(event.ticket_price) * tickets;
  const confirm = async () => {
    setSubmitting(true);
    await onConfirm(tickets);
    setSubmitting(false);
  };
  return <div className="overlay" onMouseDown={(mouseEvent) => mouseEvent.target === mouseEvent.currentTarget && onClose()}><div className="modal"><button className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><div className="eyebrow"><Sparkles size={14} /> Reserve your place</div><h2 className="mt-3">{event.name}</h2><p className="modal-subtitle"><CalendarDays size={13} className="mr-1 inline" /> {formatLongDate(event.starts_at)} · {formatTime(event.starts_at)}<br /><MapPin size={13} className="mr-1 mt-2 inline" /> {event.venue}</p><div className="booking-summary"><div><h3>{categoryLabels[event.category]}</h3><p>{event.seats_available} seats available</p></div><span className="pill bg-[var(--primary-900)] text-white">{event.event_code}</span></div><div className="quantity"><span className="quantity-label">How many tickets?</span><div className="stepper"><button onClick={() => setTickets((count) => Math.max(1, count - 1))} disabled={tickets <= 1} aria-label="Remove ticket"><Minus size={14} /></button><strong>{tickets}</strong><button onClick={() => setTickets((count) => Math.min(maxTickets, count + 1))} disabled={tickets >= maxTickets} aria-label="Add ticket"><Plus size={14} /></button></div></div><div className="total-row"><span>Total today</span><strong>{formatCurrency(total)}</strong></div><div className="modal-footer"><button className="btn btn-secondary" onClick={onClose}>Keep browsing</button><button className="btn btn-primary" onClick={confirm} disabled={submitting}>{submitting ? 'Confirming...' : 'Confirm booking'} <Check size={14} /></button></div></div></div>;
}

export default App;
