/**
 * Sends simulated sensor readings to a running RackWatch, the way rack sensors
 * would. One rack slowly overheats so the alarms have something to show.
 *
 *   npm run simulate -- http://localhost:8080 30
 */
const base = process.argv[2] ?? process.env.RACKWATCH_URL ?? 'http://localhost:8080';
const rounds = Number(process.argv[3] ?? 20);
const racks = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'B01', 'B02', 'B03', 'B04', 'B05', 'B06'];

for (let round = 1; round <= rounds; round++) {
  for (const [i, rackId] of racks.entries()) {
    const drift = rackId === 'B04' ? round * 0.6 : 0;
    const tempC = Math.round((21 + (i % 4) * 0.8 + drift + Math.random() - 0.5) * 10) / 10;
    const humidity = 42 + (i % 3) * 4;
    const res = await fetch(new URL('/api/readings', base), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rackId, tempC, humidity }),
    });
    if (!res.ok) throw new Error(`${rackId}: HTTP ${res.status}`);
  }
  console.log(`round ${round}/${rounds} sent`);
  if (round < rounds) await new Promise((r) => setTimeout(r, 1000));
}
