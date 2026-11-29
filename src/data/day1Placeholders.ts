import type {
  AwarenessArticle,
  EmergencyContactPlaceholder,
  GbvSupportResource,
  SelfDefenceModule,
  SourceReference,
  SyntheticPcosLog,
} from '../types/safestride';

export const HEALTH_SOURCES: SourceReference[] = [
  {
    id: 'who-pcos',
    organization: 'World Health Organization (WHO)',
    title: 'Polycystic ovary syndrome (PCOS) Fact Sheet',
    url: 'https://www.who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome',
    lastVerified: '2026-10',
  },
  {
    id: 'nichd-pcos',
    organization: 'NIH / NICHD',
    title: 'Polycystic Ovary Syndrome (PCOS) Overview & Symptoms',
    url: 'https://www.nichd.nih.gov/health/topics/pcos',
    lastVerified: '2026-10',
  },
  {
    id: 'nhs-pcos',
    organization: 'UK National Health Service (NHS)',
    title: 'Polycystic Ovary Syndrome: Symptoms, Diagnosis & Management',
    url: 'https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/',
    lastVerified: '2026-10',
  },
  {
    id: 'acog-pcos',
    organization: 'American College of Obstetricians and Gynecologists (ACOG)',
    title: 'Polycystic Ovary Syndrome FAQ',
    url: 'https://www.acog.org/womens-health/faqs/polycystic-ovary-syndrome-pcos',
    lastVerified: '2026-10',
  },
];

export const GBV_SOURCES: SourceReference[] = [
  {
    id: 'who-vaw',
    organization: 'World Health Organization (WHO)',
    title: 'Violence against women — Health sector response & guidance',
    url: 'https://www.who.int/news-room/fact-sheets/detail/violence-against-women',
    lastVerified: '2026-10',
  },
  {
    id: 'unwomen-evaw',
    organization: 'UN Women',
    title: 'Ending Violence Against Women & Digital Safety Resources',
    url: 'https://www.unwomen.org/en/what-we-do/ending-violence-against-women',
    lastVerified: '2026-10',
  },
  {
    id: 'ndvh-us',
    organization: 'National Domestic Violence Hotline (Reference)',
    title: 'Safety Planning & Confidential Support Directory',
    url: 'https://www.thehotline.org/',
    lastVerified: '2026-10',
  },
];

export const PLACEHOLDER_EMERGENCY_CONTACTS: EmergencyContactPlaceholder[] = [
  {
    id: 'demo-contact-1',
    name: 'Amara Okafor (Sample Contact)',
    relationship: 'Sister',
    phone: '+00 000 010 2401',
    email: 'amara.sample@example.test',
    priority: 1,
    isFictionalPlaceholder: true,
  },
  {
    id: 'demo-contact-2',
    name: 'Priya Nair (Sample Contact)',
    relationship: 'Trusted Neighbour',
    phone: '+00 000 010 2402',
    email: 'priya.sample@example.test',
    priority: 2,
    isFictionalPlaceholder: true,
  },
  {
    id: 'demo-contact-3',
    name: 'Campus Security Desk (Sample)',
    relationship: 'Local Safety Office',
    phone: '+00 000 010 2499',
    email: 'security.sample@example.test',
    priority: 3,
    isFictionalPlaceholder: true,
  },
];

export const SELF_DEFENCE_MODULES: SelfDefenceModule[] = [
  {
    id: 'sd-01',
    title: 'Situational Scanning & Exit Mapping',
    category: 'Situational Awareness',
    durationMinutes: 10,
    level: 'Beginner',
    summary:
      'Build calm environmental habits when entering transit hubs, parking structures, or unfamiliar indoor spaces.',
    steps: [
      'Identify primary and secondary exits within five seconds of entering a room or carriage.',
      'Maintain relaxed peripheral awareness—keep one ear unobstructed in low-visibility areas.',
      'Position yourself with clear line-of-sight to well-lit paths and staffed desks.',
    ],
    safetyNote: 'Situational awareness prioritizes avoidance and early exit over confrontation.',
  },
  {
    id: 'sd-02',
    title: 'Assertive Verbal Boundary Setting',
    category: 'Verbal Boundaries',
    durationMinutes: 12,
    level: 'Beginner',
    summary:
      'Use firm posture, clear eye-level projection, and unambiguous phrasing to deter boundary testing early.',
    steps: [
      'Adopt a balanced stance with feet shoulder-width apart and hands raised openly at chest height.',
      'Use short, direct directives such as "Step back" or "Stop following me" in a steady low pitch.',
      'Recruit nearby bystanders explicitly by pointing and naming an observable detail.',
    ],
    safetyNote: 'Clear verbal boundaries communicate readiness and draw public attention quickly.',
  },
  {
    id: 'sd-03',
    title: 'Wrist Release & Distance Creation',
    category: 'Physical Escape',
    durationMinutes: 15,
    level: 'Intermediate',
    summary:
      'Leverage mechanics—targeting the weakest point of a grip—to break hold and move toward safety.',
    steps: [
      'Rotate your wrist toward the holder’s thumb and index finger gap rather than pulling straight backward.',
      'Drop your center of gravity slightly while stepping off the direct line of force.',
      'Immediately create at least three metres of distance and move toward light or people.',
    ],
    safetyNote: 'Physical techniques are strictly for escaping grip and reaching a safe environment.',
  },
];

