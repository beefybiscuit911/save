/* ── Aura Ticket System — Data Layer (localStorage) ── */

const DB = {
  EVENTS: 'aura_events',
  RESERVATIONS: 'aura_reservations',
  ADMIN_SESSION: 'aura_admin_session',
  ADMIN_USER: 'admin',
  ADMIN_PASS: 'aura2026',
};

/* ── Helpers ── */
function generateId() { return Date.now().toString(36) + Math.random().toString(36).substr(2, 6); }

function getStore(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; }
  catch { return []; }
}
function setStore(key, data) { localStorage.setItem(key, JSON.stringify(data)); }

/* ── Events CRUD ── */
function getAllEvents() { return getStore(DB.EVENTS); }

function getEvent(id) { return getAllEvents().find(e => e.id === id) || null; }

function getUpcomingEvents() {
  const now = new Date().toISOString().split('T')[0];
  return getAllEvents().filter(e => e.date >= now).sort((a, b) => a.date.localeCompare(b.date));
}

function saveEvent(eventData) {
  const events = getAllEvents();
  if (eventData.id) {
    const idx = events.findIndex(e => e.id === eventData.id);
    if (idx !== -1) { events[idx] = { ...events[idx], ...eventData, updatedAt: new Date().toISOString() }; }
  } else {
    eventData.id = generateId();
    eventData.createdAt = new Date().toISOString();
    eventData.seats = generateSeatsFromBlocks(eventData.blocks || []);
    events.push(eventData);
  }
  setStore(DB.EVENTS, events);
  return eventData;
}

function deleteEvent(id) {
  const events = getAllEvents().filter(e => e.id !== id);
  setStore(DB.EVENTS, events);
  // Also delete associated reservations
  const reservations = getAllReservations().filter(r => r.eventId !== id);
  setStore(DB.RESERVATIONS, reservations);
}

function updateEventSeats(eventId, seats) {
  const events = getAllEvents();
  const idx = events.findIndex(e => e.id === eventId);
  if (idx !== -1) { events[idx].seats = seats; setStore(DB.EVENTS, events); }
}

/* ── Seat Generation ── */
function generateSeatsFromBlocks(blocks) {
  const seats = [];
  const rowLabels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let globalRowIdx = 0;
  blocks.forEach(block => {
    for (let r = 0; r < block.rows; r++) {
      for (let s = 1; s <= block.seatsPerRow; s++) {
        seats.push({
          id: `${block.name}-${rowLabels[globalRowIdx] || globalRowIdx}-${s}`,
          block: block.name,
          row: rowLabels[globalRowIdx] || String(globalRowIdx),
          number: s,
          price: block.price,
          color: block.color,
          status: 'available' // available, reserved, disabled
        });
      }
      globalRowIdx++;
    }
  });
  return seats;
}

/* ── Reservations CRUD ── */
function getAllReservations() { return getStore(DB.RESERVATIONS); }

function getReservationsByEvent(eventId) { return getAllReservations().filter(r => r.eventId === eventId); }

function createReservation(data) {
  const reservation = {
    id: 'RES-' + generateId().toUpperCase(),
    eventId: data.eventId,
    firstName: data.firstName,
    surname: data.surname,
    phone: data.phone,
    seatIds: data.seatIds,
    totalPrice: data.totalPrice,
    bookingDate: new Date().toISOString(),
    status: 'confirmed'
  };
  const reservations = getAllReservations();
  reservations.push(reservation);
  setStore(DB.RESERVATIONS, reservations);

  // Mark seats as reserved
  const events = getAllEvents();
  const evtIdx = events.findIndex(e => e.id === data.eventId);
  if (evtIdx !== -1) {
    events[evtIdx].seats.forEach(seat => {
      if (data.seatIds.includes(seat.id)) { seat.status = 'reserved'; }
    });
    setStore(DB.EVENTS, events);
  }
  return reservation;
}

function cancelReservation(resId) {
  const reservations = getAllReservations();
  const res = reservations.find(r => r.id === resId);
  if (!res) return;
  res.status = 'cancelled';
  setStore(DB.RESERVATIONS, reservations);

  // Free seats
  const events = getAllEvents();
  const evtIdx = events.findIndex(e => e.id === res.eventId);
  if (evtIdx !== -1) {
    events[evtIdx].seats.forEach(seat => {
      if (res.seatIds.includes(seat.id)) { seat.status = 'available'; }
    });
    setStore(DB.EVENTS, events);
  }
}

/* ── Admin Auth ── */
function adminLogin(user, pass) {
  if (user === DB.ADMIN_USER && pass === DB.ADMIN_PASS) {
    sessionStorage.setItem(DB.ADMIN_SESSION, 'true');
    return true;
  }
  return false;
}
function isAdminLoggedIn() { return sessionStorage.getItem(DB.ADMIN_SESSION) === 'true'; }
function adminLogout() { sessionStorage.removeItem(DB.ADMIN_SESSION); }

/* ── Stats ── */
function getStats() {
  const events = getAllEvents();
  const reservations = getAllReservations().filter(r => r.status === 'confirmed');
  const totalRevenue = reservations.reduce((sum, r) => sum + r.totalPrice, 0);
  const totalSeats = events.reduce((sum, e) => sum + (e.seats ? e.seats.length : 0), 0);
  const bookedSeats = events.reduce((sum, e) => sum + (e.seats ? e.seats.filter(s => s.status === 'reserved').length : 0), 0);
  return { totalEvents: events.length, totalReservations: reservations.length, totalRevenue, totalSeats, bookedSeats };
}

