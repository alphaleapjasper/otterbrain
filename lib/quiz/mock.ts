import type { Quiz } from "./schema";

/** Sample quiz used only by the design checkpoint. Written for this app. */
export const MOCK_QUIZ: Quiz = {
  subject: "maths",
  topic: "fractions",
  questions: [
    {
      kind: "mcq",
      id: "m1",
      prompt: "What is $\\frac{2}{3} + \\frac{1}{6}$?",
      options: ["$\\frac{3}{9}$", "$\\frac{5}{6}$", "$\\frac{3}{6}$", "$\\frac{1}{2}$"],
      answerIndex: 1,
      explanation: "Change $\\frac{2}{3}$ to sixths: $\\frac{4}{6}$. Then $\\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}$.",
    },
    {
      kind: "short",
      id: "m2",
      prompt: "Mei Ling had 48 stickers. She gave $\\frac{3}{8}$ of them to her brother. How many stickers did she give away?",
      answers: ["18"],
      explanation: "$\\frac{1}{8}$ of 48 is $48 \\div 8 = 6$, so $\\frac{3}{8}$ is $3 \\times 6 = 18$.",
    },
    {
      kind: "mcq",
      id: "m3",
      prompt: "Which fraction is the largest?",
      options: ["$\\frac{3}{5}$", "$\\frac{5}{8}$", "$\\frac{7}{12}$", "$\\frac{2}{3}$"],
      answerIndex: 3,
      explanation:
        "Compare them as decimals: $0.6$, $0.625$, $0.583$ and $0.667$. The largest is $\\frac{2}{3}$.",
    },
    {
      kind: "short",
      id: "m4",
      prompt: "Express $2\\frac{1}{4}$ as an improper fraction.",
      answers: ["9/4"],
      explanation: "$2 = \\frac{8}{4}$, and $\\frac{8}{4} + \\frac{1}{4} = \\frac{9}{4}$.",
    },
    {
      kind: "mcq",
      id: "m5",
      prompt: "A ribbon is $\\frac{3}{4}$ m long. It is cut into 3 equal pieces. How long is each piece?",
      options: ["$\\frac{1}{4}$ m", "$\\frac{9}{4}$ m", "$\\frac{1}{3}$ m", "$\\frac{1}{2}$ m"],
      answerIndex: 0,
      explanation: "$\\frac{3}{4} \\div 3 = \\frac{3}{4} \\times \\frac{1}{3} = \\frac{1}{4}$ m.",
    },
  ],
};
