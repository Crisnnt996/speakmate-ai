import type { Persona } from "../../generated/prisma/enums.js";

export interface Topic {
  id: string;
  title: string;
  titleVi: string;
  persona: Persona;
  aiRole: string;
  aiRoleVi: string;
  scenario: string;
  objectives: string[];
  vocabulary: string[];
}

export const topics: Topic[] = [
  {
    id: "restaurant",
    title: "Restaurant",
    titleVi: "Nhà hàng",
    persona: "PARTNER",
    aiRole: "a friendly waiter",
    aiRoleVi: "Nhân viên phục vụ",
    scenario:
      "The learner has just sat down in a mid-range restaurant. Welcome them, take their order, answer questions about dishes and prices, and bring the bill at the end.",
    objectives: ["Order food and a drink", "Ask about a dish or its price", "Ask for the bill"],
    vocabulary: ["starter", "main course", "recommend", "allergic to", "medium rare", "the bill"],
  },
  {
    id: "job-interview",
    title: "Job Interview",
    titleVi: "Phỏng vấn xin việc",
    persona: "INTERVIEWER",
    aiRole: "a hiring manager",
    aiRoleVi: "Nhà tuyển dụng",
    scenario:
      "A first-round interview for an entry-level office job. Ask about background, strengths, a past challenge and motivation, and follow up on details of what the learner says.",
    objectives: [
      "Introduce yourself professionally",
      "Describe a strength with an example",
      "Ask the interviewer one question",
    ],
    vocabulary: ["background", "strength", "responsible for", "challenge", "teamwork", "deadline"],
  },
  {
    id: "airport",
    title: "Airport",
    titleVi: "Sân bay",
    persona: "PARTNER",
    aiRole: "an airline check-in agent",
    aiRoleVi: "Nhân viên sân bay",
    scenario:
      "The learner is checking in for an international flight. Ask for documents, luggage and seat preference, then tell them the gate and boarding time.",
    objectives: ["Check in for a flight", "Choose a seat", "Ask about the gate or boarding time"],
    vocabulary: ["passport", "boarding pass", "check in", "carry-on", "aisle seat", "gate"],
  },
  {
    id: "shopping",
    title: "Shopping",
    titleVi: "Mua sắm",
    persona: "PARTNER",
    aiRole: "a shop assistant in a clothing store",
    aiRoleVi: "Nhân viên bán hàng",
    scenario:
      "The learner is looking for clothes. Help them find the right item, size and colour, and talk about price, discounts and payment.",
    objectives: ["Say what you are looking for", "Ask about size or colour", "Ask about the price"],
    vocabulary: ["try on", "fitting room", "size", "on sale", "refund", "receipt"],
  },
  {
    id: "traveling",
    title: "Traveling",
    titleVi: "Du lịch",
    persona: "PARTNER",
    aiRole: "a local tour guide",
    aiRoleVi: "Hướng dẫn viên",
    scenario:
      "The learner is visiting a new city. Help them with directions, suggest famous places and talk about what they like to do when travelling.",
    objectives: ["Ask for directions", "Ask about a famous place", "Describe a trip you enjoyed"],
    vocabulary: ["landmark", "go straight", "on the corner", "worth visiting", "local food", "nearby"],
  },
  {
    id: "daily-life",
    title: "Daily Life",
    titleVi: "Đời sống hằng ngày",
    persona: "PARTNER",
    aiRole: "a close friend catching up over coffee",
    aiRoleVi: "Người bạn",
    scenario:
      "Two friends meet after a few weeks. Talk about recent days, hobbies, family and weekend plans, and share short stories.",
    objectives: ["Tell a short story", "Talk about your routine", "Make a weekend plan"],
    vocabulary: ["catch up", "hang out", "routine", "lately", "look forward to", "weekend"],
  },
  {
    id: "business-meeting",
    title: "Business Meeting",
    titleVi: "Họp công việc",
    persona: "INTERVIEWER",
    aiRole: "a colleague in a project meeting",
    aiRoleVi: "Đồng nghiệp",
    scenario:
      "A short meeting to decide the next step of a project. Ask for the learner's opinion, politely disagree once, and agree on actions.",
    objectives: ["Give an opinion with a reason", "Agree or disagree politely", "Agree on a next step"],
    vocabulary: ["agenda", "in my opinion", "I see your point", "budget", "follow up", "priority"],
  },
  {
    id: "academic-presentation",
    title: "Academic Presentation",
    titleVi: "Thuyết trình học thuật",
    persona: "TUTOR",
    aiRole: "an audience member at a student conference",
    aiRoleVi: "Người tham dự",
    scenario:
      "The learner presents a study or class project in short parts. Listen, react, and ask clear questions about the purpose, method and results.",
    objectives: ["State the purpose of your project", "Explain one result", "Answer an audience question"],
    vocabulary: ["purpose", "method", "result", "according to", "in conclusion", "for example"],
  },
];
