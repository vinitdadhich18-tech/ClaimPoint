export const MOCK_CATEGORIES = [
  'ID & Cards',
  'Electronics',
  'Wallets & Bags',
  'Books & Stationery',
  'Accessories',
  'Other Items',
];

export const MOCK_LOCATIONS = [
  { id: 'loc-library', name: 'Central Library' },
  { id: 'loc-cafeteria', name: 'Main Cafeteria' },
  { id: 'loc-admin', name: 'Admin Block' },
];

export const MOCK_REPORTS = [
  {
    _id: 'report:101',
    kind: 'found',
    itemName: 'Matte Black Scientific Calculator',
    category: 'Electronics',
    description: 'Found on the second-floor reading table near the window.',
    locationId: 'loc-library',
    locationName: 'Central Library',
    eventDate: '2026-12-24',
    status: 'published',
    custody: 'stored',
  },
  {
    _id: 'report:102',
    kind: 'lost',
    itemName: 'Olive Canvas Backpack',
    category: 'Wallets & Bags',
    description: 'Left near the cafeteria seating area around 1:30 PM.',
    locationId: 'loc-cafeteria',
    locationName: 'Main Cafeteria',
    eventDate: '2026-12-25',
    status: 'published',
    custody: 'not_applicable',
  },
  {
    _id: 'report:103',
    kind: 'found',
    itemName: 'Silver Steel Water Bottle',
    category: 'Accessories',
    description: 'Found outside Seminar Hall B.',
    locationId: 'loc-admin',
    locationName: 'Admin Block',
    eventDate: '2026-12-25',
    status: 'published',
    custody: 'awaiting_deposit',
  },
];
