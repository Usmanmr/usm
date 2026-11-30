// All copy on the site. Sourced from the 2026 CV.
export const stats = [
  { value: 15, suffix: '+', label: 'years building digital products' },
  { value: 5, suffix: '', label: 'institutions moved off paper & WhatsApp' },
  { value: 40, suffix: '%', label: 'faster turnaround with AI workflows' },
  { value: 150, suffix: '+', label: 'websites shipped across UK, USA & UAE' },
  { value: 100, prefix: '$', suffix: 'K', label: 'raised on Kickstarter for US Startup' },
  { value: 30, suffix: '%', label: 'fewer support tickets at Netwrix' },
];

export const roles = [
  {
    figure: 'strategy', accent: 'saffron', kicker: 'Direction', title: 'CTO & technology strategy',
    body: 'Roadmaps, architecture and build-or-buy calls that owners and investors can actually follow. I set the direction, then stay close enough to the code to keep it honest.',
    points: ['Technology strategy & roadmaps', 'Multi-tenant architecture, RBAC, security', 'Working directly with owners & investors'],
  },
  {
    figure: 'delivery', accent: 'vermilion', kicker: 'Delivery', title: 'IT project management',
    body: 'Agile delivery with remote teams across the USA, UK, UAE, KSA and Pakistan. Scope, sprints, QA and release dates, from first concept to production.',
    points: ['Led a 12-person digital team', '1,000+ client assets through one pipeline', 'Idea to launch in weeks, not quarters'],
  },
  {
    figure: 'automation', accent: 'mint', kicker: 'Core strength', title: 'AI automation & workflows',
    body: 'I replace paper registers, WhatsApp threads and ageing apps with custom systems, built AI-first with Claude Code, Cursor, the Gemini API and n8n.',
    points: ['LLM integration & AI agents', 'Business process automation', 'Legacy-to-modern migration'],
  },
  {
    figure: 'design', accent: 'magenta', kicker: 'Craft', title: 'Product design & UX',
    body: 'A Master’s in Multimedia Arts and fifteen years of brand, UI, motion and 3D. It is why the software I ship is usable on day one, without a manual.',
    points: ['Design systems & WCAG accessibility', 'Rapid prototyping in Stitch & Figma', 'Motion, video & 3D visualisation'],
  },
];

export const steps = [
  { n: '01', title: 'Audit how work really happens', body: 'Paper registers, WhatsApp groups, Excel sheets and phone calls. I map the real workflow before touching a tool.' },
  { n: '02', title: 'Design the system around people', body: 'Screens are designed first, so staff recognise their own job in the software from the first login.' },
  { n: '03', title: 'Build it AI-first', body: 'TypeScript, React, Next.js, Node and PostgreSQL, with Claude Code and Cursor doing the heavy lifting.' },
  { n: '04', title: 'Deploy, automate, report', body: 'Live dashboards, automatic routing and alerts, and reports that write themselves every morning.' },
];
export const before = ['Paper registers', 'WhatsApp groups', 'Excel sheets', 'Phone-call complaints', 'Month-end surprises'];
export const after = ['One live system', 'Role-based dashboards', 'Automatic routing & escalation', 'WhatsApp / SMS alerts', 'Daily reports, generated'];

