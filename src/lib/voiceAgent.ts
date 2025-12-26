import {
  MenuItem,
  menuSections,
  openingHours,
  pickupWindows,
} from "@/data/menu";

export type OrderLine = {
  item: MenuItem;
  quantity: number;
};

export type AgentMemory = {
  order: OrderLine[];
  customerName?: string;
  pickupTime?: string;
  lastIntent?: string;
};

export type AgentOutcome = {
  reply: string;
  memory: AgentMemory;
  followUps: string[];
};

const allMenuItems = menuSections.flatMap((section) => section.items);

const politeAcknowledgements = [
  "Bilkul!",
  "Zaroor!",
  "Great choice!",
  "Perfect!",
  "Done!",
];

const defaultSuggestions = [
  "Recommend me something bold",
  "Show me cold brew options",
  "What's the pickup time?",
  "Summarize my order",
];

const politeFallback = [
  "Main madad karne ke liye yahan hoon. Aap kya try karna chahenge?",
  "Koi khaas craving hai? Signature espresso se start karein?",
  "Aap beverage mood batayein, main suggest karta hoon!",
];

const escapeRegExp = (input: string) =>
  input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const formatPrice = (price: number) => `₹${price.toFixed(2)}`;

const formatOrderLine = (line: OrderLine) => {
  const quantity = line.quantity > 1 ? `${line.quantity}× ` : "";
  return `${quantity}${line.item.name} (${formatPrice(
    line.item.price * line.quantity,
  )})`;
};

const findItemsInMessage = (message: string) => {
  const normalized = message.toLowerCase();
  const lines: OrderLine[] = [];

  for (const candidate of allMenuItems) {
    const label = candidate.name.toLowerCase();

    const aliases = [label, ...(candidate.aliases ?? [])];
    for (const alias of aliases) {
      const normalizedAlias = alias.toLowerCase();
      if (!normalized.includes(normalizedAlias)) continue;

      let quantity = 1;
      const quantityMatch = normalized.match(
        new RegExp(`(\\d+)\\s+(?:x\\s+)?${escapeRegExp(normalizedAlias)}`),
      );

      if (quantityMatch) {
        quantity = parseInt(quantityMatch[1] ?? "1", 10);
      } else {
        const beforeMatch = new RegExp(
          `(one|two|three|four|five|six|seven|eight|nine)\\s+${escapeRegExp(
            normalizedAlias,
          )}`,
        ).exec(normalized);
        if (beforeMatch) {
          const word = beforeMatch[1];
          const mapping: Record<string, number> = {
            one: 1,
            two: 2,
            three: 3,
            four: 4,
            five: 5,
            six: 6,
            seven: 7,
            eight: 8,
            nine: 9,
          };
          quantity = mapping[word] ?? 1;
        }
      }

      lines.push({ item: candidate, quantity });
      break;
    }
  }

  return lines;
};

const mergeOrderLines = (existing: OrderLine[], additions: OrderLine[]) => {
  const map = new Map<string, OrderLine>();

  for (const line of existing) {
    map.set(line.item.name, { ...line });
  }

  for (const line of additions) {
    const prev = map.get(line.item.name);
    const mergedQuantity = (prev?.quantity ?? 0) + line.quantity;
    map.set(line.item.name, { item: line.item, quantity: mergedQuantity });
  }

  return Array.from(map.values());
};