/* ── Demo Data Seed ── */
function seedDemoData() {
  if (getAllEvents().length > 0) return;
  const demoEvents = [
    {
      id: 'demo1',
      name: 'Kuğu Gölü — Yıl Sonu Gösterisi',
      description: 'Aura Sahne Sanatları bale öğrencilerinin muhteşem yıl sonu performansı. Klasik Kuğu Gölü balesinin modern yorumu.',
      date: '2026-06-15',
      time: '19:00',
      venue: 'Aura Sahne — Ana Salon',
      posterUrl: 'https://images.unsplash.com/photo-1518834107812-67b0b7c58434?w=600&h=400&fit=crop',
      blocks: [
        { name: 'VIP', rows: 2, seatsPerRow: 10, price: 500, color: '#d4a843' },
        { name: 'Orkestra', rows: 4, seatsPerRow: 14, price: 300, color: '#5b7fc7' },
        { name: 'Balkon', rows: 3, seatsPerRow: 16, price: 150, color: '#6bb87b' }
      ],
      createdAt: new Date().toISOString()
    },
    {
      id: 'demo2',
      name: 'Ritim ve Hareket — Dans Gösterisi',
      description: 'Hip-hop, K-pop ve modern dans öğrencilerimizin ortak sahne performansı.',
      date: '2026-07-20',
      time: '20:00',
      venue: 'Aura Sahne — Ana Salon',
      posterUrl: 'https://images.unsplash.com/photo-1547153760-18fc86324498?w=600&h=400&fit=crop',
      blocks: [
        { name: 'VIP', rows: 2, seatsPerRow: 8, price: 400, color: '#d4a843' },
        { name: 'Orkestra', rows: 3, seatsPerRow: 12, price: 250, color: '#5b7fc7' },
        { name: 'Balkon', rows: 4, seatsPerRow: 14, price: 120, color: '#6bb87b' }
      ],
      createdAt: new Date().toISOString()
    },
    {
      id: 'demo3',
      name: 'Müzik Resitali — Piyano & Keman',
      description: 'Piyano ve keman öğrencilerimizin yıl sonu resitali. Klasik ve modern eserlerden seçki.',
      date: '2026-08-10',
      time: '18:30',
      venue: 'Aura Sahne — Küçük Salon',
      posterUrl: 'https://images.unsplash.com/photo-1514119412350-e174d90d585e?w=600&h=400&fit=crop',
      blocks: [
        { name: 'Ön Sıra', rows: 2, seatsPerRow: 8, price: 350, color: '#d4a843' },
        { name: 'Arka Sıra', rows: 3, seatsPerRow: 10, price: 200, color: '#5b7fc7' }
      ],
      createdAt: new Date().toISOString()
    }
  ];
  demoEvents.forEach(evt => {
    evt.seats = generateSeatsFromBlocks(evt.blocks);
    // Reserve some demo seats
    if (evt.id === 'demo1') {
      const toReserve = evt.seats.filter(s => s.block === 'VIP').slice(0, 5);
      toReserve.forEach(s => s.status = 'reserved');
    }
  });
  setStore(DB.EVENTS, demoEvents);

  // Demo reservation
  const demoRes = [{
    id: 'RES-DEMO001',
    eventId: 'demo1',
    firstName: 'Ayşe',
    surname: 'Yılmaz',
    phone: '0532 123 45 67',
    seatIds: ['VIP-A-1', 'VIP-A-2'],
    totalPrice: 1000,
    bookingDate: '2026-05-01T14:30:00.000Z',
    status: 'confirmed'
  }, {
    id: 'RES-DEMO002',
    eventId: 'demo1',
    firstName: 'Mehmet',
    surname: 'Kara',
    phone: '0545 987 65 43',
    seatIds: ['VIP-A-3', 'VIP-A-4', 'VIP-A-5'],
    totalPrice: 1500,
    bookingDate: '2026-05-03T10:15:00.000Z',
    status: 'confirmed'
  }];
  setStore(DB.RESERVATIONS, demoRes);
}

/* ── Toast Notification ── */
function showToast(message, type = 'success') {
  let toast = document.getElementById('app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = 'toast ' + type;
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => toast.classList.remove('show'), 3000);
}

/* ── CSV Export ── */
function exportReservationsCSV(eventId) {
  let reservations = eventId ? getReservationsByEvent(eventId) : getAllReservations();
  if (!reservations.length) { showToast('Dışa aktarılacak rezervasyon yok', 'error'); return; }
  const headers = ['Rezervasyon No', 'Etkinlik', 'Ad', 'Soyad', 'Telefon', 'Koltuklar', 'Toplam', 'Tarih', 'Durum'];
  const rows = reservations.map(r => {
    const evt = getEvent(r.eventId);
    return [r.id, evt ? evt.name : '-', r.firstName, r.surname, r.phone, r.seatIds.join('; '), r.totalPrice + ' TL', new Date(r.bookingDate).toLocaleDateString('tr-TR'), r.status];
  });
  const csv = [headers, ...rows].map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'rezervasyonlar.csv'; a.click();
  URL.revokeObjectURL(url);
  showToast('CSV dosyası indirildi');
}

// Auto-seed on load
seedDemoData();
