// Original sample papers written for Kaki. Fictional schools; not copied from any real paper.
// Each page lists the questions printed on it, in order. `answer` and `working` go into the manifest only.

const mcq = (n, marks, text, options, answer, working) => ({ n, kind: "mcq", marks, text, options, answer: String(answer), working });
const short = (n, marks, text, answer, working, unit) => ({ n, kind: "short", marks, text, answer, working, unit });
const open = (n, marks, text, answer, working, space = 260) => ({ n, kind: "open", marks, text, answer, working, space });

export const SAMPLE_PAPERS = [
  {
    id: "sample-p6-maths-sa2-mangrove",
    school: "Mangrove Primary",
    exam: "SA2",
    year: 2025,
    level: 6,
    subject: "maths",
    minutes: 60,
    title: "Primary 6 Mathematics",
    instructions: [
      "Answer all questions. Calculators are not allowed.",
      "For questions 1 to 10, choose the correct answer and write its number (1, 2, 3 or 4) in the brackets.",
      "For questions 11 to 22, show your working clearly and write your answers in the spaces given.",
    ],
    sections: [
      { title: "Section A: Multiple choice", from: "1", to: "10" },
      { title: "Section B: Short answer", from: "11", to: "18" },
      { title: "Section C: Problem sums", from: "19", to: "22" },
    ],
    pages: [
      { heading: "Section A: Multiple choice (14 marks)", questions: [
        mcq("1", 1, "Which digit is in the thousandths place in 46.208?", ["4", "2", "0", "8"], 4, "46.208: tenths 2, hundredths 0, thousandths 8."),
        mcq("2", 1, "What is <b>3/5</b> of 45?", ["9", "15", "27", "75"], 3, "45 ÷ 5 = 9, 9 × 3 = 27."),
        mcq("3", 1, "Round 7 849 to the nearest hundred.", ["7 800", "7 850", "7 900", "8 000"], 1, "The tens digit is 4, which is less than 5, so round down to 7 800."),
        mcq("4", 1, "Which of these is equal to 0.35?", ["7/20", "3/5", "35/10", "1/35"], 1, "0.35 = 35/100 = 7/20."),
        mcq("5", 1, "A ribbon 2.4 m long is cut into 6 equal pieces. How long is each piece in centimetres?", ["4 cm", "25 cm", "40 cm", "400 cm"], 3, "2.4 m = 240 cm. 240 ÷ 6 = 40 cm."),
      ] },
      { questions: [
        mcq("6", 1, "The ratio of red beads to blue beads in a jar is 3 : 5. What fraction of the beads are red?", ["3/5", "3/8", "5/8", "5/3"], 2, "Total units = 3 + 5 = 8. Red = 3 units out of 8, so 3/8."),
        mcq("7", 2, "The average of 4 numbers is 18. When a fifth number is added, the average becomes 20. What is the fifth number?", ["2", "20", "28", "38"], 3, "Total of 4 numbers = 4 × 18 = 72. Total of 5 numbers = 5 × 20 = 100. Fifth number = 100 − 72 = 28."),
        mcq("8", 2, "Mei had $60. She spent 25% of it on a book and 1/3 of the remainder on lunch. How much money did she have left?", ["$15", "$20", "$30", "$45"], 3, "Book: 25% of $60 = $15, remainder $45. Lunch: 1/3 of $45 = $15. Left: $45 − $15 = $30."),
        mcq("9", 2, "A cube of edge 6 cm is filled with water. All the water is poured into an empty rectangular tank with a base of 12 cm by 9 cm. What is the height of the water in the tank?", ["2 cm", "3 cm", "4 cm", "6 cm"], 1, "Volume = 6 × 6 × 6 = 216 cm³. Base area = 12 × 9 = 108 cm². Height = 216 ÷ 108 = 2 cm."),
        mcq("10", 2, "Mr Ali is 3 times as old as his son now. In 12 years, he will be twice as old as his son. How old is Mr Ali now?", ["24", "36", "42", "48"], 2, "Son = 1 unit, Ali = 3 units. In 12 years: 3 units + 12 = 2 × (1 unit + 12), so 1 unit = 12. Ali = 36."),
      ] },
      { heading: "Section B: Short answer (12 marks)", questions: [
        short("11", 1, "Find the value of 18 + 6 × 4 − 10 ÷ 2.", "37", "Multiply and divide first: 6 × 4 = 24, 10 ÷ 2 = 5. Then 18 + 24 − 5 = 37."),
        short("12", 1, "Express 2 3/8 as a decimal.", "2.375", "3/8 = 0.375, so 2 3/8 = 2.375."),
        short("13", 1, "What is 45% of 260?", "117", "10% of 260 = 26, so 40% = 104 and 5% = 13. 104 + 13 = 117."),
        short("14", 1, "How many minutes are there in 2.6 hours?", "156|156 min|156 minutes", "2.6 × 60 = 156 minutes."),
        short("15", 2, "The perimeter of a square is 36 cm. Find its area.", "81|81 cm2|81 cm²", "Side = 36 ÷ 4 = 9 cm. Area = 9 × 9 = 81 cm².", "cm²"),
      ] },
      { questions: [
        short("16", 2, "Simplify 7y + 5 − 3y + 2.", "4y + 7|4y+7|7 + 4y", "7y − 3y = 4y and 5 + 2 = 7, so 4y + 7."),
        short("17", 2, "The angles of a triangle are in the ratio 2 : 3 : 4. Find the largest angle.", "80|80°|80 degrees", "Angles add up to 180°. 2 + 3 + 4 = 9 units, so 1 unit = 20°. Largest = 4 × 20° = 80°."),
        short("18", 2, "A car travels 240 km in 3 hours. At the same speed, how long will it take to travel 400 km?", "5|5 h|5 hours", "Speed = 240 ÷ 3 = 80 km/h. Time = 400 ÷ 80 = 5 hours."),
      ] },
      { heading: "Section C: Problem sums (14 marks)", questions: [
        open("19", 3, "Bala and Chen had 84 stickers altogether. After Bala gave Chen 12 stickers, they had the same number of stickers. How many stickers did Bala have at first?", "54", "After giving: each had 84 ÷ 2 = 42. Bala at first = 42 + 12 = 54.", 330),
        open("20a", 2, "A rectangular field measures 40 m by 25 m. A path 2 m wide runs along the inside edge of the field.<br>(a) Find the area of the field that is not covered by the path.", "756|756 m2|756 m²", "Inner rectangle = (40 − 4) m by (25 − 4) m = 36 m by 21 m. Area = 36 × 21 = 756 m².", 250),
        open("20b", 2, "(b) The path is tiled at a cost of $15 per m². How much does it cost to tile the path?", "$3660|3660|$3 660", "Field area = 40 × 25 = 1000 m². Path = 1000 − 756 = 244 m². Cost = 244 × $15 = $3660.", 250),
      ] },
      { questions: [
        open("21", 4, "Mrs Tan baked some cookies. She sold 2/5 of them in the morning and 1/3 of the remainder in the afternoon. She had 120 cookies left. How many cookies did she bake?", "300", "After the morning, 3/5 is left. Afternoon: 1/3 × 3/5 = 1/5 sold. Left = 3/5 − 1/5 = 2/5. 2/5 = 120, so 1/5 = 60 and the whole = 300.", 420),
        open("22", 3, "A rectangular tank 50 cm long, 40 cm wide and 30 cm high is half filled with water. Another 18 litres of water is poured in. What is the new height of the water?", "24|24 cm", "Half full: 50 × 40 × 15 = 30 000 cm³. Add 18 L = 18 000 cm³, total 48 000 cm³. Height = 48 000 ÷ (50 × 40) = 24 cm.", 420),
      ] },
    ],
  },
  {
    id: "sample-p5-science-sa1-kingfisher",
    school: "Kingfisher Primary",
    exam: "SA1",
    year: 2025,
    level: 5,
    subject: "science",
    minutes: 40,
    title: "Primary 5 Science",
    instructions: [
      "Answer all questions.",
      "For questions 1 to 6, choose the correct answer and write its number in the brackets.",
      "For questions 7 to 9, write your answers in the spaces given.",
    ],
    sections: [
      { title: "Booklet A: Multiple choice", from: "1", to: "6" },
      { title: "Booklet B: Open-ended", from: "7a", to: "9" },
    ],
    pages: [
      { heading: "Booklet A (12 marks)", questions: [
        mcq("1", 2, "Which part of a plant cell controls all its activities?", ["Cell wall", "Nucleus", "Chloroplast", "Cytoplasm"], 2, "The nucleus controls the activities of the cell."),
        mcq("2", 2, "Which of the following is a function of the skeletal system?", ["It digests food.", "It carries oxygen around the body.", "It protects the internal organs.", "It sends messages to the brain."], 3, "The skeleton supports the body, protects internal organs (e.g. the skull protects the brain) and allows movement with the muscles."),
        mcq("3", 2, "At what temperature does pure water boil at sea level?", ["0 °C", "37 °C", "100 °C", "120 °C"], 3, "Pure water boils at 100 °C."),
        mcq("4", 2, "Which of these is <u>not</u> a stage in the life cycle of a butterfly?", ["Egg", "Larva", "Nymph", "Pupa"], 3, "A butterfly goes egg → larva → pupa → adult. The nymph stage belongs to a 3-stage life cycle, like the cockroach."),
      ] },
      { questions: [
        mcq("5", 2, "Which material is the best conductor of electricity?", ["Wood", "Copper", "Plastic", "Rubber"], 2, "Copper is a metal and conducts electricity well. Wood, plastic and rubber are insulators."),
        mcq("6", 2, "In which part of the human digestive system is digestion completed and most digested food absorbed?", ["Mouth", "Stomach", "Small intestine", "Large intestine"], 3, "Digestion is completed in the small intestine, where digested food is absorbed into the blood."),
      ] },
      { heading: "Booklet B (8 marks)", questions: [
        open("7a", 2, "Siti hung one wet towel in the sun and an identical wet towel in the shade.<br>(a) Which towel dried faster? Explain why.", "The towel in the sun", "The towel in the sun dried faster. It is at a higher temperature, so the water in it gains heat faster and evaporates faster.", 220),
        open("7b", 1, "(b) State one other factor that affects how fast the towel dries.", "Wind|Amount of exposed surface area|Humidity of the air", "Any one: presence of wind, the exposed surface area of the towel (spread out or folded), or the humidity of the surrounding air.", 140),
        open("8", 2, "Lim put some ice cubes in a dry glass. After a few minutes, water droplets formed on the outside of the glass. Explain how the droplets formed.", "Water vapour in the air condensed on the cold glass", "The ice made the glass cold. Water vapour in the surrounding air touched the cooler outer surface of the glass, lost heat and condensed into water droplets.", 240),
      ] },
      { questions: [
        open("9", 3, "A green potted plant was placed in a dark cupboard for two weeks. Its leaves turned yellow and it became weaker. Explain why.", "No light, so it could not photosynthesise and make food", "Without light the plant could not make food by photosynthesis. Its chlorophyll was not made / broke down, so the leaves turned yellow, and it used up its stored food, so it became weaker.", 380),
      ] },
    ],
  },
];

