export interface GoaMember {
  id: 'aarav' | 'diya' | 'kabir' | 'neha';
  name: string;
  initial: string;
  chipClass: string;
  paid: number;
  realSpend: number;
  deltaAmount: number;
  deltaLabel: string;
  note: string;
}

export interface GoaBill {
  id: string;
  title: string;
  payerId: GoaMember['id'];
  payerName: string;
  category: 'Stay' | 'Ride' | 'Food';
  amount: number;
  yourShare: number;
}

export const GOA_TOTAL = 18000;
export const GOA_PER_PERSON = 4500;

export const GOA_MEMBERS: readonly GoaMember[] = [
  {
    id: 'aarav',
    name: 'Aarav',
    initial: 'A',
    chipClass: 'bg-[#3AE0A5]/18 text-[#3AE0A5] border-[#3AE0A5]/35',
    paid: 12000,
    realSpend: 4500,
    deltaAmount: 7500,
    deltaLabel: 'Coming back',
    note: 'Aarav paid ₹12,000 for the villa upfront, so ₹7,500 comes back from friends.',
  },
  {
    id: 'diya',
    name: 'Diya',
    initial: 'D',
    chipClass: 'bg-[#F6C453]/16 text-[#F6C453] border-[#F6C453]/30',
    paid: 2400,
    realSpend: 4500,
    deltaAmount: -2100,
    deltaLabel: 'Owed to Aarav',
    note: 'Diya paid ₹2,400 for scooters and sends Aarav ₹2,100 more to cover her ₹4,500 share.',
  },
  {
    id: 'kabir',
    name: 'Kabir',
    initial: 'K',
    chipClass: 'bg-[#93AFA3]/18 text-[#D8E7E0] border-[#93AFA3]/35',
    paid: 3600,
    realSpend: 4500,
    deltaAmount: -900,
    deltaLabel: 'Owed to Aarav',
    note: 'Kabir paid ₹3,600 for dinner and pays Aarav the remaining ₹900.',
  },
  {
    id: 'neha',
    name: 'Neha',
    initial: 'N',
    chipClass: 'bg-[#FF7A6B]/16 text-[#FF9B90] border-[#FF7A6B]/30',
    paid: 0,
    realSpend: 4500,
    deltaAmount: -4500,
    deltaLabel: 'Owed to Aarav',
    note: 'Neha did not front a bill on the trip and transfers her ₹4,500 share to Aarav.',
  },
];

export const GOA_BILLS: readonly GoaBill[] = [
  {
    id: 'villa',
    title: 'Villa booking',
    payerId: 'aarav',
    payerName: 'Aarav',
    category: 'Stay',
    amount: 12000,
    yourShare: 3000,
  },
  {
    id: 'scooters',
    title: 'Scooters',
    payerId: 'diya',
    payerName: 'Diya',
    category: 'Ride',
    amount: 2400,
    yourShare: 600,
  },
  {
    id: 'dinner',
    title: 'Dinner',
    payerId: 'kabir',
    payerName: 'Kabir',
    category: 'Food',
    amount: 3600,
    yourShare: 900,
  },
];

export const GOA_PAYOUTS = [
  { from: 'Neha', initial: 'N', chipClass: 'bg-[#FF7A6B]/16 text-[#FF9B90] border-[#FF7A6B]/30', amount: '₹4,500' },
  { from: 'Diya', initial: 'D', chipClass: 'bg-[#F6C453]/16 text-[#F6C453] border-[#F6C453]/30', amount: '₹2,100' },
  { from: 'Kabir', initial: 'K', chipClass: 'bg-[#93AFA3]/18 text-[#D8E7E0] border-[#93AFA3]/35', amount: '₹900' },
] as const;

export function formatINR(amount: number): string {
  return `₹${Math.abs(amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
