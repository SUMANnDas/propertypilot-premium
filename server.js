'use strict';

// Smart Property Investment Platform
// Built with Node.js core modules only: http, fs, path, crypto.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');


function loadLocalEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^['\"]|['\"]$/g, '');
  }
}
loadLocalEnv();

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 1024 * 1024;

fs.mkdirSync(DATA_DIR, { recursive: true });

const seedProperties = [
  {
    id: 'prop_001', title: 'The Meridian Residences', city: 'Kolkata', locality: 'New Town, Action Area I', type: 'Apartment', bedrooms: 3, bathrooms: 2,
    area: 1480, price: 9800000, monthlyRent: 39000, maintenance: 3500, yearBuilt: 2023, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
    description: 'A bright, modern residence close to IT hubs, metro connectivity and everyday conveniences.', appreciation: 6.5
  },
  {
    id: 'prop_002', title: 'Lakeview Skyline', city: 'Bengaluru', locality: 'Whitefield', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1180, price: 11200000, monthlyRent: 44000, maintenance: 4200, yearBuilt: 2024, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85',
    description: 'Contemporary apartment in a high-demand technology and employment corridor.', appreciation: 7.2
  },
  {
    id: 'prop_003', title: 'Palm Grove Villas', city: 'Pune', locality: 'Wakad', type: 'Villa', bedrooms: 4, bathrooms: 3,
    area: 2240, price: 18500000, monthlyRent: 68000, maintenance: 6500, yearBuilt: 2022, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85',
    description: 'Low-density villa living with strong access to Pune’s western business districts.', appreciation: 6.8
  },
  {
    id: 'prop_004', title: 'Orbit Business Suites', city: 'Hyderabad', locality: 'Madhapur', type: 'Commercial', bedrooms: 0, bathrooms: 1,
    area: 920, price: 7600000, monthlyRent: 56000, maintenance: 5200, yearBuilt: 2021, status: 'Tenanted',
    image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85',
    description: 'Compact commercial unit in a well-connected business and office district.', appreciation: 7.8
  },
  {
    id: 'prop_005', title: 'Harbour Point Residences', city: 'Mumbai', locality: 'Powai', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1040, price: 16800000, monthlyRent: 65000, maintenance: 6000, yearBuilt: 2020, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=85',
    description: 'An established residential micro-market with business parks and lifestyle amenities nearby.', appreciation: 6.1
  },
  {
    id: 'prop_006', title: 'Cedar Heights', city: 'Chennai', locality: 'OMR, Sholinganallur', type: 'Apartment', bedrooms: 3, bathrooms: 2,
    area: 1360, price: 8900000, monthlyRent: 34000, maintenance: 3000, yearBuilt: 2023, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85',
    description: 'A practical investment option near Chennai’s major IT and business campuses.', appreciation: 6.4
  },
  {
    id: 'prop_007', title: 'The Courtyard Homes', city: 'Kolkata', locality: 'Rajarhat', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1100, price: 7200000, monthlyRent: 28000, maintenance: 2600, yearBuilt: 2022, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85',
    description: 'Well-planned apartment community close to retail, schools and the airport corridor.', appreciation: 6.0
  },
  {
    id: 'prop_008', title: 'Greenline Retail Arcade', city: 'Pune', locality: 'Baner', type: 'Commercial', bedrooms: 0, bathrooms: 1,
    area: 680, price: 6200000, monthlyRent: 47000, maintenance: 4500, yearBuilt: 2021, status: 'Tenanted',
    image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=85',
    description: 'Street-facing retail unit in an active residential and office catchment.', appreciation: 7.0
  },
  {
    id: 'prop_009', title: 'Skypark Terraces', city: 'Hyderabad', locality: 'Kondapur', type: 'Apartment', bedrooms: 3, bathrooms: 3,
    area: 1580, price: 12400000, monthlyRent: 48000, maintenance: 4300, yearBuilt: 2024, status: 'Under construction',
    image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85',
    description: 'A new-build residential option in a growing employment and infrastructure corridor.', appreciation: 7.4
  },
  {
    id: 'prop_010', title: 'Coastal Crest', city: 'Chennai', locality: 'Perungudi', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1020, price: 8100000, monthlyRent: 31000, maintenance: 2800, yearBuilt: 2020, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1200&q=85',
    description: 'A rental-focused home with access to OMR offices and daily amenities.', appreciation: 6.2
  },
  {
    id: 'prop_011', title: 'The Glasshouse at Alipore', city: 'Kolkata', locality: 'Alipore', type: 'Apartment', bedrooms: 3, bathrooms: 3,
    area: 1720, price: 14200000, monthlyRent: 52000, maintenance: 5200, yearBuilt: 2024, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
    description: 'An airy contemporary home with generous glazing and access to the city’s established south Kolkata neighbourhoods.', appreciation: 6.3
  },
  {
    id: 'prop_012', title: 'Lakefront Atelier', city: 'Kolkata', locality: 'New Town, Eco Park', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1240, price: 8750000, monthlyRent: 33500, maintenance: 3100, yearBuilt: 2025, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=85',
    description: 'A light-filled apartment close to green spaces, retail and the New Town business district.', appreciation: 6.7
  },
  {
    id: 'prop_013', title: 'Palm Court Residence', city: 'Goa', locality: 'Assagao', type: 'Villa', bedrooms: 4, bathrooms: 4,
    area: 2860, price: 32800000, monthlyRent: 118000, maintenance: 11500, yearBuilt: 2023, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=85',
    description: 'A low-density villa concept with shaded outdoor living and a relaxed coastal design language.', appreciation: 7.1
  },
  {
    id: 'prop_014', title: 'The Banyan House', city: 'Pune', locality: 'Koregaon Park', type: 'Apartment', bedrooms: 3, bathrooms: 3,
    area: 1640, price: 17600000, monthlyRent: 62000, maintenance: 5800, yearBuilt: 2022, status: 'Tenanted',
    image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85',
    description: 'A spacious city residence in a mature neighbourhood with established dining and lifestyle amenities.', appreciation: 6.6
  },
  {
    id: 'prop_015', title: 'Parkside Verandah', city: 'Bengaluru', locality: 'Sarjapur Road', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1210, price: 10400000, monthlyRent: 41500, maintenance: 3900, yearBuilt: 2024, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1200&q=85',
    description: 'A contemporary residence close to technology campuses and the eastern employment corridor.', appreciation: 7.0
  },
  {
    id: 'prop_016', title: 'Terrace House 08', city: 'Hyderabad', locality: 'Jubilee Hills', type: 'Villa', bedrooms: 4, bathrooms: 4,
    area: 3120, price: 38500000, monthlyRent: 145000, maintenance: 12000, yearBuilt: 2021, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600047509358-9dc75507daeb?auto=format&fit=crop&w=1200&q=85',
    description: 'A private villa with broad living spaces in one of the city’s established residential pockets.', appreciation: 7.3
  },
  {
    id: 'prop_017', title: 'The Canopy Residences', city: 'Mumbai', locality: 'Powai', type: 'Apartment', bedrooms: 3, bathrooms: 2,
    area: 1490, price: 24600000, monthlyRent: 89000, maintenance: 8200, yearBuilt: 2023, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85',
    description: 'A well-connected residence surrounded by office clusters, lakeside trails and everyday amenities.', appreciation: 6.4
  },
  {
    id: 'prop_018', title: 'Marina Light', city: 'Chennai', locality: 'ECR, Thiruvanmiyur', type: 'Apartment', bedrooms: 3, bathrooms: 3,
    area: 1780, price: 15600000, monthlyRent: 59000, maintenance: 5600, yearBuilt: 2022, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1200&q=85',
    description: 'A coastal city home with generous daylight and access to the East Coast Road corridor.', appreciation: 6.5
  },
  {
    id: 'prop_019', title: 'The Courtyard at Gachibowli', city: 'Hyderabad', locality: 'Gachibowli', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1290, price: 10300000, monthlyRent: 40500, maintenance: 3700, yearBuilt: 2025, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
    description: 'A practical investment-led apartment in a strong office and education catchment.', appreciation: 7.2
  },
  {
    id: 'prop_020', title: 'Olive Grove Estate', city: 'Jaipur', locality: 'Vaishali Nagar', type: 'Villa', bedrooms: 4, bathrooms: 3,
    area: 2550, price: 19800000, monthlyRent: 69000, maintenance: 6500, yearBuilt: 2022, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85',
    description: 'A private family home with a landscaped courtyard and easy access to west Jaipur.', appreciation: 6.9
  },
  {
    id: 'prop_021', title: 'The Linden Residences', city: 'Ahmedabad', locality: 'Bodakdev', type: 'Apartment', bedrooms: 3, bathrooms: 3,
    area: 1860, price: 15600000, monthlyRent: 57000, maintenance: 5400, yearBuilt: 2023, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85',
    description: 'A modern residence in a sought-after business and lifestyle neighbourhood.', appreciation: 6.7
  },
  {
    id: 'prop_022', title: 'Harbour House', city: 'Kochi', locality: 'Marine Drive', type: 'Apartment', bedrooms: 3, bathrooms: 3,
    area: 1660, price: 13200000, monthlyRent: 49000, maintenance: 4800, yearBuilt: 2021, status: 'Tenanted',
    image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85',
    description: 'A waterfront-facing apartment with city access and established rental demand assumptions.', appreciation: 6.1
  },
  {
    id: 'prop_023', title: 'The Atelier Offices', city: 'Bengaluru', locality: 'Indiranagar', type: 'Commercial', bedrooms: 0, bathrooms: 2,
    area: 1120, price: 15400000, monthlyRent: 98000, maintenance: 9600, yearBuilt: 2022, status: 'Tenanted',
    image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85',
    description: 'A compact office floorplate suited to small teams and professional services.', appreciation: 7.4
  },
  {
    id: 'prop_024', title: 'Sunroom at Baner', city: 'Pune', locality: 'Baner', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1160, price: 9400000, monthlyRent: 36500, maintenance: 3300, yearBuilt: 2024, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
    description: 'A bright contemporary home close to the city’s growing western business districts.', appreciation: 6.8
  },
  {
    id: 'prop_025', title: 'Cedar Lane Bungalow', city: 'Chennai', locality: 'Anna Nagar', type: 'Villa', bedrooms: 4, bathrooms: 3,
    area: 2420, price: 26800000, monthlyRent: 89000, maintenance: 7000, yearBuilt: 2020, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=85',
    description: 'A low-rise family residence with a calm street frontage and generous interior area.', appreciation: 6.2
  },
  {
    id: 'prop_026', title: 'Skyline Foundry', city: 'Delhi NCR', locality: 'Sector 62, Noida', type: 'Commercial', bedrooms: 0, bathrooms: 1,
    area: 880, price: 8800000, monthlyRent: 64000, maintenance: 5900, yearBuilt: 2023, status: 'Tenanted',
    image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85',
    description: 'An office unit with access to metro connectivity and the Noida employment corridor.', appreciation: 7.5
  },
  {
    id: 'prop_027', title: 'The Fern Courtyard', city: 'Kochi', locality: 'Kakkanad', type: 'Apartment', bedrooms: 2, bathrooms: 2,
    area: 1180, price: 7800000, monthlyRent: 29500, maintenance: 2800, yearBuilt: 2025, status: 'Ready to move',
    image: 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1200&q=85',
    description: 'A practical apartment option near Infopark and everyday services.', appreciation: 6.4
  },
  {
    id: 'prop_028', title: 'The Solstice Plot', city: 'Goa', locality: 'Siolim', type: 'Plot', bedrooms: 0, bathrooms: 0,
    area: 4200, price: 12500000, monthlyRent: 0, maintenance: 0, yearBuilt: 2025, status: 'Available',
    image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85',
    description: 'A residential land parcel for buyers researching a longer-term build or land-hold strategy.', appreciation: 7.0
  }
];

