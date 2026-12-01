// State guides content. This is STATIC: it ships with the frontend and is not
// stored in the backend yet. To edit a guide, change it here (or move it to an
// API/CMS later — the page only needs an array with this shape).
//
// Shape: { state, capital, camp, cost: 'Low'|'Moderate'|'High', pace, tagline,
//          sections: { getAround, stay, eat, know }, tips: string[] }
//
// Please have someone who has served in each state check the details before
// relying on them.

export const STATE_GUIDES = [
  {
    state: 'Lagos', capital: 'Ikeja', camp: 'Iyana-Ipaja', cost: 'High', pace: 'Very busy',
    tagline: 'Fast, expensive and full of opportunity',
    sections: {
      getAround: 'Danfo buses, BRT and ride-hailing apps cover most of the city. Traffic is heavy at rush hour, especially between the mainland and the island, so plan extra time.',
      stay: 'Yaba, Surulere, Ojota and Ikeja are central and better value than the island. Rent is high, so many corps members share apartments.',
      eat: 'Yaba and Surulere have many affordable buka and canteen spots. Food on the island costs noticeably more.',
      know: 'Keep transport money separate from your allowance. CDS locations differ a lot by LGA, so check yours early.',
    },
    tips: ['Ask your PPA if it offers accommodation or a transport stipend.', 'Use a transport card for BRT to save time.'],
  },
  {
    state: 'Oyo', capital: 'Ibadan', camp: 'Iseyin', cost: 'Low', pace: 'Relaxed',
    tagline: 'Affordable, calm, student-city energy',
    sections: {
      getAround: 'Shared taxis, keke and okada are common. Bodija, Agodi and Dugbe are central areas.',
      stay: 'Bodija and Agodi are close to the state secretariat and popular with corps members.',
      eat: 'Bodija market and the areas around the University of Ibadan have cheap, good food.',
      know: 'Living costs are low, which makes Oyo a good posting if you want to save.',
    },
    tips: ['Amala spots are everywhere — ask locals for their favourite.', 'Rent is often paid yearly, so ask about shorter terms.'],
  },
  {
    state: 'Enugu', capital: 'Enugu', camp: 'Awgu', cost: 'Moderate', pace: 'Relaxed',
    tagline: 'Green, relaxed and welcoming',
    sections: {
      getAround: 'Keke and shared cabs move you around a fairly compact city.',
      stay: 'Independence Layout, New Haven and GRA are popular, safe options.',
      eat: 'New Haven and Independence Layout have plenty of good local spots.',
      know: 'The weather is cooler than many states, and people are friendly to corps members.',
    },
    tips: ['Bring a light jacket for the harmattan season.'],
  },
  {
    state: 'FCT', capital: 'Abuja', camp: 'Kubwa', cost: 'High', pace: 'Busy',
    tagline: 'Organised, well-planned and pricey',
    sections: {
      getAround: 'Shared taxis run fixed routes; ride-hailing is common. Distances are long, so budget for transport.',
      stay: 'Central areas are expensive. Many corps members live in satellite towns such as Kubwa, Lugbe or Nyanya and commute.',
      eat: 'Wuse and Area 1 have affordable options; Garki has many canteens around offices.',
      know: 'Lots of PPAs are in government offices and NGOs, which can be good for networking.',
    },
    tips: ['Check how far your PPA is from where you plan to live before you sign anything.'],
  },
  {
    state: 'Ogun', capital: 'Abeokuta', camp: 'Sagamu', cost: 'Moderate', pace: 'Moderate',
    tagline: 'Close to Lagos, at a lower cost',
    sections: {
      getAround: 'Buses and keke inside towns; many corps members travel to Lagos at weekends.',
      stay: 'Abeokuta, Sagamu and Ota are common postings. Rent is lower than in Lagos.',
      eat: 'Local markets are affordable — try the regional dishes.',
      know: 'Postings can be spread across many towns, so confirm your PPA location early.',
    },
    tips: ['If you are posted near the Lagos border, compare rent on both sides.'],
  },
  {
    state: 'Rivers', capital: 'Port Harcourt', camp: 'Nonwa, Tai', cost: 'High', pace: 'Busy',
    tagline: 'Oil city with a lively social scene',
    sections: {
      getAround: 'Shared taxis and keke; traffic builds up in parts of Port Harcourt.',
      stay: 'Rent in central Port Harcourt is high, so many corps members share.',
      eat: 'Seafood dishes are a highlight and widely available.',
      know: 'Follow local security advice and avoid travelling late at night.',
    },
    tips: ['Ask other corps members in your LGA about safe areas to live.'],
  },
]

// General advice shown for every state.
export const GENERAL_CHECKLIST = [
  'Call-up letter, statement of result or certificate, and a valid ID (with photocopies).',
  'Passport photographs and digital copies of your documents.',
  'White shirts, shorts, socks and canvas shoes for camp.',
  'Cash for the Mami market and transport — POS is not everywhere.',
  'A power bank, torch, padlock and bucket.',
]

export const SAFETY = [
  'In an emergency, call 112 (Nigeria’s national emergency number).',
  'Save the numbers of your LGI, CDS group leader and state secretariat.',
  'Share your location with someone you trust when travelling.',
]
