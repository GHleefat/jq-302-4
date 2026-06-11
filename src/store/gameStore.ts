import { create } from "zustand";
import type {
  GameState,
  TradeRecord,
  Notification,
  NotificationType,
} from "../types";
import { initialItems } from "../data/items";
import { getStallByLevel, stallLevels } from "../data/stalls";
import { getWeatherByType, getRandomWeather } from "../data/weather";
import {
  generateCustomer,
  calculateInitialOffer,
  generateCustomerMessage,
  generateCounterOffer,
  pickRandomItem,
  generateBundleOffer,
  generateBundleMessage,
  calculateBundleCounterOffer,
} from "../utils/gameLogic";

interface GameActions {
  acceptOffer: () => void;
  rejectOffer: () => void;
  makeCounterOffer: (price: number) => void;
  upgradeStall: () => void;
  spawnCustomer: () => void;
  resetGame: () => void;
  setCounterOfferPrice: (price: number) => void;
  toggleCounterOffer: () => void;
  updateItemPrice: (itemId: string, newPrice: number) => void;
  addNotification: (
    type: NotificationType,
    title: string,
    message: string,
  ) => void;
  removeNotification: (id: string) => void;
  changeWeather: () => void;
  acceptBundleOffer: () => void;
  rejectBundleOffer: () => void;
  makeBundleCounterOffer: (price: number) => void;
}

type GameStore = GameState & GameActions;

const initialState: GameState = {
  money: 200,
  stallLevel: 1,
  items: [...initialItems],
  tradeHistory: [],
  currentCustomer: null,
  currentItem: null,
  currentOffer: 0,
  bargainingRound: 0,
  isNegotiating: false,
  customerMessage: "",
  showCounterOffer: false,
  counterOfferPrice: 0,
  notifications: [],
  weather: "sunny",
  isBundleOffer: false,
  bundleOffer: null,
  bundleItems: [],
};

