/**
 * Curated in-repo bird knowledge base (~18 species).
 * Used by lookup_bird_kb / get_taxonomy and by stage_verify.
 */

export interface BirdRecord {
  common_name: string;
  scientific_name: string;
  family: string;
  order: string;
  habitat: string;
  diet: string;
  range: string;
  migration: string;
  conservation_status: string;
  size: string;
  fun_facts: string[];
  aliases: string[];
}

export const BIRD_KB: BirdRecord[] = [
  {
    common_name: "Bald Eagle",
    scientific_name: "Haliaeetus leucocephalus",
    family: "Accipitridae",
    order: "Accipitriformes",
    habitat: "Lakes, rivers, coasts, and wetlands with large trees for nesting.",
    diet: "Primarily fish; also waterfowl, small mammals, and carrion.",
    range: "North America — Canada, contiguous US, and northern Mexico.",
    migration: "Northern populations migrate south for winter; southern birds often resident.",
    conservation_status: "Least Concern (recovered from near extinction).",
    size: "Wingspan 1.8–2.3 m; weight 3–6.3 kg.",
    fun_facts: [
      "Became the national bird of the United States in 1782.",
      "Builds some of the largest nests of any bird in North America.",
    ],
    aliases: ["american eagle", "white-headed eagle"],
  },
  {
    common_name: "Peregrine Falcon",
    scientific_name: "Falco peregrinus",
    family: "Falconidae",
    order: "Falconiformes",
    habitat: "Cliffs, cities (skyscraper ledges), coasts, and open country.",
    diet: "Almost exclusively birds caught in flight — pigeons, shorebirds, ducks.",
    range: "Nearly cosmopolitan; found on every continent except Antarctica.",
    migration: "Many populations are long-distance migrants; some urban birds resident.",
    conservation_status: "Least Concern (recovered after DDT ban).",
    size: "Wingspan 74–120 cm; weight 0.3–1.5 kg.",
    fun_facts: [
      "Fastest animal on Earth in a hunting stoop — over 300 km/h.",
      "Successfully recolonized many cities after a 20th-century population crash.",
    ],
    aliases: ["duck hawk"],
  },
  {
    common_name: "Golden Eagle",
    scientific_name: "Aquila chrysaetos",
    family: "Accipitridae",
    order: "Accipitriformes",
    habitat: "Mountains, open hills, plains, and semi-deserts.",
    diet: "Mammals (rabbits, hares, ground squirrels), birds, and carrion.",
    range: "Holarctic — Eurasia, North America, and parts of North Africa.",
    migration: "Northern birds migrate; many temperate populations are resident.",
    conservation_status: "Least Concern.",
    size: "Wingspan 1.8–2.3 m; weight 3–6.5 kg.",
    fun_facts: [
      "Named for the golden feathers on the nape of the neck.",
      "One of the most widely distributed eagle species in the world.",
    ],
    aliases: [],
  },
  {
    common_name: "Kea",
    scientific_name: "Nestor notabilis",
    family: "Nestoridae",
    order: "Psittaciformes",
    habitat: "Alpine and subalpine forests and high country of New Zealand's South Island.",
    diet: "Omnivorous — roots, fruits, insects, carrion; opportunistic scavenger.",
    range: "Endemic to New Zealand's South Island.",
    migration: "Altitudinal movements; not a long-distance migrant.",
    conservation_status: "Endangered.",
    size: "Length ~48 cm; weight 800–1000 g.",
    fun_facts: [
      "The world's only alpine parrot.",
      "Famous for curiosity and puzzle-solving intelligence.",
    ],
    aliases: ["alpine parrot"],
  },
  {
    common_name: "Atlantic Puffin",
    scientific_name: "Fratercula arctica",
    family: "Alcidae",
    order: "Charadriiformes",
    habitat: "Sea cliffs and islands for breeding; open ocean otherwise.",
    diet: "Mostly small fish (sand eels, herring, capelin).",
    range: "North Atlantic — coasts of Iceland, Norway, UK, eastern Canada, etc.",
    migration: "Winters at sea far from breeding colonies.",
    conservation_status: "Vulnerable.",
    size: "Length ~28 cm; wingspan 47–63 cm.",
    fun_facts: [
      "Can hold many small fish crosswise in its colorful bill.",
      "Often called the 'clown of the sea' for its face markings.",
    ],
    aliases: ["common puffin", "puffin"],
  },
  {
    common_name: "Emperor Penguin",
    scientific_name: "Aptenodytes forsteri",
    family: "Spheniscidae",
    order: "Sphenisciformes",
    habitat: "Antarctic sea ice and coastal waters.",
    diet: "Fish, squid, and krill.",
    range: "Circumpolar Antarctica.",
    migration: "Walks between colony sites and foraging grounds; unique breeding cycle.",
    conservation_status: "Near Threatened.",
    size: "Tallest penguin — up to ~120 cm; weight 22–45 kg.",
    fun_facts: [
      "Males incubate the single egg through the Antarctic winter.",
      "Can dive deeper than 500 m.",
    ],
    aliases: [],
  },
  {
    common_name: "Ruby-throated Hummingbird",
    scientific_name: "Archilochus colubris",
    family: "Trochilidae",
    order: "Apodiformes",
    habitat: "Woodland edges, gardens, and meadows with nectar plants.",
    diet: "Nectar and small insects/spiders.",
    range: "Breeds in eastern North America; winters in Central America and southern Mexico.",
    migration: "Long-distance migrant; many cross the Gulf of Mexico nonstop.",
    conservation_status: "Least Concern.",
    size: "Length ~7–9 cm; weight ~3 g.",
    fun_facts: [
      "The only breeding hummingbird across most of eastern North America.",
      "Heart can beat over 1,000 times per minute in flight.",
    ],
    aliases: ["ruby throated hummingbird"],
  },
  {
    common_name: "Great Horned Owl",
    scientific_name: "Bubo virginianus",
    family: "Strigidae",
    order: "Strigiformes",
    habitat: "Forests, deserts, suburbs, wetlands — highly adaptable.",
    diet: "Mammals, birds, reptiles, amphibians — powerful generalist predator.",
    range: "Americas from the Arctic tree line to South America.",
    migration: "Mostly resident; some northern individuals wander.",
    conservation_status: "Least Concern.",
    size: "Wingspan 91–153 cm; weight 0.9–2.5 kg.",
    fun_facts: [
      "One of the few animals that regularly preys on skunks.",
      "Ear tufts are feathers, not ears — real ears are hidden on the sides of the head.",
    ],
    aliases: ["hoot owl", "tiger owl"],
  },
  {
    common_name: "Scarlet Macaw",
    scientific_name: "Ara macao",
    family: "Psittacidae",
    order: "Psittaciformes",
    habitat: "Humid lowland rainforest and gallery forest.",
    diet: "Seeds, nuts, fruits, and clay from riverbanks (geophagy).",
    range: "Southern Mexico through Central America into northern South America.",
    migration: "Local movements for food; not a seasonal long-distance migrant.",
    conservation_status: "Least Concern (but locally endangered).",
    size: "Length ~81–96 cm including long tail.",
    fun_facts: [
      "Pair bonds are typically lifelong.",
      "Bright red, yellow, and blue plumage is iconic among New World parrots.",
    ],
    aliases: ["red-and-yellow macaw"],
  },
  {
    common_name: "American Robin",
    scientific_name: "Turdus migratorius",
    family: "Turdidae",
    order: "Passeriformes",
    habitat: "Lawns, gardens, woodland edges, parks.",
    diet: "Earthworms, insects, and fruit (especially in winter).",
    range: "North America; winters south into Mexico and Central America for northern birds.",
    migration: "Partial migrant — northern populations move south.",
    conservation_status: "Least Concern.",
    size: "Length ~23–28 cm.",
    fun_facts: [
      "Often considered a harbinger of spring in northern US / Canada.",
      "Despite the name, it is a thrush, not closely related to the European robin.",
    ],
    aliases: ["robin"],
  },
  {
    common_name: "Common Raven",
    scientific_name: "Corvus corax",
    family: "Corvidae",
    order: "Passeriformes",
    habitat: "Tundra, cliffs, forests, deserts, and rural/urban fringes.",
    diet: "Omnivorous scavenger — carrion, insects, grain, eggs, refuse.",
    range: "Holarctic — northern hemisphere widely.",
    migration: "Mostly resident; some altitudinal or local movements.",
    conservation_status: "Least Concern.",
    size: "Largest passerine — length ~54–67 cm; wingspan up to ~150 cm.",
    fun_facts: [
      "Renowned for problem-solving and play behavior.",
      "Can mimic sounds, including human speech in captivity.",
    ],
    aliases: ["raven", "northern raven"],
  },
  {
    common_name: "Wandering Albatross",
    scientific_name: "Diomedea exulans",
    family: "Diomedeidae",
    order: "Procellariiformes",
    habitat: "Open Southern Ocean; breeds on remote subantarctic islands.",
    diet: "Squid, fish, and crustaceans taken from the ocean surface.",
    range: "Circumpolar Southern Ocean.",
    migration: "Pelagic wanderers covering vast distances between breeding seasons.",
    conservation_status: "Vulnerable.",
    size: "Largest wingspan of any living bird — up to ~3.5 m.",
    fun_facts: [
      "Can glide for hours without flapping using dynamic soaring.",
      "Pairs typically reunite every two years to breed.",
    ],
    aliases: ["snowy albatross"],
  },
  {
    common_name: "African Grey Parrot",
    scientific_name: "Psittacus erithacus",
    family: "Psittacidae",
    order: "Psittaciformes",
    habitat: "Lowland moist forest and forest edges in West and Central Africa.",
    diet: "Fruits, nuts, seeds, and leafy plant matter.",
    range: "West and Central Africa (Congo Basin region and coastal West Africa).",
    migration: "Local movements; not a long-distance migrant.",
    conservation_status: "Endangered.",
    size: "Length ~33 cm.",
    fun_facts: [
      "Famous for advanced vocal mimicry and cognitive studies (e.g. Alex the parrot).",
      "Threatened by the pet trade and habitat loss.",
    ],
    aliases: ["grey parrot", "gray parrot", "congo african grey"],
  },
  {
    common_name: "Northern Cardinal",
    scientific_name: "Cardinalis cardinalis",
    family: "Cardinalidae",
    order: "Passeriformes",
    habitat: "Thickets, woodland edges, gardens, and suburban yards.",
    diet: "Seeds, fruits, and insects.",
    range: "Eastern and central North America into parts of Mexico and Central America.",
    migration: "Resident year-round across most of its range.",
    conservation_status: "Least Concern.",
    size: "Length ~21–23 cm.",
    fun_facts: [
      "Males are bright red; females are warm brown with red accents.",
      "Both sexes sing — unusual among many North American songbirds.",
    ],
    aliases: ["cardinal", "redbird"],
  },
  {
    common_name: "Snowy Owl",
    scientific_name: "Bubo scandiacus",
    family: "Strigidae",
    order: "Strigiformes",
    habitat: "Arctic tundra; winters in open fields, coasts, and airports further south.",
    diet: "Primarily lemmings and other small mammals; also birds.",
    range: "Circumpolar Arctic; irruptive winters into southern Canada and northern US.",
    migration: "Irruptive — moves south when prey is scarce.",
    conservation_status: "Vulnerable.",
    size: "Wingspan ~125–150 cm; weight 1.5–3 kg.",
    fun_facts: [
      "One of the largest owl species; males can appear nearly pure white.",
      "Often active during daylight in the Arctic summer.",
    ],
    aliases: ["arctic owl", "white owl"],
  },
  {
    common_name: "Kakapo",
    scientific_name: "Strigops habroptilus",
    family: "Strigopidae",
    order: "Psittaciformes",
    habitat: "Forest and scrub on predator-free New Zealand islands (managed).",
    diet: "Fruits, seeds, leaves, stems, and rhizomes — nocturnal herbivore.",
    range: "Endemic to New Zealand; now confined to managed offshore islands.",
    migration: "Flightless; does not migrate.",
    conservation_status: "Critically Endangered.",
    size: "World's heaviest parrot — up to ~4 kg; length ~58–64 cm.",
    fun_facts: [
      "The only flightless parrot.",
      "Has a boom breeding system synchronized with rimu mast years.",
    ],
    aliases: ["owl parrot", "night parrot (nz)"],
  },
  {
    common_name: "Barn Owl",
    scientific_name: "Tyto alba",
    family: "Tytonidae",
    order: "Strigiformes",
    habitat: "Open country, farmland, grasslands; nests in barns, cavities, nest boxes.",
    diet: "Small mammals (especially voles and mice); rarely birds.",
    range: "Nearly cosmopolitan (most widespread owl species).",
    migration: "Mostly resident; some juvenile dispersal.",
    conservation_status: "Least Concern.",
    size: "Wingspan ~80–95 cm.",
    fun_facts: [
      "Heart-shaped facial disc funnels sound to the ears for precise hunting.",
      "Not closely related to typical 'true owls' (Strigidae).",
    ],
    aliases: ["common barn owl", "church owl"],
  },
  {
    common_name: "Mute Swan",
    scientific_name: "Cygnus olor",
    family: "Anatidae",
    order: "Anseriformes",
    habitat: "Lakes, ponds, slow rivers, coastal lagoons.",
    diet: "Aquatic plants, algae; also grain and grass on land.",
    range: "Native to Eurasia; introduced and feral in North America, Australia, NZ.",
    migration: "Partial — some populations migrate, many are resident.",
    conservation_status: "Least Concern.",
    size: "Length ~125–170 cm; wingspan up to ~2.4 m.",
    fun_facts: [
      "Despite the name, mute swans are not silent — they hiss, snort, and whistle softly.",
      "The black knob at the base of the orange bill is a key ID feature.",
    ],
    aliases: ["white swan"],
  },
];

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[-_]+/g, " ").replace(/\s+/g, " ");
}

/** Find a bird by common name, scientific name, or alias (fuzzy substring). */
export function findBird(name: string): BirdRecord | null {
  const q = normalize(name);
  if (!q) return null;

  for (const bird of BIRD_KB) {
    const candidates = [
      bird.common_name,
      bird.scientific_name,
      ...bird.aliases,
    ].map(normalize);

    if (candidates.some((c) => c === q || c.includes(q) || q.includes(c))) {
      return bird;
    }
  }
  return null;
}

export function listBirdNames(): string[] {
  return BIRD_KB.map((b) => b.common_name);
}