const detectCustomerName = (message: string) => {
  const nameMatch =
    message.match(/\bmy name is ([a-zA-Z\s]+)\b/i) ??
    message.match(/\bi am ([a-zA-Z\s]+)\b/i);

  if (!nameMatch) return undefined;

  const raw = nameMatch[1]?.trim();
  if (!raw) return undefined;

  return raw
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const detectPickupTime = (message: string) => {
  const specificTime = message.match(
    /\b(at|for)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i,
  );

  if (specificTime) {
    const hours = parseInt(specificTime[2] ?? "", 10);
    const minutes = specificTime[3] ?? "00";
    const meridiem = specificTime[4]
      ? specificTime[4].toLowerCase()
      : hours >= 8 && hours <= 11
        ? "am"
        : "pm";
    return `${hours}:${minutes} ${meridiem}`;
  }

  for (const window of pickupWindows) {
    if (message.toLowerCase().includes(window)) {
      return window;
    }
  }

  if (message.toLowerCase().includes("soon")) {
    return "as soon as it's ready";
  }

  return undefined;
};

const summarizeMenu = (focus: "hot" | "cold" | "all" = "all") => {
  const sections =
    focus === "all"
      ? menuSections
      : menuSections.map((section) => ({
          ...section,
          items: section.items.filter((item) =>
            focus === "hot"
              ? !item.tags?.includes("cold")
              : item.tags?.includes("cold"),
          ),
        }));

  return sections
    .map((section) => {
      const filtered = section.items;
      if (!filtered.length) return "";

      const topThree = filtered
        .slice(0, 3)
        .map((item) => `${item.name} (${formatPrice(item.price)})`)
        .join(", ");

      return `${section.title}: ${topThree}.`;
    })
    .filter(Boolean)
    .join(" ");
};

const createOrderSummary = (memory: AgentMemory) => {
  if (!memory.order.length) {
    return "Filhaal koi item aapke order mein nahi hai.";
  }

  const items = memory.order.map((line) => formatOrderLine(line)).join(", ");

  const total = memory.order.reduce(
    (acc, line) => acc + line.item.price * line.quantity,
    0,
  );

  const pickup = memory.pickupTime
    ? ` Pickup window: ${memory.pickupTime}.`
    : "";
  const name = memory.customerName
    ? ` Order name: ${memory.customerName}.`
    : "";

  return `Current order → ${items}. Total: ${formatPrice(total)}.${pickup}${name}`;
};

export const getAgentReply = (
  userMessage: string,
  memory: AgentMemory,
): AgentOutcome => {
  const cleanedMessage = userMessage.trim();
  const normalized = cleanedMessage.toLowerCase();
  let updatedMemory: AgentMemory = { ...memory };
  let reply = "";
  let followUps: string[] = [];

  const greetingKeywords = ["hello", "hi", "namaste", "hey", "salam", "good"];
  if (greetingKeywords.some((word) => normalized.startsWith(word))) {
    reply = `Namaste! Brewing Stories Coffee mein aapka swagat hai. Main aapki voice barista, BrewBot. Aap beverage mood batayein ya seedha order bolein, main sab sambhaloonga.`;
    followUps = [
      "Show me your best sellers",
      "Any non-coffee drinks?",
      "How long for pickup?",
    ];
  }

  const detectedName = detectCustomerName(cleanedMessage);
  if (detectedName) {
    updatedMemory = { ...updatedMemory, customerName: detectedName };
    reply = reply
      ? `${reply} Waise ${detectedName}, aapke liye kya banaoon?`
      : `Great to meet you, ${detectedName}! Aapke naam se order hold kar raha hoon. Kya start karein?`;
  }

  const newLines = findItemsInMessage(cleanedMessage);
  if (newLines.length) {
    updatedMemory = {
      ...updatedMemory,
      order: mergeOrderLines(updatedMemory.order, newLines),
      lastIntent: "order",
    };

    const confirmations = newLines
      .map((line) => {
        const ack =
          politeAcknowledgements[
            Math.floor(Math.random() * politeAcknowledgements.length)
          ];
        const quantityText =
          line.quantity > 1 ? `${line.quantity} ${line.item.name}s` : line.item.name;
        return `${ack} ${quantityText} added.`;
      })
      .join(" ");

    const prompt =
      "Kya aapko koi pastry ya seasonal drink bhi try karni hai?";
    reply = reply ? `${reply} ${confirmations} ${prompt}` : `${confirmations} ${prompt}`;
    followUps = [
      "Suggest a pastry pairing",
      "That's all, summarize my order",
      "Add a cold brew too",
    ];
  }

  if (normalized.includes("recommend") || normalized.includes("suggest")) {
    const signature = menuSections[0].items[0];
    const cold = menuSections[1].items[0];
    reply = `Agar aapko creamy espresso pasand hai toh ${signature.name} try karein, ${signature.description.toLowerCase()} Price ${formatPrice(signature.price)}. Kuch refreshing chahiye toh ${cold.name} perfect hai.`;
    followUps = [
      `Add the ${signature.name}`,
      `Tell me about ${cold.name}`,
      "What are your desserts?",
    ];
    updatedMemory = { ...updatedMemory, lastIntent: "recommendation" };
  }

  if (
    normalized.includes("menu") ||
    normalized.includes("options") ||
    normalized.includes("have")
  ) {
    const focus = normalized.includes("cold")
      ? "cold"
      : normalized.includes("hot")
        ? "hot"
        : "all";
    reply = `Yeh raha hamara ${focus === "all" ? "pura" : focus} menu snapshot: ${summarizeMenu(
      focus === "all" ? "all" : (focus as "hot" | "cold"),
    )}`;
    followUps = [
      "Order the Velvet Latte",
      "Anything plant-based?",
      "What's sweet but not too heavy?",
    ];
    updatedMemory = { ...updatedMemory, lastIntent: "menu" };
  }

  if (
    normalized.includes("pickup") ||
    normalized.includes("ready") ||
    normalized.includes("collect")
  ) {
    const pickup = detectPickupTime(cleanedMessage);
    if (pickup) {
      updatedMemory = { ...updatedMemory, pickupTime: pickup };
      reply = `Noted, beverage ko ${pickup} tak ready rakhenge. Kisi aur cheez mein madad karun?`;
    } else {
      reply = `Abhi pickup window ${pickupWindows
        .slice(0, 3)
        .join(", ")} available hai. Kaunsa block reserve karoon?`;
    }
    followUps = [
      "Schedule for in 15 minutes",
      "Actually I'll drink here",
      "That's all, finalize my order",
    ];
  }

  if (
    normalized.includes("hours") ||
    normalized.includes("open") ||
    normalized.includes("timing")
  ) {
    reply = `Ham weekdays mein ${openingHours.weekday} tak open rehte hain aur weekends mein ${openingHours.weekend}. Early morning espressos always on!`;
    followUps = [
      "Can I pick up before 8?",
      "Do you serve breakfast?",
      "Book a table for two",
    ];
  }

  if (normalized.includes("location") || normalized.includes("where")) {
    reply =
      "Hum Bandra se 2 blocks upar, Turner Road pe hain. Landmark: old cinema ke saamne wali lane. Street parking available hai.";
    followUps = [
      "Do you have parking?",
      "How busy is it right now?",
      "Reserve a corner table",
    ];
  }

  if (normalized.includes("dessert") || normalized.includes("pastry")) {
    reply =
      "Aaj ka pastry counter mein salted caramel cruffins, almond croissants aur gluten-free citrus tea cake hai. Velvet Latte ke saath cruffin best jodi hai!";
    followUps = [
      "Add a salted caramel cruffin",
      "Any vegan dessert?",
      "That's all for now",
    ];
  }

  if (normalized.includes("cancel") || normalized.includes("clear")) {
    updatedMemory = {
      order: [],
      customerName: updatedMemory.customerName,
      pickupTime: undefined,
      lastIntent: "cancel",
    };
    reply =
      "Thik hai, maine order slate clear kar di. Aap naya combination try karna chahe toh bataiye.";
    followUps = [
      "Show me the seasonal drinks",
      "Recommend something light",
      "I'll grab a classic cappuccino",
    ];
  }

  if (
    normalized.includes("summary") ||
    normalized.includes("recap") ||
    normalized.includes("total") ||
    normalized.includes("check")
  ) {
    reply = createOrderSummary(updatedMemory);
    followUps = [
      "Add a pastry too",
      "Change pickup time",
      "Confirm the order",
    ];
  }

  if (normalized.includes("thank")) {
    reply =
      "Always a pleasure! Aap jab ready ho order confirm karne ke liye, bas bol dijiye. Aur koi sawaal ho toh poochiye.";
    followUps = [
      "That's all, finalize it",
      "Actually add one more drink",
      "What beans are you using?",
    ];
  }

  if (
    normalized.includes("confirm") ||
    normalized.includes("that's all") ||
    normalized.includes("finalize") ||
    normalized.includes("place the order")
  ) {
    if (!updatedMemory.order.length) {
      reply =
        "Order list abhi khali hai. Pehle kuch beverages add kar lete hain, phir main confirm karta hoon.";
      followUps = defaultSuggestions;
    } else {
      const summary = createOrderSummary(updatedMemory);
      reply = `${summary} Payment counter pe jab aap pahunchoge tab handle kar lenge. Kuch aur add karna hai kya?`;
      followUps = ["All good, see you soon", "Add cutlery please", "Any offers?"];
      updatedMemory = { ...updatedMemory, lastIntent: "confirmation" };
    }
  }

  if (!reply) {
    if (updatedMemory.order.length) {
      reply = `${createOrderSummary(updatedMemory)} Kuch aur experiment karna hai ya confirm kar du?`;
      followUps = [
        "Suggest something sweet",
        "That's all, confirm it",
        "Swap the latte for cold brew",
      ];
    } else {
      reply =
        politeFallback[Math.floor(Math.random() * politeFallback.length)];
      followUps = defaultSuggestions;
    }
  }

  return {
    reply,
    memory: updatedMemory,
    followUps,
  };
};

export const initialMemory: AgentMemory = {
  order: [],
  customerName: undefined,
  pickupTime: undefined,
  lastIntent: undefined,
};