// The Max apps. `code` is shown as the card title in the house style (mWm, mCm, …).
// `color` is the app's own [main, dark] pair and `url` its landing page: the card is lit in that colour and its button goes there.
export const projects = [
  {
    code: 'MWM', model: 'wrench', color: ['#2e63e6', '#142f8c'], url: 'https://mwm.xumax.site', status: 'Live', full: 'MaxWorkManager',
    body: 'Staff report maintenance problems by scanning a QR code, technicians fix them, and each job is closed with a photo as proof.',
    tags: ['QR reporting', 'Technician jobs', 'Photo proof'],
  },
  {
    code: 'MCM', model: 'cap', color: ['#4cc3ff', '#1784c7'], url: 'https://www.xumax.site/mcm/', status: 'In development', full: 'MaxCampusManager',
    body: 'Campus management for colleges and universities: student records and attendance.',
    tags: ['Student records', 'Attendance', 'Colleges & universities'],
  },
  {
    code: 'MHM', model: 'hospital', color: ['#d42a3c', '#85101f'], url: 'https://www.xumax.site/mhm/', status: 'In development', full: 'MaxHospitalManager',
    body: 'Hospital management app, built around how hospital teams already work.',
    tags: ['Hospital teams', 'Built around the workflow'],
  },
  {
    code: 'MVM', model: 'vehicle', color: ['#62e3b1', '#13926a'], url: 'https://www.xumax.site/mvm/', status: 'Built', full: 'MaxVehicleManager',
    body: 'Company vehicles and staff pick-up and drop-off, logging where and when each person is picked up and dropped off. Can plug into mHm or mCm.',
    tags: ['Fleet', 'Pick-up & drop-off log', 'Plugs into mHm / mCm'],
  },
  {
    code: 'MYT', model: 'vinyl', color: ['#b9835a', '#6f4528'], url: 'https://myt.xumax.site', status: 'App', full: 'MaxYoutify',
    body: 'Gives a Spotify playlist a new look: nine styles from a vinyl turntable to a hologram, with matching YouTube videos. Installs like an app.',
    tags: ['Spotify playlists', 'Nine player styles', 'YouTube videos'],
  },
  {
    code: 'MXP', model: 'pin', color: ['#1e9a52', '#0b5530'], url: 'https://www.xumax.site/mxp/', status: 'Coming to Android', full: 'MaxPerts',
    body: 'Hire nearby plumbers, electricians and AC technicians, Uber-style. Always free for the workers.',
    tags: ['Nearby trades', 'Uber-style hiring', 'Free for workers'],
  },
  {
    code: 'MFT', model: 'tree', color: ['#ffc94f', '#d98a12'], url: 'https://www.xumax.site/mft/', status: 'In development', full: 'MaxFamilyTree',
    body: 'Sort and view your whole family tree on your phone or computer.',
    tags: ['Family tree', 'Phone & computer'],
  },
  {
    code: 'MOM', model: 'order', color: ['#ff5fc8', '#b8238f'], url: 'https://www.xumax.site/mom/', status: 'Built', full: 'MaxOrderManager',
    body: 'Order tracking, delivery management and online payment for small businesses that sell on social media and WhatsApp groups.',
    tags: ['Order tracking', 'Delivery', 'Online payment'],
  },
  {
    code: 'MAM', model: 'calendar', color: ['#2bb3a0', '#0c6e62'], url: 'https://www.xumax.site/mam/', status: 'In development', full: 'MaxAppointmentManager',
    body: 'Appointment scheduling for doctors to keep track of their day and their patients.',
    tags: ['Appointments', 'Doctors', 'Patients'],
  },
];