export const useGameStore = create<GameStore>((set, get) => ({
  ...initialState,

  addNotification: (type: NotificationType, title: string, message: string) => {
    const id = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const notification: Notification = { id, type, title, message };
    set((state) => ({
      notifications: [...state.notifications, notification],
    }));

    setTimeout(() => {
      get().removeNotification(id);
    }, 3500);
  },

  removeNotification: (id: string) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    }));
  },

  updateItemPrice: (itemId: string, newPrice: number) => {
    if (newPrice <= 0) return;

    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, listPrice: newPrice } : item,
      ),
    }));

    const item = get().items.find((i) => i.id === itemId);
    if (item) {
      get().addNotification(
        "success",
        "标价已更新",
        `${item.name} 的新标价为 ¥${newPrice}`,
      );
    }
  },

  spawnCustomer: () => {
    const state = get();
    if (state.isNegotiating) return;

    const item = pickRandomItem(state.items);
    if (!item) return;

    const stall = getStallByLevel(state.stallLevel);
    const weather = getWeatherByType(state.weather);
    const totalPriceBonus = stall.priceBonus + weather.priceModifier;

    const availableItems = state.items.filter((i) => !i.isSold);
    const isBundle = availableItems.length >= 2 && Math.random() < 0.25;

    if (isBundle) {
      const secondItem = pickRandomItem(
        availableItems.filter((i) => i.id !== item.id),
      );
      if (secondItem) {
        const bundleOffer = generateBundleOffer(
          [item, secondItem],
          totalPriceBonus,
        );
        const customer = generateCustomer(
          bundleOffer.totalListPrice,
          totalPriceBonus,
        );
        const message = generateBundleMessage(customer, bundleOffer, 1, true);
        const priceMessage = generateBundleMessage(
          customer,
          bundleOffer,
          1,
          false,
        );

        set({
          currentCustomer: customer,
          currentItem: item,
          currentOffer: bundleOffer.bundlePrice,
          bargainingRound: 1,
          isNegotiating: true,
          customerMessage: `${message} ${priceMessage}`,
          showCounterOffer: false,
          counterOfferPrice: bundleOffer.totalListPrice,
          isBundleOffer: true,
          bundleOffer,
          bundleItems: [item, secondItem],
        });
        return;
      }
    }

    const customer = generateCustomer(item.listPrice, totalPriceBonus);
    const initialOffer = calculateInitialOffer(customer, item);
    const message = generateCustomerMessage(
      customer,
      item,
      initialOffer,
      1,
      true,
    );
    const priceMessage = generateCustomerMessage(
      customer,
      item,
      initialOffer,
      1,
      false,
    );

    set({
      currentCustomer: customer,
      currentItem: item,
      currentOffer: initialOffer,
      bargainingRound: 1,
      isNegotiating: true,
      customerMessage: `${message} ${priceMessage}`,
      showCounterOffer: false,
      counterOfferPrice: item.listPrice,
      isBundleOffer: false,
      bundleOffer: null,
      bundleItems: [],
    });
  },

  acceptOffer: () => {
    const state = get();
    if (!state.currentCustomer) return;

    if (state.isBundleOffer && state.bundleItems.length >= 2) {
      const totalCost = state.bundleItems.reduce(
        (sum, item) => sum + item.costPrice,
        0,
      );
      const profit = state.currentOffer - totalCost;
      const records: TradeRecord[] = state.bundleItems.map((item, index) => ({
        id: `trade-${Date.now()}-${index}`,
        itemId: item.id,
        itemName: item.name,
        salePrice: Math.floor(
          (state.currentOffer * item.listPrice) /
            state.bundleOffer!.totalListPrice,
        ),
        profit:
          Math.floor(
            (state.currentOffer * item.listPrice) /
              state.bundleOffer!.totalListPrice,
          ) - item.costPrice,
        customerName: state.currentCustomer!.name,
        customerEmoji: state.currentCustomer!.emoji,
        timestamp: Date.now(),
      }));

      set((state) => ({
        money: state.money + state.currentOffer,
        items: state.items.map((item) =>
          state.bundleItems.some((bi) => bi.id === item.id)
            ? { ...item, isSold: true }
            : item,
        ),
        tradeHistory: [...records, ...state.tradeHistory],
        currentCustomer: null,
        currentItem: null,
        currentOffer: 0,
        bargainingRound: 0,
        isNegotiating: false,
        customerMessage: "",
        showCounterOffer: false,
        isBundleOffer: false,
        bundleOffer: null,
        bundleItems: [],
      }));

      get().addNotification(
        "success",
        "🎊 组合交易成功！",
        `${state.bundleItems.map((i) => i.name).join(" + ")} 共 ¥${state.currentOffer}，总利润 ¥${profit}`,
      );
      return;
    }

    if (!state.currentItem) return;

    const profit = state.currentOffer - state.currentItem.costPrice;

    const record: TradeRecord = {
      id: `trade-${Date.now()}`,
      itemId: state.currentItem.id,
      itemName: state.currentItem.name,
      salePrice: state.currentOffer,
      profit,
      customerName: state.currentCustomer.name,
      customerEmoji: state.currentCustomer.emoji,
      timestamp: Date.now(),
    };

    set((state) => ({
      money: state.money + state.currentOffer,
      items: state.items.map((item) =>
        item.id === state.currentItem?.id ? { ...item, isSold: true } : item,
      ),
      tradeHistory: [record, ...state.tradeHistory],
      currentCustomer: null,
      currentItem: null,
      currentOffer: 0,
      bargainingRound: 0,
      isNegotiating: false,
      customerMessage: "",
      showCounterOffer: false,
      isBundleOffer: false,
      bundleOffer: null,
      bundleItems: [],
    }));

    get().addNotification(
      "success",
      "🎉 交易成功！",
      `${state.currentItem.name} 以 ¥${state.currentOffer} 售出，利润 ¥${profit}${profit >= 0 ? " (+)" : " (-"}${Math.round((profit / state.currentItem.costPrice) * 100)}%)`,
    );
  },

  rejectOffer: () => {
    const state = get();
    const customerName = state.currentCustomer?.name;
    const itemDesc = state.isBundleOffer
      ? state.bundleItems.map((i) => i.name).join(" + ")
      : state.currentItem?.name;

    set({
      currentCustomer: null,
      currentItem: null,
      currentOffer: 0,
      bargainingRound: 0,
      isNegotiating: false,
      customerMessage: "",
      showCounterOffer: false,
      isBundleOffer: false,
      bundleOffer: null,
      bundleItems: [],
    });

    if (itemDesc && customerName) {
      get().addNotification(
        "info",
        "生意没谈成",
        `${customerName}没有买下${itemDesc}，再等等其他顾客吧`,
      );
    }
  },

  makeCounterOffer: (price: number) => {
    const state = get();
    if (!state.currentCustomer) return;

    if (
      state.isBundleOffer &&
      state.bundleOffer &&
      state.bundleItems.length >= 2
    ) {
      const result = calculateBundleCounterOffer(
        state.currentCustomer,
        state.bundleOffer,
        price,
        state.currentOffer,
        state.bargainingRound + 1,
      );

      if (result.accepted) {
        const totalCost = state.bundleItems.reduce(
          (sum, item) => sum + item.costPrice,
          0,
        );
        const profit = price - totalCost;
        const records: TradeRecord[] = state.bundleItems.map((item, index) => ({
          id: `trade-${Date.now()}-${index}`,
          itemId: item.id,
          itemName: item.name,
          salePrice: Math.floor(
            (price * item.listPrice) / state.bundleOffer!.totalListPrice,
          ),
          profit:
            Math.floor(
              (price * item.listPrice) / state.bundleOffer!.totalListPrice,
            ) - item.costPrice,
          customerName: state.currentCustomer!.name,
          customerEmoji: state.currentCustomer!.emoji,
          timestamp: Date.now(),
        }));

        set((state) => ({
          money: state.money + price,
          items: state.items.map((item) =>
            state.bundleItems.some((bi) => bi.id === item.id)
              ? { ...item, isSold: true }
              : item,
          ),
          tradeHistory: [...records, ...state.tradeHistory],
          currentCustomer: null,
          currentItem: null,
          currentOffer: 0,
          bargainingRound: 0,
          isNegotiating: false,
          customerMessage: "成交！",
          showCounterOffer: false,
          isBundleOffer: false,
          bundleOffer: null,
          bundleItems: [],
        }));

        get().addNotification(
          "success",
          "🎊 组合交易成功！",
          `${state.bundleItems.map((i) => i.name).join(" + ")} 共 ¥${price}，总利润 ¥${profit}`,
        );
      } else if (result.left) {
        const itemDesc = state.bundleItems.map((i) => i.name).join(" + ");
        const customerName = state.currentCustomer.name;

        set({
          currentCustomer: null,
          currentItem: null,
          currentOffer: 0,
          bargainingRound: 0,
          isNegotiating: false,
          customerMessage: "顾客摇了摇头，走了...",
          showCounterOffer: false,
          isBundleOffer: false,
          bundleOffer: null,
          bundleItems: [],
        });

        get().addNotification(
          "warning",
          "顾客走了 😔",
          `${customerName}觉得价格不合适，没有买下${itemDesc}`,
        );

        setTimeout(() => {
          set({ customerMessage: "" });
        }, 2000);
      } else {
        const newRound = state.bargainingRound + 1;
        const newBundleOffer = {
          ...state.bundleOffer,
          bundlePrice: result.newOffer,
        };
        const message = generateBundleMessage(
          state.currentCustomer,
          newBundleOffer,
          newRound,
          false,
        );

        set({
          currentOffer: result.newOffer,
          bargainingRound: newRound,
          customerMessage: message,
          showCounterOffer: false,
          counterOfferPrice: state.bundleOffer.totalListPrice,
          bundleOffer: newBundleOffer,
        });
      }
      return;
    }

    if (!state.currentItem) return;

    const result = generateCounterOffer(
      state.currentCustomer,
      state.currentItem,
      price,
      state.currentOffer,
      state.bargainingRound + 1,
    );

    if (result.accepted) {
      const profit = price - state.currentItem.costPrice;
      const record: TradeRecord = {
        id: `trade-${Date.now()}`,
        itemId: state.currentItem.id,
        itemName: state.currentItem.name,
        salePrice: price,
        profit,
        customerName: state.currentCustomer.name,
        customerEmoji: state.currentCustomer.emoji,
        timestamp: Date.now(),
      };

      set((state) => ({
        money: state.money + price,
        items: state.items.map((item) =>
          item.id === state.currentItem?.id ? { ...item, isSold: true } : item,
        ),
        tradeHistory: [record, ...state.tradeHistory],
        currentCustomer: null,
        currentItem: null,
        currentOffer: 0,
        bargainingRound: 0,
        isNegotiating: false,
        customerMessage: "成交！",
        showCounterOffer: false,
        isBundleOffer: false,
        bundleOffer: null,
        bundleItems: [],
      }));

      get().addNotification(
        "success",
        "🎉 交易成功！",
        `${state.currentItem.name} 以 ¥${price} 售出，利润 ¥${profit}${profit >= 0 ? " (+)" : " (-"}${Math.round((profit / state.currentItem.costPrice) * 100)}%)`,
      );
    } else if (result.left) {
      const itemName = state.currentItem.name;
      const customerName = state.currentCustomer.name;

      set({
        currentCustomer: null,
        currentItem: null,
        currentOffer: 0,
        bargainingRound: 0,
        isNegotiating: false,
        customerMessage: "顾客摇了摇头，走了...",
        showCounterOffer: false,
        isBundleOffer: false,
        bundleOffer: null,
        bundleItems: [],
      });

      get().addNotification(
        "warning",
        "顾客走了 😔",
        `${customerName}觉得价格不合适，没有买下${itemName}`,
      );

      setTimeout(() => {
        set({ customerMessage: "" });
      }, 2000);
    } else {
      const newRound = state.bargainingRound + 1;
      const message = generateCustomerMessage(
        state.currentCustomer,
        state.currentItem,
        result.newOffer,
        newRound,
        false,
      );

      set({
        currentOffer: result.newOffer,
        bargainingRound: newRound,
        customerMessage: message,
        showCounterOffer: false,
        counterOfferPrice: state.currentItem.listPrice,
      });
    }
  },

  upgradeStall: () => {
    const state = get();
    const nextLevel = state.stallLevel + 1;
    const nextStall = stallLevels.find((s) => s.level === nextLevel);

    if (!nextStall) {
      get().addNotification(
        "info",
        "已达最高级",
        "你的摊位已经是VIP专属区啦！",
      );
      return;
    }

    if (state.money < nextStall.cost) {
      get().addNotification(
        "error",
        "资金不足",
        `还差 ¥${nextStall.cost - state.money} 才能升级到${nextStall.name}`,
      );
      return;
    }

    set((state) => ({
      money: state.money - nextStall.cost,
      stallLevel: nextLevel,
    }));

    get().addNotification(
      "success",
      "🎊 摊位升级成功！",
      `恭喜升级到${nextStall.name}！客流+${Math.round(nextStall.customerRateBonus * 100)}%，售价+${Math.round(nextStall.priceBonus * 100)}%`,
    );
  },

  resetGame: () => {
    set({ ...initialState, items: [...initialItems] });
  },

  setCounterOfferPrice: (price: number) => {
    set({ counterOfferPrice: price });
  },

  toggleCounterOffer: () => {
    set((state) => ({ showCounterOffer: !state.showCounterOffer }));
  },

  changeWeather: () => {
    const newWeather = getRandomWeather();
    const oldWeather = getWeatherByType(get().weather);

    set({ weather: newWeather.type });

    get().addNotification(
      "info",
      `${newWeather.emoji} 天气变化`,
      `${oldWeather.name} → ${newWeather.name}，${newWeather.description}`,
    );
  },

  acceptBundleOffer: () => {
    get().acceptOffer();
  },

  rejectBundleOffer: () => {
    get().rejectOffer();
  },

  makeBundleCounterOffer: (price: number) => {
    get().makeCounterOffer(price);
  },
}));
