'use strict';

// Content for modules 2 to 5. Plain data, so it is easy to check and change.
// Helpline numbers were checked against official sources in December 2026
// (hilfetelefon.de, familienportal.de, ncw.gov.in, myscheme.gov.in).

// Module 2: self-defence, grouped by situation.
const SAFETY_TIPS = [
  {
    situation: 'Walking alone',
    tips: [
      'Keep your phone charged and one ear free of headphones, so you can hear what is around you.',
      'Choose busy, well-lit streets, even if the way is a little longer.',
      'Tell someone your route and when you expect to arrive.',
      'Walk with purpose and look around. If something feels wrong, trust that feeling.',
    ],
  },
  {
    situation: 'If you think you are being followed',
    tips: [
      'Cross the street or change direction to check.',
      'Go into a shop, café, pharmacy or any place with people, and ask for help there.',
      'Call someone and tell them where you are, or call 112.',
      'Do not go home if the person is still behind you; go to a busy place first.',
    ],
  },
  {
    situation: 'Public transport and taxis',
    tips: [
      'At night, sit near the driver or in a busy carriage.',
      'Before getting into a taxi or ride-share, check that the plate and the driver match the app.',
      'Share your trip live with a friend if the app allows it.',
      'If someone bothers you, move away and tell the driver or staff.',
    ],
  },
  {
    situation: 'Going out and dating',
    tips: [
      'Meet a new date in a public place and arrange your own way home.',
      'Keep your drink with you. If you feel suddenly unwell or very drunk, tell staff or a friend at once.',
      'Agree on a check-in message with a friend.',
      'You can leave at any time, without giving a reason.',
    ],
  },
  {
    situation: 'Online safety',
    tips: [
      'Turn off location sharing in apps you do not need it for.',
      'Do not post where you are in real time; post after you have left.',
      'Use a different, strong password for each account and turn on two-step login.',
      'Keep screenshots of threatening messages; they can be evidence later.',
      'Press Quick exit (top right) or Esc twice to leave this app fast. It does not delete your browser history; use a private window if someone checks your phone.',
    ],
  },
  {
    situation: 'If someone attacks you',
    tips: [
      'Your goal is to get away, not to win a fight.',
      'Shout loudly and clearly, for example "Stop! Leave me alone!", to draw attention.',
      'If you are grabbed, aim at sensitive points (eyes, nose, throat, groin), then run towards people.',
      'Call 112 as soon as you are safe. A local self-defence course lets you practise these moves safely.',
    ],
  },
];

// Module 3: education. Each course is a "dimension" row; the user's progress
// is stored in Firestore at users/{uid}/courseProgress/{courseId} (the junction).
const COURSES = [
  {
    id: 'recognising-abuse',
    title: 'Recognising abuse',
    minutes: 5,
    lessons: [
      {
        title: 'Abuse has many forms',
        text: 'Abuse is not only hitting. It can be shouting and threats, controlling money, checking your phone, cutting you off from friends, or forcing sexual acts. Any of these is serious.',
      },
      {
        title: 'Warning signs',
        text: 'Feeling afraid of a partner\'s mood, being blamed for their anger, needing permission to see people or spend money: these are warning signs of a controlling relationship.',
      },
      {
        title: 'It is not your fault',
        text: 'The person who uses violence is responsible for it. You can talk to a helpline anonymously, even if you are not sure whether what is happening "counts".',
      },
    ],
  },
  {
    id: 'safety-plan',
    title: 'Making a safety plan',
    minutes: 5,
    lessons: [
      {
        title: 'Why plan ahead',
        text: 'A safety plan is a short list of what you will do if you need to leave quickly. Thinking about it in a calm moment makes it easier in a crisis.',
      },
      {
        title: 'What to prepare',
        text: 'Keep copies of your ID, bank card, medicines, keys and some money in one place, or with someone you trust. Save important numbers in your phone and on paper.',
      },
      {
        title: 'Where to go',
        text: 'Know one or two safe places: a friend, family member or a women\'s shelter. A helpline can help you find a shelter and make a plan with you.',
      },
    ],
  },
  {
    id: 'digital-safety',
    title: 'Digital safety',
    minutes: 4,
    lessons: [
      {
        title: 'Check your phone',
        text: 'Look at which apps can see your location, and check for apps you did not install. Change passwords if someone else may know them.',
      },
      {
        title: 'Stalking and harassment online',
        text: 'Do not reply to threats. Keep screenshots with the date, block the person, and report the account to the platform. You can also report it to the police.',
      },
      {
        title: 'Private images',
        text: 'Sharing someone\'s intimate images without consent is a crime in many countries. Keep evidence and ask the platform to remove the images.',
      },
    ],
  },
  {
    id: 'helping-a-friend',
    title: 'How to help a friend',
    minutes: 3,
    lessons: [
      {
        title: 'Listen and believe',
        text: 'Listen without judging, and tell her it is not her fault. Do not push her to leave before she is ready; that can put her in more danger.',
      },
      {
        title: 'Offer practical help',
        text: 'Offer a safe place, a phone, or to go with her to an appointment. Share helpline numbers she can call when it is safe.',
      },
      {
        title: 'When to act',
        text: 'If she or anyone else is in immediate danger, call 112.',
      },
    ],
  },
];

