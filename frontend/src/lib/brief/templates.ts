import type { BriefPoint } from "./types";

export interface BriefTemplate {
  id: string;
  name: string;
  kind: "design" | "development";
  /** Deliverable words that make this template the suggested one. */
  match: RegExp;
  items: string[];
}

export const TEMPLATES: BriefTemplate[] = [
  {
    id: "web-design",
    name: "Website design",
    kind: "design",
    match: /website|web ?site|landing page/i,
    items: [
      "Sitemap and page list signed off",
      "Wireframes for every page",
      "Visual design: desktop + mobile mock-ups",
      "Style guide: colours, fonts, buttons",
      "Image and icon set prepared",
      "Design review round with client",
    ],
  },
  {
    id: "web-dev",
    name: "Website development",
    kind: "development",
    match: /website|web ?site|landing page/i,
    items: [
      "Responsive build of all pages",
      "Contact / enquiry form wired to email",
      "Basic SEO: titles, meta descriptions, sitemap.xml",
      "Analytics installed",
      "Cross-browser and mobile testing",
      "Domain, hosting and SSL set up",
      "Launch and handover notes",
    ],
  },
  {
    id: "ecommerce",
    name: "Online store",
    kind: "development",
    match: /store|shop|e-?commerce|webshop|marketplace/i,
    items: [
      "Product catalogue and categories",
      "Product page template",
      "Cart and checkout flow",
      "Payment gateway set up and tested",
      "Order confirmation emails",
      "Shipping and tax rules",
      "Admin training for orders and stock",
    ],
  },
  {
    id: "webapp",
    name: "Web app / SaaS",
    kind: "development",
    match: /web ?app|saas|portal|dashboard|platform|intranet/i,
    items: [
      "User roles and permissions defined",
      "Sign-up, login and password reset",
      "Core screens built",
      "Database schema and backups",
      "Admin area",
      "Automated tests for the core flow",
      "Staging and production deployment",
    ],
  },
  {
    id: "mobile",
    name: "Mobile app",
    kind: "development",
    match: /mobile app|\bios\b|android|^app$/i,
    items: [
      "Screen flow and navigation map",
      "UI design for key screens",
      "Build for iOS and Android",
      "Push notifications set up",
      "Testing on real devices",
      "App Store / Play Store listing and submission",
    ],
  },
  {
    id: "brand",
    name: "Brand & UI design",
    kind: "design",
    match: /logo|brand/i,
    items: [
      "Mood board and references agreed",
      "Logo concepts (2–3 directions)",
      "Final logo files (SVG, PNG)",
      "Colour palette and typography",
      "Brand usage one-pager",
    ],
  },
];

/** Suggest templates from the brief's deliverable points (confirmed or unclear). */
export function suggestTemplates(points: BriefPoint[]): BriefTemplate[] {
  const text = points
    .filter((p) => p.topic === "deliverable" && (p.label === "confirmed" || p.label === "unclear"))
    .map((p) => p.value)
    .join(" ");
  if (!text) return [];
  return TEMPLATES.filter((t) => t.match.test(text));
}
