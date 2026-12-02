// Sample "Who reserved" rows, used until the reservations table (migration 012) is merged.
// Same shape as each item of trip.reservations from GET /api/organizer/dashboard.
// Once reservations are real, set USE_MOCK_RESERVATIONS to false (or delete this file).

export const USE_MOCK_RESERVATIONS = true

const SAMPLE = [
  [
    {
      id: 'm1',
      name: 'Karim Alaoui',
      email: 'karim.alaoui@gmail.com',
      phone: '+212 661 234 567',
      seats: 2,
      needs: ['Wheelchair & mobility access'],
      note: 'Travelling with my wife. I need a roll-in shower.',
      reserved_at: '2026-11-28T10:15:00Z',
    },
    {
      id: 'm2',
      name: 'Salma Idrissi',
      email: 'salma.idrissi@outlook.com',
      phone: '+212 670 112 233',
      seats: 1,
      needs: ['Visual assistance & audio guides'],
      note: null,
      reserved_at: '2026-11-30T16:40:00Z',
    },
  ],
  [
    {
      id: 'm3',
      name: 'Youssef Benali',
      email: 'y.benali@gmail.com',
      phone: '+212 655 908 776',
      seats: 3,
      needs: ['Deaf & sign language support', 'Sensory-friendly'],
      note: 'Our son is deaf, he signs in Moroccan Sign Language.',
      reserved_at: '2026-12-01T09:05:00Z',
    },
  ],
]

// gives the first trips sample reservations and recounts the totals to match
export function withMockReservations({ totals, trips }) {
  if (!USE_MOCK_RESERVATIONS) return { totals, trips, isSample: false }

  const filled = trips.map((trip, i) => {
    const sample = SAMPLE[i] ?? []
    const seats = sample.reduce((sum, r) => sum + r.seats, 0)
    return sample.length
      ? { ...trip, reservations: sample, spots_reserved: seats, spots_left: trip.total_spots - seats }
      : trip
  })

  return {
    isSample: true,
    trips: filled,
    totals: {
      published_trips: filled.length,
      reservations: filled.reduce((sum, t) => sum + t.reservations.length, 0),
      spots_left: filled.reduce((sum, t) => sum + t.spots_left, 0),
    },
  }
}