// Module 4: women's health. General information only, never a diagnosis.
const HEALTH_TOPICS = [
  {
    title: 'Periods',
    text: 'Cycles usually last 21 to 35 days. Very heavy bleeding, severe pain, or periods that suddenly change or stop (when you are not pregnant) are worth discussing with a doctor or gynaecologist.',
  },
  {
    title: 'Mental well-being',
    text: 'Stress, low mood and anxiety are common and treatable. Sleep, movement, daylight and talking to people you trust help. If low mood lasts more than two weeks, or you think about harming yourself, contact a doctor or a crisis line (see Help lines).',
  },
  {
    title: 'Regular check-ups',
    text: 'Regular gynaecological check-ups and cancer screening (for example cervical screening) catch problems early. Ask your doctor which checks are right for your age.',
  },
  {
    title: 'Sleep',
    text: 'Most adults need 7 to 9 hours. A regular bedtime, a dark room and less screen time before sleep help.',
  },
  {
    title: 'Pregnancy and contraception',
    text: 'A doctor, gynaecologist or family planning centre can explain contraception options and pregnancy tests. Advice is confidential.',
  },
  {
    title: 'After a sexual assault',
    text: 'Get medical care as soon as possible, ideally within 72 hours, even without injuries: there is treatment to prevent pregnancy and infections. In many places evidence can be stored without reporting to the police right away. A helpline can tell you where to go.',
  },
];

// Module 5: support. Categories are the "support category" reference values.
const SUPPORT_CATEGORIES = {
  emergency: 'Emergency',
  violence: 'Violence against women',
  crisis: 'Crisis and emotional support',
  victims: 'Victims of crime',
  pregnancy: 'Pregnancy',
};

const HELPLINES = [
  { country: 'DE', category: 'emergency', name: 'Emergency (ambulance, fire, police)', number: '112', hours: '24/7, free' },
  { country: 'DE', category: 'emergency', name: 'Police', number: '110', hours: '24/7, free' },
  { country: 'DE', category: 'violence', name: 'Hilfetelefon Gewalt gegen Frauen (violence against women)', number: '116 016', hours: '24/7, free, anonymous, 18 languages', web: 'https://www.hilfetelefon.de' },
  { country: 'DE', category: 'crisis', name: 'TelefonSeelsorge (crisis line)', number: '0800 111 0 111', hours: '24/7, free, anonymous', web: 'https://www.telefonseelsorge.de' },
  { country: 'DE', category: 'crisis', name: 'TelefonSeelsorge (second number)', number: '0800 111 0 222', hours: '24/7, free, anonymous' },
  { country: 'DE', category: 'victims', name: 'Weisser Ring victim helpline', number: '116 006', hours: 'Daily 7:00 to 22:00, free, anonymous', web: 'https://weisser-ring.de' },
  { country: 'DE', category: 'pregnancy', name: 'Hilfetelefon Schwangere in Not (pregnant women in need)', number: '0800 40 40 020', hours: '24/7, free, anonymous' },
  { country: 'IN', category: 'emergency', name: 'Emergency Response (ERSS)', number: '112', hours: '24/7, free' },
  { country: 'IN', category: 'violence', name: 'Women Helpline', number: '181', hours: '24/7, free' },
  { country: 'IN', category: 'violence', name: 'National Commission for Women helpline', number: '14490', hours: '24/7' },
  { country: 'EU', category: 'emergency', name: 'European emergency number', number: '112', hours: '24/7, free, in every EU country' },
];

const COUNTRIES = { DE: 'Germany', IN: 'India', EU: 'Anywhere in the EU' };

// Map searches for places that can help. "near me" lets the map app use the
// phone's location, so this app never needs to see it.
const NEARBY = [
  { label: 'Police station near me', query: 'police station' },
  { label: 'Hospital near me', query: 'hospital' },
  { label: 'Pharmacy near me', query: 'pharmacy' },
];

// Where the help line numbers and health information come from.
const SOURCES = [
  { org: 'Hilfetelefon Gewalt gegen Frauen', topic: 'Help line 116 016', url: 'https://www.hilfetelefon.de' },
  { org: 'Familienportal (German federal government)', topic: 'Crisis lines in Germany', url: 'https://familienportal.de' },
  { org: 'National Commission for Women (India)', topic: 'Help lines 181 and 14490', url: 'https://www.ncw.gov.in' },
  { org: 'World Health Organization', topic: 'Violence against women and women\'s health', url: 'https://www.who.int' },
];

// The number as people read it; spaces are removed for dialling.
function telLink(number) {
  return `tel:${number.replace(/\s/g, '')}`;
}

if (typeof module !== 'undefined') {
  module.exports = { SAFETY_TIPS, COURSES, HEALTH_TOPICS, SUPPORT_CATEGORIES, HELPLINES, COUNTRIES, NEARBY, SOURCES, telLink };
}
