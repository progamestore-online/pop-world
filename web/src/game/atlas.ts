// The world of the game: eight regions, their countries, and the cities you can play.
export type Mood = "bright" | "sunny" | "bold" | "gentle";
export const MOOD: Record<Mood, string> = { bright: "bright dance songs", sunny: "sunny songs", bold: "big loud songs", gentle: "slow, gentle songs" };
export const REGIONS = [
  { name: "North America", short: "N. America", x: 0.2, y: 0.3 },
  { name: "Latin America", short: "Latin America", x: 0.3, y: 0.66 },
  { name: "Europe", short: "Europe", x: 0.5, y: 0.25 },
  { name: "Africa", short: "Africa", x: 0.525, y: 0.6 },
  { name: "Middle East", short: "Middle East", x: 0.605, y: 0.41 },
  { name: "South Asia", short: "South Asia", x: 0.705, y: 0.47 },
  { name: "East Asia", short: "East Asia", x: 0.815, y: 0.35 },
  { name: "Pacific", short: "Pacific", x: 0.87, y: 0.74 },
] as const;
/** As it reads inside a sentence. */
export const placeOf = (r: number) => { const n = REGIONS[r]!.name; return r === 4 || r === 7 ? `the ${n}` : n; };
export const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
type Country = { name: string; r: number; /** Skin tones to pick from; every country has many. */ skin: [number, number]; her: string; him: string; city: string };
const C = (name: string, r: number, a: number, b: number, her: string, him: string, city: string): Country => ({ name, r, skin: [a, b], her, him, city });
export const COUNTRIES: Country[] = [
  C("the USA", 0, 0, 9, "Tasha Brooke Maya Kendra Alana", "Marcus Tyler Andre Caleb Devin", "Chicago"),
  C("Canada", 0, 0, 8, "Amelie Paige Noor Tessa", "Liam Mathieu Kofi Owen", "Montreal"),
  C("Mexico", 1, 1, 6, "Ximena Valeria Itzel Renata", "Diego Mateo Emilio Rodrigo", "Mexico City"),
  C("Brazil", 1, 0, 9, "Luana Bianca Thais Iara", "Caio Thiago Rafael Davi", "Salvador"),
  C("Colombia", 1, 1, 8, "Mariana Paola Yulieth Daniela", "Andres Santiago Camilo Jhon", "Cali"),
  C("Jamaica", 1, 4, 9, "Shanice Kerry Tanisha Alicia", "Dwayne Omari Jermaine Rohan", "Kingston"),
  C("Argentina", 1, 0, 5, "Lucia Milagros Sol Camila", "Tomas Facundo Bruno Nahuel", "Buenos Aires"),
  C("the UK", 2, 0, 9, "Freya Imani Beth Priya", "Alfie Jamal Rhys Callum", "Manchester"),
  C("Ireland", 2, 0, 5, "Aoife Niamh Ciara Saoirse", "Cian Oisin Declan Eoin", "Dublin"),
  C("France", 2, 0, 8, "Ines Manon Aissatou Clemence", "Hugo Malik Theo Baptiste", "Paris"),
  C("Spain", 2, 0, 5, "Carmen Nuria Alba Marta", "Iker Pablo Alvaro Sergi", "Seville"),
  C("Germany", 2, 0, 7, "Lena Elif Greta Johanna", "Jonas Emre Felix Moritz", "Berlin"),
  C("Sweden", 2, 0, 7, "Astrid Elin Maja Ebba", "Axel Nils Viktor Yonas", "Stockholm"),
  C("Italy", 2, 0, 6, "Chiara Giulia Elisa Martina", "Matteo Lorenzo Davide Samuele", "Naples"),
  C("Poland", 2, 0, 3, "Zofia Hania Ola Kinga", "Kuba Szymon Filip Bartek", "Gdansk"),
  C("Nigeria", 3, 5, 9, "Amara Folake Ngozi Zainab", "Chidi Tunde Emeka Segun", "Lagos"),
  C("Ghana", 3, 5, 9, "Abena Efua Akosua Adjoa", "Kwame Yaw Kojo Nana", "Accra"),
  C("Kenya", 3, 5, 9, "Wanjiru Achieng Makena Halima", "Kamau Otieno Juma Baraka", "Nairobi"),
  C("South Africa", 3, 1, 9, "Thandi Lerato Naledi Anika", "Sipho Thabo Lwazi Pieter", "Cape Town"),
  C("Egypt", 4, 2, 7, "Salma Nadine Mariam Habiba", "Youssef Karim Tarek Hady", "Cairo"),
  C("Morocco", 4, 1, 7, "Hajar Imane Ghita Salma", "Anas Ilyas Mehdi Soufiane", "Casablanca"),
  C("Lebanon", 4, 0, 5, "Yara Rim Joelle Lynn", "Rami Elias Jad Karim", "Beirut"),
  C("Türkiye", 4, 0, 5, "Defne Selin Zeynep Ece", "Kaan Deniz Emir Baris", "Istanbul"),
  C("India", 5, 2, 8, "Ananya Kavya Meera Diya", "Arjun Rohan Kabir Varun", "Mumbai"),
  C("Pakistan", 5, 2, 7, "Ayesha Hira Mahnoor Zara", "Bilal Hamza Saad Usman", "Lahore"),
  C("Sri Lanka", 5, 3, 8, "Dilini Nethmi Sanduni Tharushi", "Kasun Dinesh Ruwan Nuwan", "Colombo"),
  C("Japan", 6, 0, 4, "Hinata Yui Sakura Aoi", "Haruto Ren Sota Kaito", "Osaka"),
  C("South Korea", 6, 0, 3, "Jiwoo Hayoon Seoyeon Minji", "Minjun Jiho Seojun Taeyang", "Busan"),
  C("Indonesia", 6, 2, 6, "Putri Ayu Dewi Intan", "Bagus Rizky Dimas Fajar", "Jakarta"),
  C("the Philippines", 6, 2, 6, "Bea Tala Marisol Jasmine", "Paolo Miguel Jericho Carlo", "Cebu"),
  C("Vietnam", 6, 1, 5, "Linh Mai Trang Thuy", "Minh Duc Khoa Long", "Da Nang"),
  C("Australia", 7, 0, 9, "Matilda Kirra Jess Mia", "Lachlan Jarrah Angus Kai", "Melbourne"),
  C("New Zealand", 7, 1, 7, "Aroha Marama Holly Anahera", "Nikau Tane Jack Wiremu", "Auckland"),
  C("Fiji", 7, 5, 9, "Litia Mere Ana Salote", "Josefa Semi Tevita Viliame", "Suva"),
];