export const experience = [
  { years: '2025 — Now', role: 'Founder & CTO', org: 'xuMax interActive', place: 'Remote · USA, UK, UAE, KSA, Pakistan', body: 'A small software studio building custom apps and AI automation around how each client actually works. I lead architecture, code, payments, WhatsApp/SMS integration and investor preparation for MaxPerts and MaxWorkManager.' },
  { years: '2018 — Now', role: 'Head of Software & Digital Transformation', org: 'ABWA Knowledge Village', place: 'Faisalabad, Pakistan', body: 'Leading the move from manual processes to custom software across five institutions: a hospital, three colleges and a university. Before that, led a team of 12 across web, design and video, designed campus floor plans and 3D renders, and prepared the PM&DC and university approval documents.' },
  { years: '2025 — 2026', role: 'AI Product & Launch Lead, Connectivo', org: 'DNA-Micro', place: 'USA · Remote', body: 'Launched an AI web accessibility startup from concept to market, with brand, product screens and video produced through an AI design workflow.' },
  { years: '2025 — 2026', role: 'AI Automation & Digital Systems Manager', org: 'Reminder Media', place: 'USA · Remote', body: 'Set up an AI-driven production workflow for 1,000+ client assets, cutting turnaround by 40%. Oversaw 30+ websites and delivered 100+ property walkthrough videos.' },
  { years: '2024 — 2025', role: 'Design & Delivery Manager', org: 'Rozi Academy', place: 'United Kingdom · Remote', body: 'Ran design and content delivery for mostly US clients: AI-assisted templates for 50+ pitch decks and production of 100+ product videos, including QA and release dates.' },
  { years: '2023 — 2024', role: 'Healthcare Content & Automation Lead', org: 'Media Depot', place: 'USA · Remote', body: 'Patient-education content for US doctors and clinics. Standardised editing, version control and publishing, and brought the first AI tools into the process.' },
  { years: '2023 — 2024', role: 'Lead Web Developer & UI/UX Designer', org: 'Recruitico / Offshore Remote Staff', place: 'United Kingdom · Remote', body: 'Built and maintained 70+ responsive websites and landing pages for UK clients.' },
  { years: '2016 — 2018', role: 'Head of Digital & Web Platforms', org: 'DAEWOO Express / DESTINATIONS', place: 'Lahore, Pakistan', body: 'Ran web, digital and publishing for one of Pakistan’s largest intercity bus companies: 5,000 magazine copies a month and 35+ video shoots.' },
  { years: '2015 — 2016', role: 'UI/UX & Multimedia Lead', org: 'ZOOXEL Media', place: 'Dubai, UAE', body: 'UI, motion graphics and in-flight entertainment screens for 10+ clients including Etihad Airways, Emirates Airlines and Motorola.' },
  { years: '2013 — 2015', role: 'Broadcast Graphics Engineer, Real-Time 3D', org: 'Express News Network', place: 'Lahore, Pakistan', body: 'Virtual studio sets and live on-air graphics with VizRT and 3D Studio Max for a national news channel.' },
  { years: '2013 — 2015', role: 'Web Developer & Technical Account Manager', org: 'Ideal Digital Marketing', place: 'United Kingdom · Remote', body: 'Built and managed 50+ HTML/PHP and WordPress sites, and was the main technical contact for clients.' },
  { years: '2011 — 2012', role: 'Digital & Campaign Lead', org: 'Purple Arts & Communication', place: 'Lahore, Pakistan', body: 'Managed digital and print campaigns with account managers and the production team.' },
];

// Clients. `logo` is a file in public/logos; `plate` is the tile colour the mark was drawn for
// ('paper' for dark or coloured marks, 'night' for white ones). No logo → initials are shown instead.
// `country` is the line under the name: a place, or the field when the place is not on record.
export const clients = [
  { name: 'Etihad Airways', country: 'UAE', logo: 'etihad.svg', plate: 'paper' },
  { name: 'Emirates Airlines', country: 'UAE', logo: 'emirates.svg', plate: 'paper' },
  { name: 'Motorola', country: 'USA', logo: 'motorola.svg', plate: 'paper' },
  { name: 'Accenture', country: 'UAE', logo: 'accenture.svg', plate: 'paper' },
  { name: 'Qatar Financial Centre', country: 'Qatar', logo: 'qfc2.svg', plate: 'paper' },
  { name: 'The New York Times', country: 'USA', logo: 'nyt.svg', plate: 'paper' },
  { name: 'Netwrix', country: 'USA', logo: 'netwrix.png', plate: 'paper' },
  { name: 'DAEWOO Express', country: 'Pakistan', logo: 'daewoo.png', plate: 'paper' },
  { name: 'OVAL', country: 'USA', logo: 'oval.png', plate: 'paper' },
  { name: 'American Drone Association', country: 'USA', logo: 'ada.png', plate: 'paper' },
  { name: 'E-Pro Bot', country: 'Canada', logo: 'eprobot.png', plate: 'paper' },
  { name: 'DNA-Micro · Connectivo', country: 'USA', logo: 'connectivo.png', plate: 'paper' },
  { name: 'Reminder Media', country: 'USA', logo: 'reminder.svg', plate: 'paper' },
  { name: 'Star Corporation', country: 'UAE', logo: 'starcorp.png', plate: 'paper' },
  { name: 'PulseMedix', country: 'Medical billing', logo: 'pulsemedix.png', plate: 'paper' },
];