function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    const adminSalt = crypto.randomBytes(16).toString('hex');
    const adminHash = crypto.scryptSync('Admin@123', adminSalt, 64).toString('hex');
    const initial = {
      users: [{
        id: 'usr_admin', name: 'Platform Administrator', email: 'admin@propertypilot.local',
        salt: adminSalt, passwordHash: adminHash, role: 'admin', active: true,
        createdAt: new Date().toISOString()
      }],
      properties: seedProperties,
      favorites: {},
      auditLog: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (error) {
    console.error('Could not read data/db.json:', error.message);
    process.exit(1);
  }
}

let db = loadDb();
// Merge the expanded demo inventory into an existing db.json without overwriting admin edits.
let inventoryChanged = false;
for (const property of seedProperties) {
  if (!db.properties.some(item => item.id === property.id)) {
    db.properties.push(property);
    inventoryChanged = true;
  }
}
for (const property of db.properties) {
  if (!property.source) { property.source = 'PropertyPilot curated demo'; inventoryChanged = true; }
}
if (inventoryChanged) fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
const sessions = new Map();
let lastNominatimRequestAt = 0;

function saveDb() {
  const temporary = `${DB_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(db, null, 2));
  fs.renameSync(temporary, DB_FILE);
}

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function safeUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active, createdAt: user.createdAt };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(payload));
}

function getToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function getCurrentUser(req) {
  const token = getToken(req);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(token);
    return null;
  }
  const user = db.users.find(item => item.id === session.userId && item.active);
  return user || null;
}

function requireAuth(req, res, role) {
  const user = getCurrentUser(req);
  if (!user) {
    sendJson(res, 401, { error: 'Please sign in to continue.' });
    return null;
  }
  if (role && user.role !== role) {
    sendJson(res, 403, { error: 'You do not have permission to perform this action.' });
    return null;
  }
  return user;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (Buffer.byteLength(data) > MAX_BODY_BYTES) {
        reject(new Error('Request body is too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); }
      catch { reject(new Error('Request body must be valid JSON.')); }
    });
    req.on('error', reject);
  });
}

function cleanText(value, max = 160) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function numberInRange(value, min, max, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  return number;
}

function recordAudit(user, action, detail = '') {
  db.auditLog.unshift({ id: makeId('log'), userId: user.id, userName: user.name, action, detail, at: new Date().toISOString() });
  db.auditLog = db.auditLog.slice(0, 150);
}

function investmentCalculation(input) {
  const price = numberInRange(input.price, 100000, 10000000000, 'Property price');
  const downPaymentPercent = numberInRange(input.downPaymentPercent ?? 20, 0, 100, 'Down payment');
  const annualInterestRate = numberInRange(input.annualInterestRate ?? 8.5, 0, 30, 'Interest rate');
  const tenureYears = numberInRange(input.tenureYears ?? 20, 1, 40, 'Loan tenure');
  const monthlyRent = numberInRange(input.monthlyRent ?? 0, 0, 10000000, 'Monthly rent');
  const maintenance = numberInRange(input.maintenance ?? 0, 0, 1000000, 'Monthly maintenance');
  const vacancyRate = numberInRange(input.vacancyRate ?? 5, 0, 100, 'Vacancy rate');
  const appreciationRate = numberInRange(input.appreciationRate ?? 6, -20, 30, 'Appreciation rate');
  const holdingYears = numberInRange(input.holdingYears ?? 5, 1, 40, 'Holding period');
  const transactionCostPercent = numberInRange(input.transactionCostPercent ?? 6, 0, 25, 'Transaction costs');

  const downPayment = price * downPaymentPercent / 100;
  const loanAmount = price - downPayment;
  const months = Math.round(tenureYears * 12);
  const monthlyRate = annualInterestRate / 1200;
  const emi = loanAmount === 0 ? 0 : monthlyRate === 0
    ? loanAmount / months
    : loanAmount * monthlyRate * Math.pow(1 + monthlyRate, months) / (Math.pow(1 + monthlyRate, months) - 1);
  const effectiveRent = monthlyRent * (1 - vacancyRate / 100);
  const netRent = effectiveRent - maintenance;
  const monthlyCashFlow = netRent - emi;
  const grossYield = (monthlyRent * 12 / price) * 100;
  const netYield = (netRent * 12 / price) * 100;
  const totalInterest = Math.max(0, emi * months - loanAmount);
  const transactionCosts = price * transactionCostPercent / 100;
  const initialInvestment = downPayment + transactionCosts;

  const projectionMonths = Math.round(holdingYears * 12);
  const amortizationMonths = Math.min(projectionMonths, months);
  let remainingBalance = loanAmount;
  if (loanAmount > 0) {
    for (let month = 0; month < amortizationMonths; month += 1) {
      const interest = remainingBalance * monthlyRate;
      const principalPaid = Math.min(remainingBalance, Math.max(0, emi - interest));
      remainingBalance -= principalPaid;
    }
  }
  const projectedValue = price * Math.pow(1 + appreciationRate / 100, holdingYears);
  // Count rental cash flow after EMI. The reduction in outstanding principal is
  // already reflected in projectedEquity, so adding gross rent here would double-count it.
  const accumulatedCashFlow = monthlyCashFlow * amortizationMonths + netRent * (projectionMonths - amortizationMonths);
  const projectedEquity = projectedValue - remainingBalance;
  const projectedProfit = projectedEquity + accumulatedCashFlow - initialInvestment;
  const projectedRoi = initialInvestment > 0 ? projectedProfit / initialInvestment * 100 : 0;
  const rentToEmi = emi > 0 ? netRent / emi : 0;

  return {
    inputs: { price, downPaymentPercent, annualInterestRate, tenureYears, monthlyRent, maintenance, vacancyRate, appreciationRate, holdingYears, transactionCostPercent },
    loanAmount, downPayment, transactionCosts, initialInvestment, emi, totalInterest,
    effectiveRent, netRent, monthlyCashFlow, grossYield, netYield, rentToEmi,
    projectedValue, remainingBalance, projectedEquity, accumulatedCashFlow, projectedProfit, projectedRoi
  };
}

function propertyPayload(input) {
  const title = cleanText(input.title, 90);
  const city = cleanText(input.city, 60);
  const locality = cleanText(input.locality, 100);
  const type = cleanText(input.type, 30);
  if (!title || !city || !locality || !['Apartment', 'Villa', 'Commercial', 'Plot'].includes(type)) {
    throw new Error('Title, city, locality and a valid property type are required.');
  }
  return {
    title, city, locality, type,
    bedrooms: numberInRange(input.bedrooms ?? 0, 0, 20, 'Bedrooms'),
    bathrooms: numberInRange(input.bathrooms ?? 0, 0, 20, 'Bathrooms'),
    area: numberInRange(input.area, 100, 100000, 'Area'),
    price: numberInRange(input.price, 100000, 10000000000, 'Price'),
    monthlyRent: numberInRange(input.monthlyRent, 0, 10000000, 'Monthly rent'),
    maintenance: numberInRange(input.maintenance ?? 0, 0, 1000000, 'Maintenance'),
    yearBuilt: numberInRange(input.yearBuilt ?? new Date().getFullYear(), 1950, 2100, 'Year built'),
    status: cleanText(input.status || 'Ready to move', 40),
    image: cleanText(input.image || '', 500),
    description: cleanText(input.description || '', 500),
    appreciation: numberInRange(input.appreciation ?? 6, -20, 30, 'Appreciation')
  };
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method;

  // Health check
  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { status: 'ok', service: 'Smart Property Investment API', timestamp: new Date().toISOString() });
  }

  // Optional external data-provider status (secrets are never returned to the browser).
  if (pathname === '/api/integrations/status' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    return sendJson(res, 200, { providers: {
      localApi: true,
      rentcast: Boolean(process.env.RENTCAST_API_KEY),
      unsplash: Boolean(process.env.UNSPLASH_ACCESS_KEY),
      geocoding: true
    } });
  }

  // RentCast's listing feed currently covers US sale/rental listings. Keep it separate
  // from the built-in INR demo inventory so currencies and market coverage are not mixed.
  if (pathname === '/api/integrations/rentcast/sale' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    const key = process.env.RENTCAST_API_KEY;
    if (!key) return sendJson(res, 503, { error: 'RentCast is not configured. Add RENTCAST_API_KEY to your .env file and restart the server.' });
    const city = cleanText(url.searchParams.get('city') || '', 70);
    const state = cleanText(url.searchParams.get('state') || '', 2).toUpperCase();
    const limit = Math.max(1, Math.min(25, Number(url.searchParams.get('limit')) || 12));
    if (!city || !/^[A-Z]{2}$/.test(state)) return sendJson(res, 400, { error: 'A US city and two-letter state code are required.' });
    const endpoint = new URL('https://api.rentcast.io/v1/listings/sale');
    endpoint.searchParams.set('city', city);
    endpoint.searchParams.set('state', state);
    endpoint.searchParams.set('status', 'Active');
    endpoint.searchParams.set('limit', String(limit));
    try {
      const response = await fetch(endpoint, { headers: { 'X-Api-Key': key, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      const payload = await response.json().catch(() => []);
      if (!response.ok) return sendJson(res, response.status === 401 ? 502 : response.status, { error: payload.message || payload.error || `RentCast returned HTTP ${response.status}. Check the API key and quota.` });
      const listings = (Array.isArray(payload) ? payload : []).map(item => ({
        id: String(item.id || makeId('rentcast')),
        title: item.addressLine1 || item.formattedAddress || 'Property listing',
        address: item.formattedAddress || '',
        city: item.city || city,
        state: item.state || state,
        zipCode: item.zipCode || '',
        propertyType: item.propertyType || 'Property',
        bedrooms: Number.isFinite(Number(item.bedrooms)) ? Number(item.bedrooms) : null,
        bathrooms: Number.isFinite(Number(item.bathrooms)) ? Number(item.bathrooms) : null,
        area: Number(item.squareFootage) || 0,
        price: Number(item.price) || 0,
        status: item.status || 'Active',
        listedDate: item.listedDate || null,
        source: 'RentCast'
      }));
      recordAudit(user, 'Loaded external listings', `${listings.length} RentCast listings · ${city}, ${state}`);
      saveDb();
      return sendJson(res, 200, { provider: 'RentCast', market: `${city}, ${state}, USA`, currency: 'USD', listings, total: listings.length });
    } catch (error) {
      return sendJson(res, 502, { error: `Could not reach RentCast: ${error.name === 'TimeoutError' ? 'request timed out' : error.message}` });
    }
  }

  // Unsplash image search is proxied through the server to keep the access key private.
  if (pathname === '/api/integrations/unsplash/search' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    const key = process.env.UNSPLASH_ACCESS_KEY;
    if (!key) return sendJson(res, 503, { error: 'Unsplash is not configured. Add UNSPLASH_ACCESS_KEY to your .env file and restart the server.' });
    const query = cleanText(url.searchParams.get('query') || 'modern architecture home', 100);
    const perPage = Math.max(1, Math.min(12, Number(url.searchParams.get('per_page')) || 9));
    const endpoint = new URL('https://api.unsplash.com/search/photos');
    endpoint.searchParams.set('query', query);
    endpoint.searchParams.set('per_page', String(perPage));
    endpoint.searchParams.set('orientation', 'landscape');
    try {
      const response = await fetch(endpoint, { headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' }, signal: AbortSignal.timeout(12000) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) return sendJson(res, response.status === 401 ? 502 : response.status, { error: payload.errors?.[0] || `Unsplash returned HTTP ${response.status}.` });
      const photos = (payload.results || []).map(photo => ({
        id: photo.id,
        image: photo.urls?.regular || photo.urls?.small || '',
        alt: photo.alt_description || photo.description || query,
        credit: photo.user?.name || 'Unsplash photographer',
        photographerUrl: photo.user?.links?.html || 'https://unsplash.com',
        link: photo.links?.html || 'https://unsplash.com'
      })).filter(photo => photo.image);
      return sendJson(res, 200, { provider: 'Unsplash', photos, total: Number(payload.total) || photos.length });
    } catch (error) {
      return sendJson(res, 502, { error: `Could not reach Unsplash: ${error.name === 'TimeoutError' ? 'request timed out' : error.message}` });
    }
  }

  // Nominatim geocoding is public; requests are throttled to respect its usage policy.
  if (pathname === '/api/integrations/geocode' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    const query = cleanText(url.searchParams.get('q') || '', 120);
    if (query.length < 3) return sendJson(res, 400, { error: 'Enter at least three characters.' });
    const wait = Math.max(0, 1100 - (Date.now() - lastNominatimRequestAt));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    lastNominatimRequestAt = Date.now();
    const endpoint = new URL('https://nominatim.openstreetmap.org/search');
    endpoint.searchParams.set('q', query);
    endpoint.searchParams.set('format', 'jsonv2');
    endpoint.searchParams.set('addressdetails', '1');
    endpoint.searchParams.set('limit', '5');
    try {
      const response = await fetch(endpoint, { headers: { 'User-Agent': 'PropertyPilotLocalDemo/1.0 (property research and geocoding demo)', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(12000) });
      const payload = await response.json().catch(() => []);
      if (!response.ok) return sendJson(res, 502, { error: `OpenStreetMap geocoding returned HTTP ${response.status}.` });
      const places = (Array.isArray(payload) ? payload : []).map(item => ({
        name: item.name || item.display_name?.split(',')[0] || 'Location',
        displayName: item.display_name || '',
        lat: Number(item.lat), lon: Number(item.lon),
        type: item.type || '', category: item.category || item.class || ''
      }));
      return sendJson(res, 200, { provider: 'OpenStreetMap Nominatim', places });
    } catch (error) {
      return sendJson(res, 502, { error: `Could not reach OpenStreetMap: ${error.name === 'TimeoutError' ? 'request timed out' : error.message}` });
    }
  }

  // Authentication
  if (pathname === '/api/auth/register' && method === 'POST') {
    const body = await readBody(req);
    const name = cleanText(body.name, 80);
    const email = cleanText(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (name.length < 2) return sendJson(res, 400, { error: 'Please enter your full name.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: 'Enter a valid email address.' });
    if (password.length < 8) return sendJson(res, 400, { error: 'Password must contain at least 8 characters.' });
    if (db.users.some(user => user.email === email)) return sendJson(res, 409, { error: 'An account with this email already exists.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const user = { id: makeId('usr'), name, email, salt, passwordHash: crypto.scryptSync(password, salt, 64).toString('hex'), role: 'user', active: true, createdAt: new Date().toISOString() };
    db.users.push(user);
    saveDb();
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    recordAudit(user, 'Account created');
    saveDb();
    return sendJson(res, 201, { token, user: safeUser(user) });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readBody(req);
    const email = cleanText(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const user = db.users.find(item => item.email === email);
    if (!user || !user.active) return sendJson(res, 401, { error: 'Incorrect email or password, or the account is disabled.' });
    const candidate = crypto.scryptSync(password, user.salt, 64);
    const stored = Buffer.from(user.passwordHash, 'hex');
    if (candidate.length !== stored.length || !crypto.timingSafeEqual(candidate, stored)) {
      return sendJson(res, 401, { error: 'Incorrect email or password, or the account is disabled.' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    recordAudit(user, 'Signed in');
    saveDb();
    return sendJson(res, 200, { token, user: safeUser(user) });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    const token = getToken(req);
    if (token) sessions.delete(token);
    return sendJson(res, 200, { message: 'Signed out successfully.' });
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    return sendJson(res, 200, { user: safeUser(user) });
  }

  // Investment calculation API
  if (pathname === '/api/calculations/investment' && method === 'POST') {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = await readBody(req);
    try {
      const result = investmentCalculation(body);
      recordAudit(user, 'Ran investment analysis', `₹${Math.round(result.inputs.price).toLocaleString('en-IN')} property`);
      saveDb();
      return sendJson(res, 200, { result });
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
  }

  // Property collection
  if (pathname === '/api/properties' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const city = (url.searchParams.get('city') || '').toLowerCase();
    const type = (url.searchParams.get('type') || '').toLowerCase();
    const properties = db.properties.filter(property => {
      const searchMatch = !search || `${property.title} ${property.city} ${property.locality} ${property.description}`.toLowerCase().includes(search);
      const cityMatch = !city || property.city.toLowerCase() === city;
      const typeMatch = !type || property.type.toLowerCase() === type;
      return searchMatch && cityMatch && typeMatch;
    });
    return sendJson(res, 200, { properties, total: properties.length });
  }

  const propertyMatch = pathname.match(/^\/api\/properties\/([^/]+)$/);
  if (propertyMatch && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    const property = db.properties.find(item => item.id === propertyMatch[1]);
    return property ? sendJson(res, 200, { property }) : sendJson(res, 404, { error: 'Property not found.' });
  }

  if (pathname === '/api/properties' && method === 'POST') {
    const user = requireAuth(req, res, 'admin');
    if (!user) return;
    const body = await readBody(req);
    try {
      const property = { id: makeId('prop'), ...propertyPayload(body) };
      db.properties.unshift(property);
      recordAudit(user, 'Created property', property.title);
      saveDb();
      return sendJson(res, 201, { property });
    } catch (error) { return sendJson(res, 400, { error: error.message }); }
  }

  if (propertyMatch && method === 'PUT') {
    const user = requireAuth(req, res, 'admin');
    if (!user) return;
    const index = db.properties.findIndex(item => item.id === propertyMatch[1]);
    if (index < 0) return sendJson(res, 404, { error: 'Property not found.' });
    const body = await readBody(req);
    try {
      db.properties[index] = { id: propertyMatch[1], ...propertyPayload(body) };
      recordAudit(user, 'Updated property', db.properties[index].title);
      saveDb();
      return sendJson(res, 200, { property: db.properties[index] });
    } catch (error) { return sendJson(res, 400, { error: error.message }); }
  }

  if (propertyMatch && method === 'DELETE') {
    const user = requireAuth(req, res, 'admin');
    if (!user) return;
    const index = db.properties.findIndex(item => item.id === propertyMatch[1]);
    if (index < 0) return sendJson(res, 404, { error: 'Property not found.' });
    const [removed] = db.properties.splice(index, 1);
    Object.keys(db.favorites).forEach(userId => { db.favorites[userId] = (db.favorites[userId] || []).filter(id => id !== removed.id); });
    recordAudit(user, 'Deleted property', removed.title);
    saveDb();
    return sendJson(res, 200, { message: 'Property deleted.' });
  }
  

  // User favourites / saved properties
  if (pathname === '/api/favorites' && method === 'GET') {
    const user = requireAuth(req, res);
    if (!user) return;
    const ids = db.favorites[user.id] || [];
    return sendJson(res, 200, { properties: db.properties.filter(property => ids.includes(property.id)), ids });
  }

  const favoriteMatch = pathname.match(/^\/api\/favorites\/([^/]+)$/);
  if (favoriteMatch && ['POST', 'DELETE'].includes(method)) {
    const user = requireAuth(req, res);
    if (!user) return;
    const propertyId = favoriteMatch[1];
    if (!db.properties.some(property => property.id === propertyId)) return sendJson(res, 404, { error: 'Property not found.' });
    db.favorites[user.id] ||= [];
    if (method === 'POST' && !db.favorites[user.id].includes(propertyId)) db.favorites[user.id].push(propertyId);
    if (method === 'DELETE') db.favorites[user.id] = db.favorites[user.id].filter(id => id !== propertyId);
    saveDb();
    return sendJson(res, 200, { ids: db.favorites[user.id] });
  }


  // Admin overview, user management and activity
  if (pathname === '/api/admin/overview' && method === 'GET') {
    const user = requireAuth(req, res, 'admin');
    if (!user) return;
    const activeUsers = db.users.filter(item => item.active && item.role === 'user').length;
    const totalValue = db.properties.reduce((sum, property) => sum + property.price, 0);
    const averageGrossYield = db.properties.length
      ? db.properties.reduce((sum, property) => sum + property.monthlyRent * 12 / property.price * 100, 0) / db.properties.length : 0;
    return sendJson(res, 200, {
      stats: { totalProperties: db.properties.length, activeUsers, totalUsers: db.users.length, totalValue, averageGrossYield },
      users: db.users.map(safeUser),
      auditLog: db.auditLog.slice(0, 12)
    });
  }

  const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/status$/);
  if (userMatch && method === 'PATCH') {
    const admin = requireAuth(req, res, 'admin');
    if (!admin) return;
    const body = await readBody(req);
    const target = db.users.find(item => item.id === userMatch[1]);
    if (!target) return sendJson(res, 404, { error: 'User not found.' });
    if (target.role === 'admin') return sendJson(res, 400, { error: 'Administrator accounts cannot be disabled here.' });
    target.active = Boolean(body.active);
    recordAudit(admin, target.active ? 'Enabled user account' : 'Disabled user account', target.email);
    saveDb();
    return sendJson(res, 200, { user: safeUser(target) });
  }

  return sendJson(res, 404, { error: 'API endpoint not found.' });
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

function serveStatic(req, res, url) {
  let requestPath = decodeURIComponent(url.pathname);
  if (requestPath === '/') requestPath = '/index.html';
  const resolved = path.resolve(PUBLIC_DIR, `.${requestPath}`);
  if (!resolved.startsWith(`${PUBLIC_DIR}${path.sep}`) && resolved !== PUBLIC_DIR) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(resolved, (error, content) => {
    if (error) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      if (requestPath.endsWith('.html') || !path.extname(requestPath)) {
        return fs.readFile(fallback, (fallbackError, html) => {
          if (fallbackError) { res.writeHead(404); return res.end('Not Found'); }
          res.writeHead(200, { 'Content-Type': mimeTypes['.html'], 'X-Content-Type-Options': 'nosniff' });
          res.end(html);
        });
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('File Not Found');
    }
    const contentType = mimeTypes[path.extname(resolved).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
      return res.end('Method Not Allowed');
    }
    return serveStatic(req, res, url);
  } catch (error) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${url.pathname}:`, error.message);
    if (!res.headersSent) sendJson(res, 500, { error: 'Unexpected server error.' });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log('\n  PropertyPilot server is running');
  console.log(`  Local:   http://${HOST}:${PORT}`);
  console.log(`  API:     http://${HOST}:${PORT}/api/health`);
  console.log('  Admin:   admin@propertypilot.local / Admin@123\n');
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') console.error(`Port ${PORT} is already in use. Stop the other server or set PORT to another value.`);
  else console.error('Server error:', error);
  process.exit(1);
});
