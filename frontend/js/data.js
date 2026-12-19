// Pyrox catalogue, taken from the "Fire Glass & Panic Exit System" brochure.
const IMG = n => `assets/img/${n}.jpg`;

window.PYROX = {
  announcements: [
    "Fire glass & panic exit systems, certified under the applicable standards",
    "Fire resistance from EI30 up to EI120 across our door range",
    "Request a quote: build an enquiry list and send it to our team"
  ],

  groups: [
    { id: "fire", name: "Fire doors" },
    { id: "special", name: "Specialist doors" },
    { id: "smoke", name: "Smoke & air" },
    { id: "hardware", name: "Exit hardware" }
  ],

  categories: [
    {
      id: "steel-fire-doors", name: "Steel Fire Doors", group: "fire", rating: "EI30 – EI120",
      hero: IMG("steel-hero"),
      gallery: ["steel-1", "steel-3", "steel-4", "steel-5", "steel-6", "steel-7", "steel-8", "steel-9", "steel-2"].map(IMG),
      lead: "Single- and double-leaf PYRO 62 doors in galvanised steel, solid or glazed, for every escape route in the building.",
      body: "The PYRO 62 family covers single-leaf, double-leaf, PYRO flat 62 and PYRO 62/40 doors. Leaves can be solid or glazed with Pyro Metalind fire-rated glass, and finished galvanised, plasticised in any RAL colour or with a veneered leaf. Steel fire doors are also available in a smokeproof design.",
      models: ["PYRO 62 single-leaf", "PYRO 62 double-leaf", "PYRO flat 62", "PYRO 62/40"],
      specs: [
        ["Construction", "Galvanised steel sheet. Leaf 0.8 mm, frame 1.5 mm"],
        ["Fire classes", "Glazed EI30, EI60, EI90 · Solid EI30, EI60, EI90, EI120"],
        ["Leaf thickness", "62 mm"],
        ["Leaf weight", "Approx. 40 kg/m² (EI30) to 75 kg/m² (EI120)"],
        ["Finishing", "Galvanised, plasticised in RAL colours, or veneered leaf"],
        ["Fittings", "Fire door lock CF 12209 (standard or panic), 3D inox hinges, hydraulic closer CF 1154"],
        ["Glazing", "Largest single pane 1130 × 2450 mm; internal or UV-resistant external glass"],
        ["Installation", "Dry installation, frame-to-wall joint with finish profile"]
      ]
    },
    {
      id: "veneered-steel-doors", name: "Veneered Steel Doors", group: "fire", rating: "EI30 – EI90",
      hero: IMG("veneer-hero"), gallery: ["veneer-1", "veneer-2"].map(IMG),
      lead: "Fire protection that disappears into the interior, with natural veneer or decorative PVC lining.",
      body: "For areas with demanding interior design, the steel fire door structure is finished with a 4 mm decorative lining, chosen by the client: natural veneer, or PVC board in a wood pattern or colour. Lining can be applied to one or both sides.",
      models: ["Single-leaf veneered", "Double-leaf veneered", "Wooden lining designs"],
      specs: [
        ["Structure", "As single- and double-leaf steel fire doors"],
        ["Decorative lining", "4 mm, natural veneer or PVC board (wood pattern or coloured)"],
        ["Application", "Lining on one or both sides"],
        ["Hinges", "3D inox joints"],
        ["Note", "Not available on PYRO FLAT 62 and PYRO 62 types"]
      ]
    },
    {
      id: "fire-security-doors", name: "Fire / Security Doors", group: "fire", rating: "EI30",
      hero: IMG("security-hero"), gallery: ["security-1"].map(IMG),
      lead: "One door for fire, intrusion and noise: reinforced leaves with a three-point lock.",
      body: "Fire-security-soundproof doors come as CLASSIC (EI30, in RAL colours) and DECORE (EI30, with a veneered leaf). The leaf is reinforced with a steel structure on its edges and diagonally, and locked with a three-point lock and a high-security cylinder.",
      models: ["CLASSIC EI30", "DECORE EI30"],
      specs: [
        ["Construction", "Galvanised steel, leaf 0.8 mm with edge and diagonal reinforcement, jamb 2 mm"],
        ["Lock", "NEMEF Excellence Line three-point lock"],
        ["Cylinder", "MAUER ELITE 2, five keys and owner's card, with mechanical protection"],
        ["Finishing", "Galvanised, plasticised in RAL colours, or veneered leaf"],
        ["Gaskets", "Three-sided frame gasket; drop-down seal or threshold in floor"]
      ]
    },
    {
      id: "aluminium-fire-doors", name: "Aluminium Fire Doors & Fixed Walls", short: "Aluminium Fire Doors", group: "fire", rating: "EI30 – EI90",
      hero: IMG("alu-hero"), gallery: ["alu-1", "alu-2"].map(IMG),
      lead: "Glazed aluminium doors, fixed fire walls and horizontal systems that keep spaces open and bright.",
      body: "Single-leaf, double-leaf and fixed fire walls on TM 75 and TM 90 aluminium profiles with fire insulation lining. Fixed walls can be built with connected glass (EI30, EI60), and horizontal glazed systems reach EI60.",
      models: ["Single-leaf door", "Double-leaf door", "Fixed fire wall", "Connected-glass wall", "Horizontal system EI60"],
      specs: [
        ["Profiles", "Standard aluminium profiles TM 75 and TM 90 with fire insulation lining"],
        ["Fire classes", "EI30, EI60, EI90"],
        ["Glazing", "Fire-resistant glass EI30, EI60, EI90"],
        ["Fittings", "Central lock CF 12209, 3D adjustable hinges, handle CF 1906, closer CF 1154"],
        ["Finishing", "Plasticised in RAL colour"]
      ]
    },
    {
      id: "sliding-fire-doors", name: "Sliding Fire Doors", group: "fire", rating: "EI90 – EI120",
      hero: IMG("sliding-hero"), gallery: ["sliding-1"].map(IMG),
      lead: "Large openings for logistics and industry that close themselves the moment the alarm sounds.",
      body: "Closing is automatic: the door runs shut by its own weight once the electromagnet is released by the fire alarm. Available single-leaf, double-leaf, telescopic, and as a sliding door with an integrated pivot pedestrian door.",
      models: ["PV-1/90-K single-leaf", "PV-1/90-K-Z with pivot door", "PV-90-K-T telescopic", "PV-2/90-K double-leaf", "EI120 single-leaf"],
      specs: [
        ["Construction", "Galvanised steel, leaf 0.8–1 mm, other parts 1.5 mm"],
        ["Fire classes", "EI90, EI120 (pivot door EI30–EI90)"],
        ["Closing", "By weight after the electromagnet is released on fire alarm"],
        ["Types", "Single, double, telescopic, sliding with pivot door"]
      ]
    },
    {
      id: "fire-cabinet", name: "Fire Cabinet", group: "special", rating: "EI60 – EI90",
      hero: IMG("cabinet-hero"), gallery: [],
      lead: "Fire-rated housings that protect fire control panels and keep them visible.",
      body: "Built in galvanised steel with powder coating, with a fire-rated viewing glass, gaskets on all four sides and expanding grilles. Sized to the fire control panel; the most common size is 80 × 80 × 25 cm.",
      models: ["EI60 with viewing glass", "EI90 wall-backed"],
      specs: [
        ["EI60", "Steel 0.8 mm, powder coated, fire-rated glass 35 × 35 cm, 25 mm thick"],
        ["EI90", "Steel 1.5 mm, powder coated, no back side (fire-rated wall as back)"],
        ["Fittings", "Fire-rated central lock CF 12209, two ball-bearing hinges, two expanding grilles"],
        ["Installation", "Brick or concrete wall, or dry wall with steel mounting frame"],
        ["Common size", "80 × 80 × 25 cm"]
      ]
    },
    {
      id: "bulletproof-doors", name: "Bulletproof Doors", group: "special", rating: "Class 3",
      hero: IMG("bullet-hero"), gallery: [],
      lead: "Ballistic class 3 protection for banks, embassies and secure facilities.",
      body: "NV-1 doors on a steel-pipe supporting structure with internal reinforcements, finished in aluminium profiles and certified for ballistic resistance class 3 (Magnum 357).",
      models: ["NV-1 / KL-3"],
      specs: [
        ["Structure", "Steel pipe frame, internal reinforcements, sheet up to 4 mm"],
        ["Ballistic class", "Class 3 (Magnum 357), NV-1/KL-3"],
        ["Profiles", "Standard aluminium profile 70 and 104 mm"],
        ["Fittings", "Lock DIN 18250, ball-bearing joints, closer CF 1154, automatic bolt in secondary leaf"],
        ["Finishing", "Plasticised in RAL colours"]
      ]
    },
    {
      id: "x-ray-doors", name: "X-Ray Doors", group: "special", rating: "Lead to 60 mm",
      hero: IMG("xray-hero"), gallery: ["xray-1", "xray-2", "xray-3"].map(IMG),
      lead: "Radiation-shielding doors for hospitals and laboratories, sliding or pivot.",
      body: "Lead panels or composed elements up to 60 mm thick, chosen for the type of radiation, inside a galvanised or stainless steel door. Options include passage control and automatic opening and closing.",
      models: ["Sliding X-ray door", "Pivot X-ray door"],
      specs: [
        ["Types", "Sliding, pivot"],
        ["Material", "Galvanised steel (leaf 1 mm, jamb 2 mm) in RAL colours, or stainless steel"],
        ["Barrier", "Lead up to 60 mm, by radiation type"],
        ["Fittings", "Special X-ray lock, three-sided rubber gasket, stainless handle"],
        ["Options", "Passage control, automatic opening / closing"]
      ]
    },
    {
      id: "soundproof-doors", name: "Soundproof Doors", group: "special", rating: "62 mm leaf",
      hero: IMG("sound-hero"), gallery: [],
      lead: "Acoustic steel doors for studios, hospitals, meeting rooms and plant rooms.",
      body: "Single- and double-leaf soundproof doors with acoustic seals in the jamb and floor, a 62 mm leaf and standard or panic locks.",
      models: ["Single-leaf soundproof", "Double-leaf soundproof"],
      specs: [
        ["Construction", "Galvanised steel, leaf 0.8 mm, jamb 1.5 mm"],
        ["Leaf", "62 mm, approx. 60 kg/m²"],
        ["Finishing", "Galvanised, RAL plasticised, or veneered leaf"],
        ["Fittings", "Standard or panic lock, 3D inox hinges, cylinder with three keys"],
        ["Installation", "Jamb-to-wall joint filled by plastering"]
      ]
    },
    {
      id: "tunnel-doors", name: "Tunnel Doors", group: "special", rating: "EI30 – EI90",
      hero: IMG("tunnel-hero"), gallery: [],
      lead: "Doors and niches for road and rail tunnels, from SOS points to emergency-vehicle passages.",
      body: "A complete tunnel programme: electro, SOS and hydrant niches, pedestrian passages and aluminium doors for the passage of emergency vehicles with control box, light and sound signalling and electric opening.",
      models: ["Electro niche", "SOS niche", "Hydrant niche", "Pedestrian passage", "Emergency vehicle passage"],
      specs: [
        ["Construction", "Galvanised steel or inox, leaf 0.8 mm, jamb 1.5 mm, primer"],
        ["Fire classes", "EI30, EI60, EI90"],
        ["Gaskets", "Four-sided black rubber"],
        ["Fittings", "Lock, inox hinges, reed contact, hydraulic closer"],
        ["Vehicle doors", "Control box, light and sound signalling, electric opening / closing"]
      ]
    },
    {
      id: "smoke-doors", name: "Smoke Doors", group: "smoke", rating: "Smoke tight",
      hero: IMG("smoke-hero"), gallery: [],
      lead: "Glazed aluminium and steel doors that hold smoke back and keep corridors clear.",
      body: "Aluminium pivot glass doors (single, double and fixed) and steel smoke doors with drop-down seals, closers and automatic or folding bolts on the secondary leaf.",
      models: ["DN-1-A single-leaf", "DN-2-A double-leaf", "DN-FIX fixed wall", "Steel smoke door"],
      specs: [
        ["Profile", "Standard aluminium profile, plasticised in RAL colours"],
        ["Types", "Single-leaf pivot, double-leaf pivot, fixed glazing"],
        ["Gaskets", "Three-sided jamb gasket, drop-down floor seal"],
        ["Fittings", "Central lock, closer CF 1154, automatic or folding bolts"]
      ]
    },
    {
      id: "fire-ventilation-grilles", name: "Fire Ventilation Grilles", group: "smoke", rating: "EI90",
      hero: IMG("vent-hero"), gallery: ["vent-1", "vent-2", "vent-3"].map(IMG),
      lead: "Let air through every day and seal tight in a fire.",
      body: "EI90 grilles and dampers for walls and door leaves. Expanding materials and a meltable fuse close the opening when the temperature rises.",
      models: ["Ventilation grille EI90", "Ventilation damper EI90"],
      specs: [
        ["Classes", "Grilles and dampers EI90"],
        ["Installation", "In wall (grille) or in door leaf (grille, damper)"],
        ["Free area", "Grille up to 60 % net, damper up to 80 % net"],
        ["Design", "Galvanised steel, expanding materials, meltable fuse, protective net"],
        ["Thickness", "125 mm in door leaf"]
      ]
    },
    {
      id: "smoke-downstand", name: "Smoke Downstand", group: "smoke", rating: "DH30 · D120",
      hero: IMG("downstand-hero"), gallery: ["downstand-1", "downstand-2", "downstand-3"].map(IMG),
      lead: "Frameless glass smoke barriers for atriums, escalators and open ceilings.",
      body: "The PYROSWISS SBS smoke barrier system is applied as ceiling glazing to stop smoke or heat passing from a smoke-filled area into the rest of the building.",
      models: ["DH 30", "D 120"],
      specs: [
        ["DH 30", "30 min, standard heating curve (ISO 834). Max 2000 × 1100 mm landscape, 1000 × 1600 mm portrait"],
        ["D 120", "120 min, reduced heating curve up to 600 °C. Max 2500 × 1800 mm landscape"],
        ["Glass", "6 mm"],
        ["Applications", "Smoke reservoirs, channelling screens, corridor, escalator and elevator containment"]
      ]
    },
    {
      id: "passage-control", name: "Passage Control", group: "smoke", rating: "12 / 24 VDC",
      hero: IMG("passage-hero"), gallery: [],
      lead: "Access control on fire doors, fitted so the door's fire function stays intact.",
      body: "One-sided or two-sided passage control with card reader or keypad. On request we fit a reed contact to detect leaf closing. The reader and electrical installation are provided by the client's contractor.",
      models: ["One-sided control", "Two-sided control", "Reed contact"],
      specs: [
        ["Electro lock", "Central lock CF 12209, 12 VDC or 24 VDC, 250 mA"],
        ["Modes", "Exit free / entrance controlled, both sides controlled"],
        ["Extras", "Cable fuse, reed contact for leaf-closed detection"]
      ]
    },
    {
      id: "panic-exit-devices", name: "Panic Exit Devices", group: "hardware", rating: "EN series",
      hero: IMG("panic-hero"), gallery: ["crossbar", "touchbar", "hinge", "closer-1", "closer-2"].map(IMG),
      lead: "Cross bars, touch bars, trims, hinges and closers for fire-rated doors.",
      body: "Fire-rated accessories that complete every Pyrox door: push bars and touch bars for single and double doors, stainless trims, heavy-duty hinges and ANSI grade 1 closers.",
      models: ["EN350 / EN500 / EN550 cross bar", "EN401 / EN402 / EN406 / EN407 touch bar", "ENCMP463 concealed", "ENA trims", "ENS concealed hinges", "Surface door closers"],
      specs: [
        ["Cross bar", "Door width up to 1220 mm; rods for 2200 to 3048 mm door height"],
        ["Touch bar", "Non-handed; stainless steel, steel or aluminium; satin, silver, PVD, black or red"],
        ["Trims", "Lever, rose and plate trims in stainless steel 316; cylinder changeable on site"],
        ["Hinges", "Concealed hinges ENS300 to 300 kg, opening to 180°"],
        ["Closers", "Power adjustable, ANSI grade 1, meets ADA requirements"]
      ]
    }
  ],

  hardware: [
    { id: "en350", name: "Cross Bar Exit Device EN350", note: "Push bar 850 mm · rods to 3048 mm", img: IMG("crossbar") },
    { id: "en401", name: "Touch Bar Exit Device EN401", note: "Half length · non-handed", img: IMG("touchbar") },
    { id: "en402", name: "Touch Bar Exit Device EN402", note: "Full length · stainless steel", img: IMG("touchbar") },
    { id: "hinge", name: "Fire-Rated Butt Hinges", note: "Stainless steel · PVD optional", img: IMG("hinge") },
    { id: "c5054", name: "Surface Door Closer 5054", note: "Power size 4 · ANSI grade 1", img: IMG("closer-1") },
    { id: "c504", name: "Surface Door Closer 504", note: "Power #2–#4 · adjustable back check", img: IMG("closer-2") }
  ],

  services: [
    { t: "Technical consultation", d: "Help choosing fire class, glazing and hardware for your project.", a: "Talk to us", href: "#contact" },
    { t: "Certified products", d: "Doors certified by competent institutions under the applicable standards.", a: "Learn more", href: "#about" },
    { t: "Made to measure", d: "Single, double, sliding and glazed doors in any RAL colour or veneer.", a: "Explore doors", href: "#collections" },
    { t: "Request a quote", d: "Add products to your enquiry list and send it in one go.", a: "Open enquiry", href: "#enquiry" }
  ]
};
