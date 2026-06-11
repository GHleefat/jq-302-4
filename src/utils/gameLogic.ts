import type {
  Item,
  Customer,
  CustomerPersonality,
  BundleOffer,
} from "../types";
import { customerTemplates } from "../data/customers";
import { pickRandom, randomFloat } from "./format";

export const generateCustomer = (
  itemListPrice: number,
  stallPriceBonus: number,
): Customer => {
  const personalities: CustomerPersonality[] = [
    "friendly",
    "tough",
    "hurried",
    "picky",
  ];
  const personality = pickRandom(personalities);
  const templates = customerTemplates[personality];
  const template = pickRandom(templates);

  const baseMinBudget = itemListPrice * 0.4;
  const baseMaxBudget = itemListPrice * (1.0 + stallPriceBonus);

  const minBudget = Math.floor(baseMinBudget * randomFloat(0.8, 1.2));
  const maxBudget = Math.floor(baseMaxBudget * randomFloat(0.9, 1.3));

  return {
    id: `customer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    ...template,
    minBudget: Math.min(minBudget, maxBudget),
    maxBudget: Math.max(minBudget, maxBudget),
  };
};

export const calculateInitialOffer = (
  customer: Customer,
  item: Item,
): number => {
  const listPrice = item.listPrice;

  let offerFactor: number;
  switch (customer.personality) {
    case "friendly":
      offerFactor = randomFloat(0.6, 0.85);
      break;
    case "tough":
      offerFactor = randomFloat(0.4, 0.65);
      break;
    case "hurried":
      offerFactor = randomFloat(0.65, 0.8);
      break;
    case "picky":
      offerFactor = randomFloat(0.45, 0.7);
      break;
    default:
      offerFactor = randomFloat(0.5, 0.75);
  }

  let offer = Math.floor(listPrice * offerFactor);
  offer = Math.max(offer, customer.minBudget);
  offer = Math.min(offer, customer.maxBudget);

  return offer;
};

export const generateCustomerMessage = (
  customer: Customer,
  item: Item,
  offer: number,
  round: number,
  isCounterOffer: boolean,
): string => {
  if (isCounterOffer && round === 1) {
    const greetings = [
      `你好！我对这个${item.name}很感兴趣~`,
      `嘿，这个${item.name}看起来不错！`,
      `老板，这个${item.name}怎么卖？`,
      `哇，${item.name}！我找了好久了。`,
    ];
    return pickRandom(greetings);
  }

  if (round === 1) {
    const messages = [
      `我出${offer}块，怎么样？`,
      `${offer}块卖不卖？`,
      `能不能便宜点？${offer}块行不？`,
      `我预算只有${offer}块左右...`,
      `给个优惠价吧，${offer}块？`,
    ];
    return pickRandom(messages);
  }

  const reactionMessages = {
    friendly: [
      `嗯...${offer}块有点低啊`,
      `这个价格嘛...让我想想`,
      `能不能再加点？`,
    ],
    tough: [`这价也太高了吧！`, `不可能！太贵了！`, `你这是抢钱啊！`],
    hurried: [
      `行就行，不行我走了`,
      `能不能快点？我赶时间`,
      `痛快一点，${offer}块卖不卖？`,
    ],
    picky: [
      `这东西不值这个价`,
      `我看看别的地方有没有更便宜的`,
      `成色也就那样，不值这么多`,
    ],
  };

  const messages = reactionMessages[customer.personality];
  return pickRandom(messages);
};

export const generateCounterOffer = (
  customer: Customer,
  item: Item,
  playerOffer: number,
  currentOffer: number,
  round: number,
): { newOffer: number; accepted: boolean; left: boolean } => {
  if (playerOffer <= customer.maxBudget) {
    const acceptChance = 1 - customer.bargainingToughness * 0.5;
    if (Math.random() < acceptChance || round >= customer.maxRounds) {
      return { newOffer: playerOffer, accepted: true, left: false };
    }
  }

  if (round >= customer.maxRounds) {
    return { newOffer: currentOffer, accepted: false, left: true };
  }

  const gap = playerOffer - currentOffer;
  const concessionRatio = 0.3 + customer.bargainingToughness * 0.3;
  let newOffer = Math.floor(currentOffer + gap * concessionRatio);

  newOffer = Math.max(newOffer, customer.minBudget);
  newOffer = Math.min(newOffer, customer.maxBudget);
  newOffer = Math.min(newOffer, playerOffer);

  if (newOffer === currentOffer || newOffer >= playerOffer) {
    if (Math.random() < customer.bargainingToughness * 0.3) {
      return { newOffer: currentOffer, accepted: false, left: true };
    }
  }

  const maxReached = newOffer >= customer.maxBudget * 0.95;
  if (maxReached && round >= customer.maxRounds - 1) {
    return { newOffer: newOffer, accepted: false, left: true };
  }

  return { newOffer, accepted: false, left: false };
};

export const pickRandomItem = (items: Item[]): Item | null => {
  const availableItems = items.filter((item) => !item.isSold);
  if (availableItems.length === 0) return null;
  return pickRandom(availableItems);
};

export const getCustomerSpawnInterval = (
  stallBonus: number,
  weatherModifier: number = 0,
): number => {
  const baseInterval = 8000;
  const minInterval = 3000;
  const totalBonus = stallBonus + weatherModifier;
  const interval = baseInterval / (1 + totalBonus);
  return Math.max(interval, minInterval);
};

export const generateBundleOffer = (
  items: Item[],
  priceBonus: number = 0,
): BundleOffer => {
  const totalListPrice = items.reduce((sum, item) => sum + item.listPrice, 0);
  const totalCostPrice = items.reduce((sum, item) => sum + item.costPrice, 0);

  const discountRate = 0.15 + randomFloat(0, 0.1);
  const bundlePrice = Math.floor(totalListPrice * (1 - discountRate) * (1 + priceBonus * 0.5));

  return {
    items,
    totalListPrice,
    discountRate,
    bundlePrice,
    totalCostPrice,
  };
};

export const generateBundleMessage = (
  customer: Customer,
  bundleOffer: BundleOffer,
  round: number,
  isGreeting: boolean,
): string => {
  const itemNames = bundleOffer.items.map((i) => i.name).join(" 和 ");

  if (isGreeting && round === 1) {
    const greetings = [
      `你好！我对${itemNames}都很感兴趣~`,
      `嘿，这${bundleOffer.items.length}件东西能一起卖吗？`,
      `老板，这${bundleOffer.items.length}件我都想要，有优惠吗？`,
      `哇，${itemNames}！打包买能不能便宜点？`,
    ];
    return pickRandom(greetings);
  }

  if (round === 1) {
    const messages = [
      `两件一起我出${bundleOffer.bundlePrice}块，怎么样？`,
      `打包价${bundleOffer.bundlePrice}块卖不卖？`,
      `一起买的话，${bundleOffer.bundlePrice}块行不？`,
      `我打包要了，${bundleOffer.bundlePrice}块可以吗？`,
      `给个打包优惠吧，${bundleOffer.bundlePrice}块？`,
    ];
    return pickRandom(messages);
  }

  const reactionMessages = {
    friendly: [
      `嗯...${bundleOffer.bundlePrice}块有点低啊`,
      `这个打包价嘛...让我想想`,
      `能不能再加点？两件呢`,
    ],
    tough: [
      `这打包价也太高了吧！`,
      `不可能！太贵了！`,
      `你这是抢钱啊！两件一起还这么贵？`,
    ],
    hurried: [
      `行就行，不行我走了`,
      `能不能快点？我赶时间`,
      `痛快一点，${bundleOffer.bundlePrice}块卖不卖？`,
    ],
    picky: [
      `这两件加起来不值这个价`,
      `我看看别的地方有没有更便宜的`,
      `成色也就那样，不值这么多打包价`,
    ],
  };

  const messages = reactionMessages[customer.personality];
  return pickRandom(messages);
};

export const calculateBundleCounterOffer = (
  customer: Customer,
  bundleOffer: BundleOffer,
  playerOffer: number,
  currentOffer: number,
  round: number,
): { newOffer: number; accepted: boolean; left: boolean } => {
  if (playerOffer <= customer.maxBudget) {
    const acceptChance = 1 - customer.bargainingToughness * 0.5;
    if (Math.random() < acceptChance || round >= customer.maxRounds) {
      return { newOffer: playerOffer, accepted: true, left: false };
    }
  }

  if (round >= customer.maxRounds) {
    return { newOffer: currentOffer, accepted: false, left: true };
  }

  const gap = playerOffer - currentOffer;
  const concessionRatio = 0.3 + customer.bargainingToughness * 0.3;
  let newOffer = Math.floor(currentOffer + gap * concessionRatio);

  newOffer = Math.max(newOffer, customer.minBudget);
  newOffer = Math.min(newOffer, customer.maxBudget);
  newOffer = Math.min(newOffer, playerOffer);

  if (newOffer === currentOffer || newOffer >= playerOffer) {
    if (Math.random() < customer.bargainingToughness * 0.3) {
      return { newOffer: currentOffer, accepted: false, left: true };
    }
  }

  const maxReached = newOffer >= customer.maxBudget * 0.95;
  if (maxReached && round >= customer.maxRounds - 1) {
    return { newOffer: newOffer, accepted: false, left: true };
  }

  return { newOffer, accepted: false, left: false };
};
