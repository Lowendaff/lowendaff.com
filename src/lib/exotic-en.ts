import type { ExoticFilterId } from './exotic.ts';

export const EXOTIC_ZONES_EN: Record<ExoticFilterId, string> = {
  all: 'All Territories',
  unlocked: 'Tested',
  'tier-t1': 'T1 Ready to Order',
  africa: 'Africa & Red Sea',
  latam: 'LatAm & Caribbean',
  europe: 'Europe & Med',
  asia: 'APAC & Middle East',
};

export interface ExoticTerritoryEn {
  name: string;
  city: string;
  tag: string;
  rarity: string;
  cable: string;
  note: string;
  episodes: Record<string, string>;
}

/**
 * English localization for the 44 canonical ISO countries/territories in EXOTIC_TERRITORIES.
 */
export const EXOTIC_TERRITORIES_EN: Record<string, ExoticTerritoryEn> = {
  AL: {
    name: 'Albania',
    city: 'Tirana',
    tag: 'Offbeat Adriatic Balkan Node',
    rarity: 'T1 Ready · Adriatic Corridor',
    cable: 'Bari-Durres Subsea & Balkan Terrestrial Fiber',
    note: 'The inaugural country of the series. Tucked into the southwestern Balkans, international traffic typically hops from Durres across the Adriatic to Bari and Milan MIX before heading north to Frankfurt, making Tirana a staple for boutique Eastern European KVM hosts.',
    episodes: {
      BV1Uy4y1S7Eq: 'How to Alienate Every Superpower Through Diplomacy',
      BV1aA411s7i7: 'How Ponzi Schemes Collapsed an Entire Nation',
    },
  },
  KM: {
    name: 'Comoros',
    city: 'Moroni',
    tag: 'Volcanic Archipelago at the Mozambique Channel',
    rarity: 'T3 Legendary · Isolated Spice Islands AS',
    cable: 'EASSy / 2Africa / Avassa Channel Subsea Cables',
    note: 'Guarding the northern mouth of the Mozambique Channel, this Indian Ocean archipelago is infamous for a string of mercenary-led coups; international transit relies on East African EASSy and 2Africa branches, with commercial VPS offerings virtually nonexistent.',
    episodes: {
      BV1FK4y1j7SB: 'How a Tiny African Nation Achieved Cyberpunk',
    },
  },
  GM: {
    name: 'The Gambia',
    city: 'Banjul',
    tag: 'Riverine Enclave Inside Senegal',
    rarity: 'T3 Legendary · West African River Corridor',
    cable: 'ACE (Africa Coast to Europe) Subsea Cable',
    note: "Mainland Africa's smallest sovereign state snakes inland along the Gambia River inside Senegal; its ACE subsea landing links directly to Lisbon and Paris, yet local ASNs almost never retail dedicated servers or VPS instances.",
    episodes: {
      BV1xf4y1C7Mc: '$220,000 to Become President of The Gambia',
    },
  },
  NR: {
    name: 'Nauru',
    city: 'Yaren',
    tag: 'Equatorial Pacific Phosphate Coral Atoll',
    rarity: 'T3 Legendary · 21 sq km Micro-Island',
    cable: 'EMC (East Micronesia Cable, Under Build) / Satellite Backhaul',
    note: 'Once briefly the richest island per capita thanks to guano phosphate mining, Nauru has long depended on high-latency satellite gateways and island relays while awaiting the East Micronesia Cable link to Guam, making public IPv4 space exceedingly scarce.',
    episodes: {
      BV1yU4y1x7xq: 'How Scooping Guano Made the Richest Nation on Earth',
    },
  },
  CD: {
    name: 'DR Congo',
    city: 'Kinshasa',
    tag: '37 km Coastline Funneling Every Subsea Cable',
    rarity: 'T3 Legendary · Muanda Coastal Chokepoint',
    cable: 'WACS / Equiano / 2Africa (Muanda Landing)',
    note: "Africa's second-largest country possesses barely 37 km of Atlantic coastline, forcing every subsea cable ashore at the estuary town of Muanda before backhauling up the Congo River corridor to Kinshasa—a textbook national fiber bottleneck.",
    episodes: {
      BV1Cz4y1S7M8: 'Leopard Print, Civil War, Kleptocrats, and Slum Dandies',
    },
  },
  CG: {
    name: 'Republic of the Congo',
    city: 'Brazzaville',
    tag: 'Twin-Capital Riverfront & La Sape Hub',
    rarity: 'T3 Legendary · Pointe-Noire Atlantic Gateway',
    cable: 'WACS / 2Africa (Pointe-Noire Landing)',
    note: "Brazzaville faces Kinshasa directly across the Congo River as the world's closest pair of sovereign capitals; subsea cables WACS and 2Africa land at the deep-water port of Pointe-Noire, with BGP paths routinely tromboning via Marseille or London.",
    episodes: {
      BV1Cz4y1S7M8: 'Leopard Print, Civil War, Kleptocrats, and Slum Dandies',
    },
  },
  LI: {
    name: 'Liechtenstein',
    city: 'Vaduz',
    tag: 'Doubly Landlocked Principality Once Rented for $70k/Night',
    rarity: 'T2 Niche · Alpine Low-Latency Financial Fiber',
    cable: 'Redundant Terrestrial Fiber via Zurich SwissIX & Vienna',
    note: 'One of only two doubly landlocked countries on Earth, wedged between Switzerland and Austria; local dark fiber ties straight into Zurich SwissIX with Western Europe-grade latency, and boutique offshore VPS stock drops occasionally.',
    episodes: {
      BV1Cf4y167A2: '$70,000 a Night to Rent a Kingdom for Yourself',
    },
  },
  MC: {
    name: 'Monaco',
    city: 'Monte Carlo',
    tag: '2 sq km Microstate Plugged Straight into Eurasia Trunk',
    rarity: 'T1 Ready · French Riviera Dense-Fiber City-State',
    cable: 'Europe India Gateway (EIG) & Marseille Terrestrial Fiber',
    note: "Sitting next door to Marseille—the Mediterranean's premier subsea hub—two-square-kilometer Monaco hosts its own EIG intercontinental cable landing station, making Monaco Telecom's ASN instantly recognizable in traceroutes.",
    episodes: {
      BV1Cf4y167A2: '$70,000 a Night to Rent a Kingdom for Yourself',
    },
  },
  VA: {
    name: 'Vatican City',
    city: 'Vatican City',
    tag: '0.44 sq km Smallest Sovereign ASN Specimen',
    rarity: 'T3 Legendary · Zero-Colocation Ultimate Holy Grail',
    cable: 'Rome Metro Fiber Direct to Italian National Backbones',
    note: "The world's smallest sovereign entity operates its own .va ccTLD and dedicated ASN (AS8978) over Rome metro fiber, but offers zero commercial colocation or hosting—making it an unobtainable museum piece for ASN collectors.",
    episodes: {
      BV1Cf4y167A2: '$70,000 a Night to Rent a Kingdom for Yourself',
    },
  },
  CF: {
    name: 'Central African Republic',
    city: 'Bangui',
    tag: "Cross-Border Terrestrial Link from Africa's Heart",
    rarity: 'T3 Legendary · Fewer Active IPv4s Than a Single /16',
    cable: 'Central African Backbone Fiber via Douala, Cameroon',
    note: 'Landlocked deep in central Africa and long reliant on high-latency satellite gateways, Bangui only recently lit cross-border terrestrial fiber through Cameroon to Atlantic subsea landings; public commercial servers remain virtually nonexistent.',
    episodes: {
      BV1wf4y1r7sr: 'How One Letter Landed Him a Hype-Man Gig in Africa',
    },
  },
  UG: {
    name: 'Uganda',
    city: 'Kampala',
    tag: 'Lake Victoria East African Terrestrial Hub',
    rarity: 'T2 Niche · Inland East Africa IXP Node',
    cable: 'Dual Terrestrial Corridors via Mombasa (Kenya) & Tanzania',
    note: 'Despite being landlocked, Kampala runs a mature local exchange (UIXP) and backhauls international traffic east through Nairobi onto PEACE and EASSy subsea cables at Mombasa, with regional African cloud hosts occasionally offering stock.',
    episodes: {
      BV1Pp4y1W7rc:
        'What Happens When a Soviet Fanboy Becomes President of Uganda?',
    },
  },
  HN: {
    name: 'Honduras',
    city: 'Tegucigalpa',
    tag: 'North-Coast Caribbean Subsea Direct to Miami',
    rarity: 'T2 Niche · Central American Caribbean Corridor',
    cable: 'Maya-1 / ARCOS-1 Subsea Cables (Puerto Cortes & Tela)',
    note: 'Dual north-coast landings at Puerto Cortes and Tela tap into the Maya-1 and ARCOS-1 pan-Caribbean rings, funneling nearly all international BGP routes straight north to Miami IXPs before crossing North America and the Pacific.',
    episodes: {
      BV1b54y1Y72n: 'The Football War of the Banana Republics',
    },
  },
  GQ: {
    name: 'Equatorial Guinea',
    city: 'Malabo',
    tag: 'Hispanophone State with an Offshore Island Capital',
    rarity: 'T3 Legendary · Split Island-Mainland Subsea Mesh',
    cable: 'ACE Subsea Cable & Ceiba Island-Mainland Fiber',
    note: "Africa's sole Spanish-speaking nation seats its capital Malabo on offshore Bioko Island while linking to mainland Bata via the Ceiba subsea cable system and upstream onto the ACE West African trunk.",
    episodes: {
      BV1Fz4y117pV:
        'Mutiny in the Palace: When the Protege Overthrew His Patron',
    },
  },
  HT: {
    name: 'Haiti',
    city: 'Port-au-Prince',
    tag: 'Fragile Links Across the Caribbean Quake & Hurricane Belt',
    rarity: 'T3 Legendary · Western Hispaniola High-Risk Grid',
    cable: 'Fibralink / BDSNi Subsea & Dominican Cross-Border Fiber',
    note: 'Sharing Hispaniola with the Dominican Republic yet worlds apart in telecom resilience, Haiti routes international capacity via Jamaican subsea spurs or overland through Santo Domingo under chronic power and backbone strain.',
    episodes: {
      BV1Mp4y1h7ii: '"Papa Doc" Duvalier, Benevolent Father of the People',
    },
  },
  PH: {
    name: 'Philippines',
    city: 'Manila',
    tag: 'Luzon Island Chain Prone to HK/SG Peering Detours',
    rarity: 'T1 Ready · Luzon Strait Subsea Cable Cluster',
    cable: 'SEA-US / Jupiter / EAC-C2C / APG Luzon Cable Systems',
    note: 'Over a dozen trans-Pacific and East Asian cables land along western and northern Luzon with 30-50 ms physical latency to Hong Kong, yet domestic peering policies between PLDT and Globe frequently detour paths through Singapore or even the US West Coast.',
    episodes: {
      BV16K4y1T76x:
        'Was the Philippine President Really the Richest Man in Asia?',
      BV1nK4y1m7FT:
        'Gambian-Style Law Enforcement in Practice: The Philippine Case',
    },
  },
  ET: {
    name: 'Ethiopia',
    city: 'Addis Ababa',
    tag: 'Roof of East Africa Backhauling via Djibouti',
    rarity: "T2 Niche · World's Most Populous Landlocked State",
    cable: "Cross-Border Rail-Side Fiber to Djibouti's 10-Cable Hub",
    note: 'Landlocked since losing its Red Sea coast yet home to over 100 million people, Ethiopia channels nearly all international traffic along rail-corridor fiber into Djibouti before boarding PEACE or AAE-1 toward Europe and Asia.',
    episodes: {
      BV1954y1b7N5: 'Could "Your Name" Play Out on the East African Highlands?',
    },
  },
  SO: {
    name: 'Somalia',
    city: 'Mogadishu',
    tag: "Mainland Africa's Longest Coastline & New Subsea Landings",
    rarity: 'T3 Legendary · Horn of Africa Private Telecom Resilient Grid',
    cable: '2Africa / PEACE / EASSy / DARE1 Subsea Cables',
    note: "Commanding mainland Africa's longest Indian Ocean and Gulf of Aden coastline, Somalia has recently landed high-capacity cables including PEACE and 2Africa at Mogadishu and Berbera, fueling a surprisingly resilient private telecom and mobile-money ecosystem.",
    episodes: {
      BV1954y1b7N5: 'Could "Your Name" Play Out on the East African Highlands?',
    },
  },
  AR: {
    name: 'Argentina',
    city: 'Buenos Aires',
    tag: 'Digital-Subscription Mecca & South Atlantic Terminus',
    rarity: 'T1 Ready · Native AR Streaming & Regional Pricing Hub',
    cable: 'Firmina / Tannat / Malbec / GlobeNet Subsea Cables',
    note: 'Beloved by bargain hunters worldwide for regional streaming and game subscriptions, Argentina concentrates its subsea cable landings at Las Toninas; packets from East Asia traverse the Pacific, North America, and the South Atlantic on a 30,000+ km round trip.',
    episodes: {
      BV1ro4y1f7x4: 'A Surprise Attack Could Not Save Argentina',
    },
  },
  LY: {
    name: 'Libya',
    city: 'Tripoli',
    tag: 'Cross-Mediterranean Direct Spans to Sicily & Crete',
    rarity: 'T2 Niche · Southern Med Short-Hop to Europe',
    cable: 'Italy-Libya / Europe India Gateway (EIG) / Silphium',
    note: "Tripoli and Benghazi jump straight across the Mediterranean to Mazara del Vallo in Sicily and Crete in just over a dozen milliseconds of optical latency, though state-run LTT's gateway monopoly keeps commercial VPS stock scarce.",
    episodes: {
      BV1qi4y1A76i: 'Gaddafi: The Wildest Eccentric on Earth',
    },
  },
  CU: {
    name: 'Cuba',
    city: 'Havana',
    tag: '90 Miles off Florida Yet Detoured Across the Caribbean',
    rarity: 'T3 Legendary · Embargoed Dual-Cable Island',
    cable: 'ALBA-1 (Venezuela-Cuba) & Arimao Subsea Cables',
    note: 'Barely 150 km south of Key West yet barred from plugging into nearby Florida fiber, Cuba broke out of satellite-only isolation via the Venezuela-laid ALBA-1 cable and added the Arimao subsea link to French Martinique in 2023.',
    episodes: {
      BV1kA411G7jg: "Cuba's Real-Life Steampunk Survival",
    },
  },
  AF: {
    name: 'Afghanistan',
    city: 'Kabul',
    tag: 'Five-Way Cross-Border Fiber Across the Hindu Kush',
    rarity: 'T3 Legendary · Highland Ring Network in Inner Eurasia',
    cable: 'Terrestrial Fiber via Torkham (Pakistan), Iran & Central Asia',
    note: "Deep inside mountainous Central-South Asia, Afghanistan's national fiber ring climbs high-altitude passes and transits upstream through Pakistani subsea landings at Karachi alongside Iranian and Uzbek terrestrial links, with commercial hosting virtually absent.",
    episodes: {
      BV1v54y1L7zf: "Could Brezhnev Be Afghanistan's Sugar Daddy?",
      BV1bq4y1j7pt: 'Brezhnev and Amin: A Tangled Fatal Affair',
    },
  },
  PA: {
    name: 'Panama',
    city: 'Panama City',
    tag: 'Seven-Cable Two-Ocean Conduit Along the Canal',
    rarity: 'T1 Ready · Inter-American Subsea Crossroads',
    cable: 'Curie / PAC / South America-1 / Maya-1 Canal Corridor',
    note: "A narrow isthmus lets pan-American and Caribbean subsea cables cross overland between the Atlantic and Pacific right beside the Panama Canal, turning Panama City into Central America's busiest colocation and offshore hosting hub.",
    episodes: {
      BV1By4y1u7dX: 'Did General Noriega Like Listening to Rock Music?',
    },
  },
  BJ: {
    name: 'Benin',
    city: 'Cotonou',
    tag: 'Gulf of Guinea Transit Gateway for Landlocked Sahel',
    rarity: 'T3 Legendary · Narrow West African Coastal Corridor',
    cable: 'SAT-3/WASC / ACE / 2Africa (Cotonou Landing)',
    note: 'Commercial hub Cotonou terminates SAT-3/WASC, ACE, and 2Africa subsea cables while extending terrestrial trunk fiber north to landlocked neighbors like Niger, with international transit predominantly anchoring in Paris or Lisbon.',
    episodes: {
      BV1RX4y1A7dZ: "A Paratrooper's Long March to Power",
    },
  },
  BF: {
    name: 'Burkina Faso',
    city: 'Ouagadougou',
    tag: 'Six-Neighbor Terrestrial Fiber Relay in the Sahel',
    rarity: 'T3 Legendary · Landlocked West African Hinterland',
    cable: "Cross-Border Terrestrial Fiber via Cote d'Ivoire, Ghana & Benin",
    note: 'Landlocked in the West African Sahel yet bordering six nations, Burkina Faso relays packets south across international borders to subsea cable landings in Abidjan or Accra before heading north onto European backbones.',
    episodes: {
      BV1654y1n7c4: 'What Kind of Colony Could Fleece France?',
      BV11L411H7o7: "Who Was Africa's Che Guevara?",
    },
  },
  CL: {
    name: 'Chile',
    city: 'Santiago',
    tag: 'Birthplace of Project Cybersyn & South Pacific Hub',
    rarity: 'T1 Ready · Lowest Trans-Pacific Latency in South America',
    cable: 'Curie / Mistral / SAm-1 Pacific Cables (Valparaiso)',
    note: "Home to the pioneering 1971 Project Cybersyn telex network, Chile today links Valparaiso straight to Los Angeles over Google's Curie and Mistral subsea cables, while spearheading the trans-South Pacific Humboldt cable to Oceania.",
    episodes: {
      BV13h411B7AV: 'Who on Earth Called Allende a "Little Girl"?',
      BV1DM4y157xY: "Chile's Own September 11th",
    },
  },
  IL: {
    name: 'Israel',
    city: 'Tel Aviv',
    tag: 'Eastern Med Fiber Bypassing the Suez Bottleneck',
    rarity: 'T1 Ready · Direct Marseille & Bari Tech Hub',
    cable: 'Blue-Raman / Jonah / Tamares Med-to-Red Sea Corridor',
    note: "Tel Aviv and Haifa connect directly to Bari and Marseille via the Jonah cable, while the Blue-Raman system cuts overland across the Negev to Eilat on the Red Sea as a strategic physical bypass around Egypt's Suez corridor.",
    episodes: {
      BV1Pq4y1o7sV: 'Whose Homeland Is Jerusalem, Really?',
    },
  },
  EG: {
    name: 'Egypt',
    city: 'Cairo',
    tag: 'Two-Sea Isthmus Carrying 90%+ of Eurasia Traffic',
    rarity: 'T1 Ready · Master Chokepoint of Eurasian Subsea Fiber',
    cable: 'AAE-1 / PEACE / SeaMeWe-5 / 2Africa Suez Corridor',
    note: 'The single most critical physical chokepoint on the global cable map: well over a dozen Europe-Asia trunk cables land at Zafarana on the Red Sea, cross the Nile Delta overland to Alexandria, and fan out across the Mediterranean toward Marseille.',
    episodes: {
      BV1934y1m7x4: 'Nasser and Khrushchev: Friends, Rivals, or Frenemies?',
      BV1WR4y1476q: 'How Did Nasser Get Along with Brezhnev?',
      BV1iL411L7j2: "The Wild Schemes of Egypt's Desert Reclamation",
    },
  },
  SR: {
    name: 'Suriname',
    city: 'Paramaribo',
    tag: "South America's Sole Dutch-Speaking Subsea Spur",
    rarity: 'T2 Niche · Guiana Shield Boutique Node',
    cable: 'Suriname-Guyana (SG-SCS) / Deep Blue One',
    note: "South America's smallest sovereign state and sole Dutch-speaking nation routes upstream via state carrier Telesur over SG-SCS and Deep Blue One north to Trinidad before joining Miami-bound backbones.",
    episodes: {
      BV1gq4y1w7pg:
        'When the Mother Country Begs a Colony to Take Independence',
    },
  },
  GA: {
    name: 'Gabon',
    city: 'Libreville',
    tag: 'High-Fiber Francophone Hub on the Equator',
    rarity: 'T2 Niche · Southern Gulf of Guinea Subsea Node',
    cable: 'ACE / SAT-3/WASC / 2Africa (Libreville Landing)',
    note: "Straddling the equator with some of Central Africa's highest fiber penetration, Gabon lands ACE and 2Africa across Libreville and Port-Gentil, with international BGP transit gravitating heavily toward Paris IXPs.",
    episodes: {
      BV1Qb4y1s75W: 'Bespoke Tailoring and Oil Wealth in Equatorial Africa',
      BV1Ha411h7pK: 'How Do You Settle a Royal Gambling Debt in Africa?',
    },
  },
  DO: {
    name: 'Dominican Republic',
    city: 'Santo Domingo',
    tag: 'Caribbean Hub Linking Puerto Rico & Miami',
    rarity: 'T2 Niche · Greater Antilles Tier-III Colocation Island',
    cable: 'AMX-1 / Antillas-1 / ARCOS-1 / Fibralink Subsea Cables',
    note: 'Santo Domingo and Puerto Plata aggregate multiple pan-Caribbean and inter-American subsea systems hopping via San Juan straight to the US East Coast, backing rare Tier-III certified commercial data centers in the island Caribbean.',
    episodes: {
      BV1sB4y1m73m: 'Trujillo, Supreme "Benefactor of the Fatherland"',
    },
  },
  ER: {
    name: 'Eritrea',
    city: 'Asmara',
    tag: 'Digital Island Bypassed by a Dozen Red Sea Trunk Cables',
    rarity: 'T3 Legendary · Lowest Internet Penetration on Earth',
    cable: 'Zero Trunk Subsea Landings · Satellite & Narrowband Gateways',
    note: 'The starkest paradox in submarine cable geography: over a dozen multi-terabit Europe-Asia cables run right past its Red Sea waters without a single trunk landing ashore, leaving consumer mobile data absent and public IP reachability near zero.',
    episodes: {
      BV1ZZ4y1h7f2: "How Modern History's Most Pointless War Was Fought",
    },
  },
  LR: {
    name: 'Liberia',
    city: 'Monrovia',
    tag: 'Flag-of-Convenience Shipping Giant on a Single Cable',
    rarity: 'T3 Legendary · Monrovia Single-Landing SPOF Case Study',
    cable: 'ACE (Africa Coast to Europe) Monrovia Landing',
    note: "Despite registering a massive share of the world's merchant fleet, Liberia's international bandwidth has long hung on a single ACE subsea landing in Monrovia—suffering nationwide blackouts on cable faults and serving as a classic West African resilience case study.",
    episodes: {
      BV1w94y1D7W8: 'Where Is Africa\'s "Little America"?',
      BV1Sr4y1L7nr: 'How a Seoul National University PhD Ruled in West Africa',
    },
  },
  CI: {
    name: "Côte d'Ivoire",
    city: 'Abidjan',
    tag: 'Five-Cable Francophone West African Core',
    rarity: 'T2 Niche · Premier West African Commercial IDC Hub',
    cable: '2Africa / Equiano / WACS / ACE / MainOne',
    note: "Abidjan terminates five major transoceanic cables—WACS, ACE, MainOne, Equiano, and 2Africa—making it Francophone West Africa's most mature IXP and colocation market, where local cloud instances occasionally surface.",
    episodes: {
      BV1Jt4y1J7wX: 'Houphouet-Boigny, the Sage of Africa',
    },
  },
  GD: {
    name: 'Grenada',
    city: "St. George's",
    tag: 'Windward Islands Festooned Subsea Stop',
    rarity: 'T3 Legendary · Pocket ASN of the Isle of Spice',
    cable: 'ECFS (Eastern Caribbean Fiber System) / SCF',
    note: 'Anchored at the southern tip of the Windward Islands, Grenada rides the island-hopping ECFS and Southern Caribbean Fiber systems north to Puerto Rico and south to Trinidad, with public commercial VPS hosts practically unheard of.',
    episodes: {
      BV1YN4y1N76N: "Which Country's Prime Minister Boarded a UFO?",
    },
  },
  IS: {
    name: 'Iceland',
    city: 'Reykjavik',
    tag: 'Sub-Arctic Geothermal Power & Privacy Hosting Haven',
    rarity: 'T1 Ready · North Atlantic Green-Energy Bastion',
    cable: 'FARICE-1 / DANICE / IRIS / Greenland Connect',
    note: 'Powered by 100% volcanic geothermal and glacial hydro energy with free-air Arctic cooling, Iceland trunks into Europe via IRIS (Ireland), FARICE-1 (Scotland), and DANICE (Denmark), attracting a dense ecosystem of privacy-focused hosts.',
    episodes: {
      BV1r24y1y7r6: "Which Tiny Nation Had Great Britain's Number?",
    },
  },
  TD: {
    name: 'Chad',
    city: "N'Djamena",
    tag: '1,000+ km Sub-Saharan Terrestrial Fiber Relay',
    rarity: 'T3 Legendary · Toyota-War Desert Landlocked Grid',
    cable: 'Cross-Border Terrestrial Fiber via Kribi (Cameroon) & Port Sudan',
    note: "Deep on the southern rim of the Sahara, packets out of N'Djamena must haul over a thousand kilometers of overland fiber to reach subsea landings at Kribi in Cameroon or Port Sudan on the Red Sea, racking up hop counts and jitter.",
    episodes: {
      BV1sP4y197HU: "Where Did Gaddafi's Imperial Ambitions Collide?",
      BV1D44y1R7oC: 'Why Are Toyota Pickups Heavy Weaponry in Africa?',
    },
  },
  GF: {
    name: 'French Guiana',
    city: 'Cayenne',
    tag: 'Equatorial Kourou Spaceport Enclave Wired to Europe',
    rarity: 'T2 Niche · EU-Routed Territory on South American Soil',
    cable: 'EllaLink Branch / Kanawa / Americas-II Subsea Cables',
    note: 'Home to Europe\'s Ariane spaceport at Kourou, French Guiana rides an EllaLink subsea branch straight across the Atlantic to Portugal and France without touching North America—creating a surreal "physically South American, topologically EU" BGP path.',
    episodes: {
      BV1uD4y1A7Mp: 'Which Two Countries Nearly Went to War Over Lobsters?',
    },
  },
  PT: {
    name: 'Portugal',
    city: 'Lisbon',
    tag: 'Tri-Continental Atlantic Subsea Super-Landing',
    rarity: "T1 Ready · Continental Europe's Westernmost Fiber Port",
    cable: '2Africa / Equiano / EllaLink / WACS Atlantic Hub',
    note: 'Carcavelos, Sesimbra, and Sines around Lisbon terminate mega-cables spanning Brazil (EllaLink) and West/Southern Africa (Equiano, 2Africa, WACS), backed by plenty of affordable local Portuguese VPS providers.',
    episodes: {
      BV19g4y177co: 'Who Was the 20th Century\'s "Philosopher King"?',
    },
  },
  TL: {
    name: 'Timor-Leste',
    city: 'Dili',
    tag: 'Newborn Timor Sea Node Exiting the Satellite Era',
    rarity: "T3 Legendary · Asia's Youngest 21st-Century Nation",
    cable: 'TLSSC (Dili-Darwin Subsea) & Indonesian Cross-Border Fiber',
    note: 'Independent since 2002 and long constrained by costly satellite links and cross-border microwave relays, Dili only recently landed its first submarine fiber system (TLSSC) from Darwin, Australia; local public servers remain exceedingly rare.',
    episodes: {
      BV1No4y1G7t3: 'Where Is the Youngest Country in Asia?',
    },
  },
  NI: {
    name: 'Nicaragua',
    city: 'Managua',
    tag: 'Dual-Ocean Landings on Both Pacific & Caribbean Coasts',
    rarity: 'T2 Niche · Bi-Oceanic Central American Volcanic Grid',
    cable: 'South America-1 (Pacific) & ARCOS-1 (Caribbean)',
    note: 'San Juan del Sur on the Pacific taps the SAm-1 ring while Bluefields on the Caribbean joins ARCOS-1, converging upstream in Miami; regional Central American hosts occasionally offer native Nicaraguan IPv4 stock.',
    episodes: {
      BV1U94y147wU: 'What Business Did "Sony" Run in the Americas?',
      BV1Wz4y1L7zE: 'Just How Much Was "Tachito" Somoza Worth?',
    },
  },
  BI: {
    name: 'Burundi',
    city: 'Bujumbura',
    tag: 'Great Rift Valley Inland Grid on Lake Tanganyika',
    rarity: 'T3 Legendary · Highland Network Transiting Tanzania',
    cable: 'Cross-Border Terrestrial Fiber via Dar es Salaam & Rwanda',
    note: 'Tucked deep in the Albertine Rift beside Lake Tanganyika, Burundi hauls national backbone traffic east across Tanzania to board SEACOM and EASSy Indian Ocean cables at Dar es Salaam, with commercial colocation practically absent.',
    episodes: {
      BV1MG411r7FZ: 'Which Country Is the Poorest on Earth?',
    },
  },
  CY: {
    name: 'Cyprus',
    city: 'Limassol / Nicosia',
    tag: 'Ten-Cable Crossroads Island Split by the Green Line',
    rarity: 'T1 Ready · Eastern Med Forex & Offshore VPS Hub',
    cable: 'PEACE / SEA-ME-WE-3 / Alexandros / Cadmos',
    note: 'Southern landings at Limassol and Yeroskipou aggregate over ten Europe-Middle East-Asia cables to power a major forex and offshore VPS hub, while Northern Cyprus routes separately across the sea via Mersin, Turkey—one island, two completely distinct BGP worlds.',
    episodes: {
      BV1c2421A7iB: 'Which Country Still Has a Modern Berlin Wall?',
    },
  },
  TM: {
    name: 'Turkmenistan',
    city: 'Ashgabat',
    tag: 'White-Marble Capital Behind an Ultra-Walled National Intranet',
    rarity: 'T3 Legendary · Single State-ISP Blocklist Fortress',
    cable: 'Terrestrial Links via Iran & Kazakhstan + Trans-Caspian Route',
    note: "Permanently neutral in diplomacy yet home to the world's strictest IP-range filtering: state monopoly Turkmentelecom controls every international gateway, making even basic cross-border TCP handshakes—let alone buying a local VPS—a boss-level challenge.",
    episodes: {
      BV1CgfHYQEda: 'A Natural-Born Prodigy of Political Absurdity',
    },
  },
  TT: {
    name: 'Trinidad and Tobago',
    city: 'Port of Spain',
    tag: 'Southern Gateway Linking the Guianas & Lesser Antilles',
    rarity: 'T2 Niche · Southern Caribbean Subsea Aggregation Twin-Island',
    cable: 'Deep Blue One / Americas-II / ECFS / SG-SCS',
    note: 'Just off the Venezuelan coast, Port of Spain and Chaguaramas aggregate subsea systems running to Suriname, Guyana, and Miami, acting as the vital southern anchor bridging the Eastern Caribbean arc to northern South America.',
    episodes: {
      BV1xdNt6TEP3: 'How Much Chaos Can One Forced Demolition Trigger?',
    },
  },
};
