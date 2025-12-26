export type MenuItem = {
  name: string;
  description: string;
  price: number;
  tags?: string[];
  aliases?: string[];
};

export type MenuSection = {
  title: string;
  highlight?: string;
  items: MenuItem[];
};

export const menuSections: MenuSection[] = [
  {
    title: "Signature Espresso",
    highlight: "Small batch beans roasted every morning",
    items: [
      {
        name: "Velvet Latte",
        description: "Double shot espresso with cardamom vanilla syrup and microfoam.",
        price: 5.75,
        tags: ["best seller", "hot"],
        aliases: ["velvet", "latte"],
      },
      {
        name: "Bombay Buzzer",
        description: "Chicory-infused espresso, jaggery, and steamed buffalo milk.",
        price: 5.95,
        tags: ["bold", "limited"],
        aliases: ["buzzer", "bombay"],
      },
      {
        name: "Midnight Mocha",
        description: "Single origin cacao, smokey espresso, and a hint of cayenne.",
        price: 6.25,
        tags: ["hot", "spiced"],
        aliases: ["mocha", "midnight"],
      },
    ],
  },
  {
    title: "Slow Brewed",
    highlight: "Cold-steeped for 18 hours",
    items: [
      {
        name: "Monsoon Cold Brew",
        description: "Rain-washed beans with orange peel, star anise, and tonic.",
        price: 5.85,
        tags: ["cold", "citrus"],
        aliases: ["cold brew", "monsoon"],
      },
      {
        name: "Cascara Spritz",
        description: "Cascara syrup, sparkling water, and grapefruit zest.",
        price: 5.45,
        tags: ["cold", "light"],
        aliases: ["spritz", "cascara"],
      },
      {
        name: "Coconut Nitro",
        description: "Nitro brew over toasted coconut cream with palm sugar.",
        price: 6.4,
        tags: ["cold", "creamy"],
        aliases: ["nitro", "coconut"],
      },
    ],
  },
  {
    title: "Seasonal Delights",
    highlight: "Rotates monthly with local produce",
    items: [
      {
        name: "Alphonso Cream Frappe",
        description: "Sun-ripened mango purée, espresso, and saffron whipped cream.",
        price: 6.1,
        tags: ["cold", "fruity"],
        aliases: ["alphonso", "mango frappe"],
      },
      {
        name: "Rose Pistachio Cappuccino",
        description: "House rose syrup, roasted pistachio dust, and creamy foam.",
        price: 5.65,
        tags: ["hot", "floral"],
        aliases: ["rose cappuccino", "pistachio"],
      },
      {
        name: "Smoked Jaggery Old Fashioned",
        description: "Espresso, smoked jaggery syrup, bitters, over a block of ice.",
        price: 6.95,
        tags: ["cold", "evening"],
        aliases: ["old fashioned", "jaggery"],
      },
    ],
  },
];

export const openingHours = {
  weekday: "7:00 am – 9:30 pm",
  weekend: "8:00 am – 11:00 pm",
};

export const pickupWindows = [
  "in 10 minutes",
  "in 15 minutes",
  "in 20 minutes",
  "top of the hour",
];
