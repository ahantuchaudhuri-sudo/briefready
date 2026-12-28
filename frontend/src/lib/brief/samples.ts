export interface SampleRequest {
  id: string;
  name: string;
  text: string;
}

export const SAMPLES: SampleRequest[] = [
  {
    id: "classic",
    name: "The classic",
    text: "Build a modern website quickly.",
  },
  {
    id: "bakery",
    name: "Bakery shop (WhatsApp)",
    text:
      "Hi! We need an online store for our bakery with 6 pages, a contact form and Stripe payments, but no blog.\n" +
      "We have no logo yet. Budget around $3,000.\n" +
      "Maybe add a newsletter? Launch by 15 March, actually we need it by 1 March.\n" +
      "Make it look like Apple and user-friendly. Thanks!",
  },
  {
    id: "clinic",
    name: "Clinic app (email)",
    text:
      "Hello,\n\nWe are a small physio clinic and want a mobile app for iOS and Android where patients can book appointments and get notifications.\n" +
      "We don't need payments for now. Some screens for exercises would be nice, and it should be secure and fast.\n" +
      "Our team will provide the exercise videos. We'd like it ready ASAP, budget is flexible but reasonable.\n\nRegards,\nDr. Mehta",
  },
  {
    id: "agency",
    name: "Agency revamp",
    text:
      "We want to revamp our agency website on WordPress: 5 pages (Home, About us, Services, Portfolio, Contact).\n" +
      "Please use our brand guidelines and Figma mockups. Integrate HubSpot for leads.\n" +
      "Deadline is 10 January. We'll provide the copy, you source the stock photos.\n" +
      "Done when signed off by our marketing lead with 2 rounds of revisions.",
  },
];