export const AWARENESS_ARTICLES: AwarenessArticle[] = [
  {
    id: 'aw-01',
    title: 'Digital Privacy Audit: Securing Location & Shared Accounts',
    topic: 'Digital Safety',
    readMinutes: 6,
    summary:
      'Practical steps to review device location permissions, shared cloud albums, two-factor authentication, and browser privacy hygiene.',
    keyTakeaways: [
      'Audit Bluetooth, Find My Device, and third-party app location sharing monthly.',
      'Enable hardware or authenticator-app 2FA instead of SMS when safe to do so.',
      'Use private browsing sessions on shared devices, as standard bookmarks and history remain visible.',
    ],
    source: GBV_SOURCES[1],
  },
  {
    id: 'aw-02',
    title: 'Workplace & Campus Harassment Reporting Rights',
    topic: 'Legal Rights',
    readMinutes: 8,
    summary:
      'Understanding documentation standards, confidential ombudsperson channels, and protection against retaliation.',
    keyTakeaways: [
      'Record dates, times, locations, exact quotes, and potential witnesses in an off-device or secure log.',
      'Request written confirmation of interim protective accommodations.',
      'Distinguish between confidential advocacy offices and mandatory formal reporters.',
    ],
    source: GBV_SOURCES[1],
  },
  {
    id: 'aw-03',
    title: 'Active Bystander Intervention: The 5 Ds Framework',
    topic: 'Bystander Action',
    readMinutes: 5,
    summary:
      'Evidence-based methods—Distract, Delegate, Document, Delay, and Direct—to intervene safely in public harassment.',
    keyTakeaways: [
      'Distract by asking a neutral question to break tension without escalating.',
      'Delegate by alerting transit staff, venue security, or trusted companions.',
      'Check in with the targeted person afterward (Delay) to offer practical support.',
    ],
    source: GBV_SOURCES[0],
  },
  {
    id: 'aw-04',
    title: 'Recognizing Economic Control & Financial Safety Steps',
    topic: 'Financial Autonomy',
    readMinutes: 7,
    summary:
      'Identifying signs of financial coercion and organizing personal identity documents and independent banking records safely.',
    keyTakeaways: [
      'Keep copies of identification, academic credentials, and bank statements in a secure location.',
      'Review credit reports for unauthorized joint obligations.',
      'Consult verified legal-aid organizations before making major account changes if safety is at risk.',
    ],
    source: GBV_SOURCES[2],
  },
];

export const SYNTHETIC_PCOS_LOGS: SyntheticPcosLog[] = [
  {
    id: 'syn-pcos-1',
    logDate: '2026-11-28',
    cycleDay: 14,
    painLevel: 3,
    fatigueLevel: 4,
    sleepHours: 7.5,
    mood: 'Steady',
    notes: 'Synthetic test entry: mild pelvic heaviness after morning walk.',
    isSyntheticTestRecord: true,
  },
  {
    id: 'syn-pcos-2',
    logDate: '2026-11-26',
    cycleDay: 12,
    painLevel: 2,
    fatigueLevel: 5,
    sleepHours: 6.5,
    mood: 'Tired',
    notes: 'Synthetic test entry: afternoon energy dip; balanced protein lunch helped.',
    isSyntheticTestRecord: true,
  },
  {
    id: 'syn-pcos-3',
    logDate: '2026-11-24',
    cycleDay: 10,
    painLevel: 1,
    fatigueLevel: 3,
    sleepHours: 8.0,
    mood: 'Calm',
    notes: 'Synthetic test entry: restful sleep and low inflammation markers.',
    isSyntheticTestRecord: true,
  },
];

export const GBV_SUPPORT_RESOURCES: GbvSupportResource[] = [
  {
    id: 'gbv-01',
    name: 'National Domestic Violence Hotline (US Reference)',
    category: 'National Hotline',
    availability: '24/7 · Confidential · Multilingual',
    contactLine: '1-800-799-SAFE (7233) · Text START to 88788',
    region: 'United States',
    description:
      'Confidential crisis support, safety planning guidance, and referrals to local shelters and legal advocates.',
    source: GBV_SOURCES[2],
  },
  {
    id: 'gbv-02',
    name: 'RAINN National Sexual Assault Hotline (US Reference)',
    category: 'Counseling',
    availability: '24/7 · Confidential · Phone & Online Chat',
    contactLine: '1-800-656-HOPE (4673)',
    region: 'United States',
    description:
      'Trained support specialists providing trauma-informed listening and connection to local medical and counseling centres.',
    source: GBV_SOURCES[0],
  },
  {
    id: 'gbv-03',
    name: 'UN Women Global Support & Directory',
    category: 'Legal Aid',
    availability: 'Online Resource Directory',
    contactLine: 'unwomen.org/en/what-we-do/ending-violence-against-women',
    region: 'International',
    description:
      'Verified international framework and links to country-level legal aid, women’s shelters, and GBV helplines.',
    source: GBV_SOURCES[1],
  },
  {
    id: 'gbv-04',
    name: 'WHO Clinical & Psychosocial Support Guidance',
    category: 'Medical & Shelter',
    availability: 'Public Clinical Reference',
    contactLine: 'who.int/news-room/fact-sheets/detail/violence-against-women',
    region: 'International',
    description:
      'Evidence-based medical care pathways, confidential clinical documentation standards, and first-line LIVES support.',
    source: GBV_SOURCES[0],
  },
];
