// Thirty real places. The map of each one is a file made from open map data; this is what the game adds to it.
// good: what the city is known for, 12% better there. land: how dear its plots are. look: colours of its streets.
const L = (id, city, area, state, land, good, why, look) => ({ id, city, area, state, land, good: good.split(' '), why, look, foot: 1 + (land - 1) * .2, rent: 1 + (land - 1) * .32 });
export const CITIES = [
  L('noida', 'Noida', 'Sector 18', 'Uttar Pradesh', 1.1, 'pg garment device', 'Garment exporters, phone makers and thousands of students and office workers looking for a room.', 'plain'),
  L('delhi', 'New Delhi', 'Connaught Place', 'Delhi', 1.6, 'fashion dhaba hotel', 'The whole country comes here to shop, eat and stay the night.', 'white'),
  L('gurugram', 'Gurugram', 'Cyber City', 'Haryana', 1.35, 'cycle offices auto', 'Car and motorcycle plants on one side of the highway, glass offices on the other.', 'glass'),
  L('mumbai', 'Mumbai', 'Marine Drive', 'Maharashtra', 1.9, 'cinema hotel offices', 'Finance, films and the sea. Land has never been cheap.', 'stone'),
  L('bandra', 'Mumbai', 'Bandra Kurla', 'Maharashtra', 1.8, 'fashion cinema offices', 'Banks and film people within a few streets of each other.', 'glass'),
  L('bengaluru', 'Bengaluru', 'MG Road', 'Karnataka', 1.4, 'itpark soft space', 'Software and satellites, and engineers for both.', 'garden'),
  L('koramangala', 'Bengaluru', 'Koramangala', 'Karnataka', 1.3, 'pg dhaba soft', 'Half the city’s start-ups began in a shared flat here.', 'garden'),
  L('hyderabad', 'Hyderabad', 'HITEC City', 'Telangana', 1.2, 'pharma itpark soft', 'Medicines and software for the world.', 'glass'),
  L('charminar', 'Hyderabad', 'Charminar', 'Telangana', .95, 'dhaba jewel gold', 'Pearls, bangles and biryani, sold in the same lanes for four centuries.', 'old'),
  L('chennai', 'Chennai', 'Marina', 'Tamil Nadu', 1.3, 'shoes parts auto', 'Car plants and leather workshops, with a port to send it all out.', 'coast'),
  L('kolkata', 'Kolkata', 'Park Street', 'West Bengal', 1.15, 'sweet plant timber', 'Tea auctions, jute and the best sweets in the country.', 'faded'),
  L('pune', 'Pune', 'Koregaon Park', 'Maharashtra', 1.2, 'school parts auto', 'Colleges and car factories.', 'garden'),
  L('ahmedabad', 'Ahmedabad', 'Sabarmati Riverfront', 'Gujarat', 1, 'textile chem pharma', 'Mills made the city. Chemicals and medicines followed.', 'brick'),
  L('jaipur', 'Jaipur', 'Pink City', 'Rajasthan', .95, 'hotel gold jewel', 'Gem cutters, jewellers and visitors from everywhere.', 'pink'),
  L('lucknow', 'Lucknow', 'Hazratganj', 'Uttar Pradesh', .9, 'garden dhaba garment', 'Kebabs, chikan embroidery and mango orchards.', 'faded'),
  L('chandigarh', 'Chandigarh', 'Sector 17', 'Chandigarh', 1.15, 'villas school pharma', 'Planned from scratch, green, and good to live in.', 'grey'),
  L('surat', 'Surat', 'Ring Road', 'Gujarat', .95, 'textile garment gold', 'Synthetic cloth and polished diamonds.', 'brick'),
  L('kochi', 'Kochi', 'Marine Drive', 'Kerala', 1.05, 'truck plant refinery', 'A spice port with a refinery behind it.', 'coast'),
  L('varanasi', 'Varanasi', 'The Ghats', 'Uttar Pradesh', .85, 'sweet garment hotel', 'Silk weavers, and pilgrims arriving by every train.', 'old'),
  L('indore', 'Indore', 'Rajwada', 'Madhya Pradesh', .85, 'food sweet pharma', 'Namkeen by day, street food until two in the morning.', 'faded'),
  L('bhopal', 'Bhopal', 'Upper Lake', 'Madhya Pradesh', .8, 'power school appl', 'Two lakes and a tradition of heavy electrical engineering.', 'plain'),
  L('nagpur', 'Nagpur', 'Sitabuldi', 'Maharashtra', .8, 'truck garden godown', 'Oranges, and the middle of every road map.', 'plain'),
  L('patna', 'Patna', 'Gandhi Maidan', 'Bihar', .85, 'farm garden school', 'Rich river soil, and classrooms full of exam students.', 'faded'),
  L('guwahati', 'Guwahati', 'Fancy Bazaar', 'Assam', .85, 'plant oilfield refinery', 'Tea and oil, on the bank of the Brahmaputra.', 'garden'),
  L('vizag', 'Visakhapatnam', 'Beach Road', 'Andhra Pradesh', .9, 'truck metal refinery', 'A deep port, a steel plant and a refinery.', 'coast'),
  L('amritsar', 'Amritsar', 'Golden Temple', 'Punjab', .85, 'farm dhaba textile', 'Wheat country, woollens and the finest dhabas.', 'brick'),
  L('panaji', 'Panaji', 'Mandovi', 'Goa', 1.15, 'drinks hotel banquet', 'Holidays and weddings.', 'goa'),
  L('coimbatore', 'Coimbatore', 'Town Hall', 'Tamil Nadu', .9, 'textile appl parts', 'Cotton mills, pumps and motors.', 'coast'),
  L('bhubaneswar', 'Bhubaneswar', 'Master Canteen', 'Odisha', .85, 'mine school metal', 'Ore from the hills, and a city of colleges.', 'plain'),
  L('greaternoida', 'Greater Noida', 'Pari Chowk', 'Uttar Pradesh', .75, 'godown cycle device', 'Wide roads, cheap land and new factories.', 'plain'),
];
export const CITY = Object.fromEntries(CITIES.map((c) => [c.id, c]));
export const ZONES = [['Market', 'Busy streets. Best for shops, restaurants and offices.', '#e0557a'], ['Homes', 'Quiet streets where people live.', '#4f8fd8'], ['Industry', 'Close to big roads. Best for factories and warehouses.', '#8a6fd0'], ['Open land', 'Good soil at the green edge. Best for farms.', '#5aa845']];