/** Catalogue-only entries: shown as "Coming soon" until real files are added. */
export const COMING_SOON = [
  ["otterbay-p6-maths-prelim-2024", "Otterbay Primary", "Prelim", 2024, 6, "maths", 150, 100],
  ["lotushill-p6-science-prelim-2024", "Lotus Hill Primary", "Prelim", 2024, 6, "science", 105, 100],
  ["kingfisher-p6-english-sa2-2024", "Kingfisher Primary", "SA2", 2024, 6, "english", 110, 90],
  ["starfruit-p5-maths-sa2-2024", "Starfruit Primary", "SA2", 2024, 5, "maths", 135, 90],
  ["mangrove-p5-english-sa1-2025", "Mangrove Primary", "SA1", 2025, 5, "english", 100, 80],
  ["otterbay-p4-maths-sa2-2023", "Otterbay Primary", "SA2", 2023, 4, "maths", 105, 80],
  ["lotushill-p4-science-sa1-2023", "Lotus Hill Primary", "SA1", 2023, 4, "science", 90, 60],
  ["starfruit-p3-english-sa2-2023", "Starfruit Primary", "SA2", 2023, 3, "english", 90, 60],
  ["kingfisher-p3-maths-sa1-2022", "Kingfisher Primary", "SA1", 2022, 3, "maths", 75, 50],
  ["mangrove-p2-maths-sa2-2022", "Mangrove Primary", "SA2", 2022, 2, "maths", 60, 50],
  ["otterbay-p1-english-sa2-2022", "Otterbay Primary", "SA2", 2022, 1, "english", 60, 40],
  ["lotushill-p1-maths-sa1-2022", "Lotus Hill Primary", "SA1", 2022, 1, "maths", 50, 40],
].map(([id, school, exam, year, level, subject, minutes, totalMarks]) => ({
  id, school, exam, year, level, subject, minutes, totalMarks, available: false, sample: true,
}));