export const launches = [
  { name: 'OVAL Smart Doorbell', place: 'Irvine, USA', body: 'Ran the product launch, visuals and Kickstarter campaign.', result: '$100K raised' },
  { name: 'Netwrix GroupID', place: 'Enterprise software', body: 'Redesigned the identity-management interface and built the interactive demo.', result: '−30% support tickets' },
  { name: 'Accenture F&B portfolio', place: 'UAE', body: 'Websites, app designs and launch material for ten restaurant and lounge brands.', result: '10 brands' },
  { name: 'American Drone Association', place: 'USA', body: 'Complete online presence, a member portal and automated social campaigns.', result: 'Site + portal' },
  { name: 'E-Pro Bot', place: 'Canada', body: '3D product models, launch material and outreach campaigns for a robotics company.', result: '3D + launch' },
  { name: 'Star Corporation', place: 'UAE', body: 'Brand and UX guidelines for the parent company and its three brands.', result: '4 brand systems' },
  { name: 'PulseMedix', place: 'Medical billing', body: 'Created the online presence and brand identity, and launched the medical billing setup module.', result: 'Brand + billing module' },
];

export const stack = [
  { title: 'AI engineering & automation', accent: 'mint', items: ['Claude Code', 'Cursor', 'Gemini API', 'Google AI Studio', 'n8n', 'LLM integration', 'AI agents', 'Process automation'] },
  { title: 'Languages & frameworks', accent: 'cobalt', items: ['TypeScript', 'JavaScript', 'Python', 'PHP', 'React', 'Next.js', 'Node.js', 'Tailwind CSS', 'WordPress'] },
  { title: 'Data, cloud & DevOps', accent: 'teal', items: ['PostgreSQL', 'MySQL', 'Firebase', 'Multi-tenant design', 'RBAC', 'AWS', 'Google Cloud', 'Git / GitHub'] },
  { title: 'Leadership', accent: 'saffron', items: ['Technology roadmaps', 'Digital transformation', 'Agile delivery', 'Team leadership', 'Investor communication', 'Remote teams'] },
  { title: 'Design, AI-powered', accent: 'magenta', items: ['Google Stitch', 'Figma', 'Midjourney', 'Adobe Firefly', 'Google VEO 3', 'Design systems', 'WCAG'] },
  { title: 'Motion, 3D & classic tools', accent: 'vermilion', items: ['After Effects', 'Premiere Pro', 'Photoshop', 'Illustrator', 'Blender', '3D Studio Max', 'Lumion', 'VizRT'] },
];

export const education = [
  { year: '2013', title: 'Master of Multimedia Arts', org: 'National College of Arts, Lahore' },
  { year: '2011', title: 'Bachelor of Graphic Design', org: 'GC University, Faisalabad' },
  { year: '2007', title: 'Certificate in Web Development & Programming', org: 'APTECH Computer Education' },
];
export const teaching = [
  { year: '2022 — 23', title: 'Lecturer, Digital Production & Multimedia', org: 'TMUC Faisalabad, for the University for the Creative Arts (UK)' },
  { year: '2014 — 15', title: 'Lecturer, Web Development & Software', org: 'UET, Lahore' },
  { year: '2011 — 13', title: 'Lecturer, 3D Modeling & Design Software', org: 'National Textile University, Faisalabad' },
];

export const contact = {
  email: 'usmanmr@gmail.com', phone: '+92 323 888 6848', linkedin: 'linkedin.com/in/usmanmnr', site: 'xuMax.site/portfolio',
};

// The four disciplines shown as orbits in the About section.
export const skillRings = [
  { key: 'design', accent: '#f0559b', label: 'Design & motion', note: 'Brand, UI, animation and 3D', items: ['UI / UX', 'Brand', 'Motion', '3D', 'Video'] },
  { key: 'code', accent: '#4dff9a', label: 'Engineering', note: 'Full-stack, planned to deployed', items: ['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL'] },
  { key: 'ai', accent: '#ffb22e', label: 'AI automation', note: 'Agents and workflows that replace manual work', items: ['Claude Code', 'AI agents', 'n8n', 'Gemini API'] },
  { key: 'lead', accent: '#6f93ff', label: 'Leadership', note: 'Strategy, delivery and teams', items: ['Strategy', 'Roadmaps', 'Delivery', 'Teams'] },
];