export const MU = 14, K = 1 / (2 * MU);                         // metres in one unit of the 3D world; the files count half metres
export const reader = (s, k = K) => { let i = 0, x = 0, y = 0; const n = () => { let v = 0, b, q = 0; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << q; q += 5; } while (b >= 32); return v & 1 ? ~(v >> 1) : v >> 1; }; return { n, pt() { x += n(); y += n(); return [x * k, y * k]; } }; };
const ring = (q) => Array.from({ length: q.n() }, () => q.pt());

// plots, names and streets as plain numbers. Works without a screen, so the tests can use it too
export function parse(j) {
  const N = j.names, nm = (i) => i >= 0 ? N[i] : '', A = j.plot, plots = [], c = CITY[j.id];
  for (let i = 0; i < A.length; i += 11) { const road = nm(A[i + 9]), area = nm(A[i + 10]) || j.area; plots.push({ i: i / 11, x: A[i] * K, z: A[i + 1] * K, r: Math.PI - A[i + 2] * Math.PI / 180, zn: A[i + 3], f: A[i + 4], a: A[i + 5], g: A[i + 6], s: A[i + 7], m: A[i + 8] * 10, road, area }); }
  const o = { ...c, j, plots, start: j.start, half: j.r / MU, labels: j.lab.map(([t, n, x, z]) => ({ t, n: nm(n), x: x * K, z: z * K })), names: j.rn.map(([cl, n, x, z, a]) => ({ cl, n: nm(n), x: x * K, z: z * K, a: a * Math.PI / 180 })), stations: j.stn.map(([n, x, z, r]) => ({ n: nm(n), x: x * K, z: z * K, rail: r })) };
  // which plot is under a point, and which plots are near it
  const G = new Map(), cell = 6, key = (a, b) => a * 1000 + b; for (const p of plots) { const k = key(Math.floor(p.x / cell), Math.floor(p.z / cell)); if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
  o.near = (x, z, d) => { const l = [], a0 = Math.floor((x - d) / cell), a1 = Math.floor((x + d) / cell), b0 = Math.floor((z - d) / cell), b1 = Math.floor((z + d) / cell); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const p of G.get(key(a, b)) || []) { const q = Math.hypot(p.x - x, p.z - z); if (q <= d) l.push([p, q]); } return l.sort((p, q) => p[1] - q[1]); };
  o.at = (x, z, m = 1.32) => { for (const [p] of o.near(x, z, 2.6)) { const c1 = Math.cos(p.r), s1 = Math.sin(p.r), dx = x - p.x, dz = z - p.z; if (Math.abs(dx * c1 - dz * s1) < m && Math.abs(dx * s1 + dz * c1) < m) return p; } return null; };
  return o;
}
export function shapes(j) {
  const o = { use: [], water: [], roads: [], decks: [], rails: [], blds: [], trees: null }; let q = reader(j.use[1]); for (let i = 0; i < j.use[0]; i++) { const k = q.n(), h = q.n(); o.use.push({ k, r: Array.from({ length: h + 1 }, () => ring(q)) }); }
  q = reader(j.water[1]); for (let i = 0; i < j.water[0]; i++) { const h = q.n(); o.water.push(Array.from({ length: h + 1 }, () => ring(q))); }
  q = reader(j.road[1]); for (let i = 0; i < j.road[0]; i++) { const c = q.n(), w = q.n() * K, n = q.n(); o.roads.push({ c, w, n, p: ring(q) }); }
  q = reader(j.deck[1]); const up = () => Array.from({ length: q.n() }, () => { const p = q.pt(); return [p[0], p[1], q.n() * K]; }); for (let i = 0; i < j.deck[0]; i++) { const c = q.n(), w = q.n() * K; o.decks.push({ c, w, p: up() }); }
  q = reader(j.rail[1]); for (let i = 0; i < j.rail[0]; i++) { const u = q.n(); o.rails.push({ up: u, p: up() }); }
  q = reader(j.bld[1]); for (let i = 0; i < j.bld[0]; i++) { const h = q.n() / MU, k = q.n(); const p = ring(q); o.blds.push({ h, k: k & 7, j: k >> 3, p, hole: k === 6 ? ring(q) : null }); } // j: a further piece of the building before it. 6 is a stadium, with its field
  q = reader(j.tree[1]); o.trees = new Float32Array(j.tree[0] * 2); for (let i = 0; i < j.tree[0]; i++) { const p = q.pt(); o.trees[i * 2] = p[0]; o.trees[i * 2 + 1] = p[1]; } return o;
}
