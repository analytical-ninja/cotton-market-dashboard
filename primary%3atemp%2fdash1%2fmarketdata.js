// netlify/functions/marketData.js
// Cotton Market Intelligence - Live Data Endpoint
// Simulates live commodity price feeds for cottonseed, oil, cake, and kapas

exports.handler = async function (event, context) {
  // In production, replace with actual API calls to:
  // - Agmarknet (agmarknet.gov.in) for mandi prices
  // - NCDEX / MCX commodity exchange APIs
  // - State agricultural market board APIs

  // Base prices with realistic ranges (as of current season)
  const basePrices = {
    seedPrice: 5800,   // ₹/quintal
    oilPrice: 112,     // ₹/kg
    cakePrice: 22,     // ₹/kg
    kapasPrice: 7200,  // ₹/quintal (raw cotton)
  };

  // Simulate live market fluctuation (±2% from base)
  const fluctuate = (base, pct = 0.02) => {
    const delta = base * pct * (Math.random() * 2 - 1);
    return Math.round((base + delta) * 100) / 100;
  };

  // Simulate trend direction based on time-of-day variation
  const getTrend = () => {
    const r = Math.random();
    if (r < 0.33) return "up";
    if (r < 0.66) return "down";
    return "stable";
  };

  // Simulate arrivals volume (quintals)
  const kapasArrivals = Math.floor(12000 + Math.random() * 8000);
  const seedArrivals = Math.floor(8000 + Math.random() * 5000);

  const responseData = {
    timestamp: new Date().toISOString(),
    prices: {
      seedPrice: fluctuate(basePrices.seedPrice),
      oilPrice: fluctuate(basePrices.oilPrice),
      cakePrice: fluctuate(basePrices.cakePrice),
      kapasPrice: fluctuate(basePrices.kapasPrice),
    },
    trends: {
      oilTrend: getTrend(),
      cakeTrend: getTrend(),
      seedSupplyTrend: getTrend(),
    },
    arrivals: {
      kapasArrivals,
      seedArrivals,
      ginningActivity: Math.random() > 0.4 ? "active" : "moderate",
    },
    source: "Simulated Market Feed — Replace with Agmarknet / NCDEX APIs",
    markets: [
      {
        name: "Rajkot Mandi",
        seedPrice: fluctuate(basePrices.seedPrice, 0.015),
        state: "Gujarat",
      },
      {
        name: "Akola Mandi",
        seedPrice: fluctuate(basePrices.seedPrice, 0.018),
        state: "Maharashtra",
      },
      {
        name: "Sirsa Mandi",
        seedPrice: fluctuate(basePrices.seedPrice, 0.02),
        state: "Haryana",
      },
      {
        name: "Adilabad Mandi",
        seedPrice: fluctuate(basePrices.seedPrice, 0.022),
        state: "Telangana",
      },
    ],
  };

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
    body: JSON.stringify(responseData),
  };
};
