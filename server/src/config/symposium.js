/**
 * Single source of truth for everything that comes from the Mind Merge 2K27 flyer.
 * Nothing here is invented: every value is read off the flyer.
 * Items the flyer does not provide (event rules, descriptions, per-event coordinators)
 * are left empty and can be filled in from the admin dashboard.
 */
module.exports = {
  name: 'Mind Merge 2K27',
  shortName: 'Mind Merge',
  edition: '2027',
  tagline: 'Think Together, Lead Tomorrow – 2027',
  subtitle: 'National Level Talent Fest',
  audience: 'For UG and PG students',

  college: {
    name: 'Nandha Engineering College (Autonomous)',
    place: 'Erode, Tamil Nadu',
    affiliation:
      'Affiliated to Anna University, Chennai, Approved by AICTE, New Delhi, Accredited by NBA & NAAC with A+ Grade',
    website: 'https://www.nandhaengg.org',
    websiteLabel: 'www.nandhaengg.org',
    motto: 'Rising Higher Everyday',
  },
  department: { name: 'Nandha Business School', short: 'NBS' },

  // Thursday, 21 January 2027. Registration desk opens at 09:30 AM IST.
  dateISO: '2027-01-21',
  startsAt: '2027-01-21T09:30:00+05:30',
  dateLabel: 'Thursday, 21 January 2027',
  dateLong: '21 January 2027',
  venue: 'Placement Auditorium',
  registrationTime: '09:30 AM',

  // Fees in INR, straight from the flyer.
  fees: {
    online: { UG: 100, PG: 150 },
    onSpot: { UG: 150, PG: 200 },
  },
  perks: ['Certificate', 'Refreshment', 'Lunch'],
  prizes: 'Attractive cash prizes',

  contacts: {
    studentCoordinators: [
      { name: 'Mr. T. E. Kishore', role: 'Secretary', phone: '93457 66711' },
      { name: 'Ms. M. G. Indhu', role: 'Joint Secretary', phone: '93441 81830' },
      { name: 'Ms. V. Dharshana', role: 'Treasurer', phone: '99945 72292' },
      { name: 'Mr. S. Parthiban', role: 'Joint Treasurer', phone: '90803 86804' },
    ],
    convenors: [
      { name: 'Prof. Dr. V. Manimegalai', role: 'Convenor, NBS', phone: '98656 33336' },
      { name: 'Prof. Dr. K. Arulini', role: 'Convenor, NBS', phone: '99766 55564' },
    ],
    head: { name: 'Dr. T. P. Saravanan', role: 'Head, NBS' },
    principal: { name: 'Dr. U. S. Ragupathy', role: 'Principal' },
  },

  // Events exactly as listed on the flyer. category: UG | PG | Common
  events: [
    { name: 'Business Quiz', category: 'UG' },
    { name: 'Best Marketer', category: 'UG' },
    { name: 'Content Creation / Poster / Meme Creation', category: 'UG' },
    { name: 'Best CEO', category: 'PG' },
    { name: 'Business Auction', category: 'PG' },
    { name: 'AdSpark', category: 'PG' },
    { name: 'Corporate Walk', category: 'Common' },
    {
      name: 'Cultural Group Dance',
      category: 'Common',
      description: [
        'IMPORTANT INSTRUCTIONS',
        '1. No vulgar or inappropriate songs and dance moves.',
        '2. Teams should be ready when their turn is announced.',
        '3. Maintain cleanliness in the venue.',
        '4. Participants are responsible for their belongings.',
        '',
        'JUDGING CRITERIA',
        '1. Dance Performance',
        '2. Synchronization',
        '3. Creativity',
        '4. Costume & Presentation',
        '5. Stage Presence',
        '',
        'GIVE YOUR BEST & ROCK THE STAGE!',
      ].join('\n'),
      rules: [
        'Dance duration should be 3–5 minutes.',
        'Music must be submitted in MP3 format with a maximum size of 3 MB.',
        'Costumes should be decent and appropriate.',
        "Participants must maintain discipline and follow the organizers' instructions.",
        "The judges' decision will be final.",
      ],
    },
    { name: 'IPL Auction', category: 'Common' },
  ],
};
