// Sample data for the screens the backend does not cover yet:
// State guides (see stateGuides.js) and the Assistant.
// Opportunities, Events and PPA reviews now come from the API.

export const stateGuides = [
  { state: 'Lagos', tagline: 'Fast, expensive, full of opportunity',
    getAround: 'Danfo, BRT buses and ride-hailing. Avoid rush hour on the mainland.',
    eat: 'Yaba and Surulere have cheap corper-friendly spots.',
    stay: 'Yaba, Ojota and Ikeja are central. Rents are high — share where you can.',
    know: 'Keep transport money separate. Traffic is real. CDS zones vary widely.' },
  { state: 'Oyo', tagline: 'Affordable, calm, student city energy',
    getAround: 'Micra taxis and okada. Bodija and Agodi are central.',
    eat: "Bodija has great cheap food. Mama's Kitchen is a corper favourite.",
    stay: 'Bodija and Agodi are close to the secretariat.',
    know: 'Living costs are low. Great first posting for saving money.' },
  { state: 'Enugu', tagline: 'Green, relaxed and friendly',
    getAround: 'Keke and shared cabs. The city is compact.',
    eat: 'New Haven and Independence Layout have good spots.',
    stay: 'Independence Layout is popular and safe.',
    know: 'Cool weather. Very welcoming to corps members.' },
]

export const assistantSuggestions = [
  'What should I take to camp?',
  'How does NYSC relocation work?',
  'What happens if I miss CDS?',
  'What documents do I need?',
]

export const assistantAnswers = {
  camp: "For camp, pack: white round-neck shirts and shorts, white socks and canvas, a padlock, a bucket, toiletries, some cash (Mami market is cash-heavy), a torch/power bank, and photocopies of your call-up letter and ID. Travel light but bring essentials — you can buy more at the Mami market.",
  relocation: "Relocation lets you move your service to another state, usually for marriage, health or security reasons. You apply through the NYSC portal or your zonal office with supporting documents. Approval isn't guaranteed, so prepare genuine evidence. Community tip: many corps members share their relocation experiences under #NYSCRelocation.",
  cds: "CDS (Community Development Service) attendance is compulsory. Missing it without a valid, documented reason can affect your clearance and monthly allowance. If you must miss one, inform your CDS group leader or LGI in advance. Note: this is general community guidance — always confirm with your official NYSC channel.",
  documents: "Commonly required documents: your call-up letter, statement of result / degree certificate, school ID, a valid means of ID, passport photographs, and your green card once you're serving. Keep both physical and digital copies.",
  default: "I can help with NYSC and service-year questions — camp preparation, relocation, CDS, documents, PPA and more. This is community-oriented guidance; always confirm important details with official NYSC channels.",
}
