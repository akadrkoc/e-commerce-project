import { beforeEach, describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { CartProvider, useCart } from "@/context/CartContext";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <CartProvider>{children}</CartProvider>
);

const mockProduct = {
  id: "1",
  name: "Ethiopia Yirgacheffe",
  priceCents: 1899,
  image: "/coffee.jpg",
};

describe("CartContext", () => {
  beforeEach(() => localStorage.clear());

  it("starts with an empty cart", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toHaveLength(0);
    expect(result.current.totalCents).toBe(0);
    expect(result.current.totalItems).toBe(0);
  });

  it("adds an item to the cart", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].name).toBe("Ethiopia Yirgacheffe");
    expect(result.current.items[0].quantity).toBe(1);
  });

  it("increments quantity when adding the same item twice", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.addItem(mockProduct));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(2);
  });

  it("removes an item from the cart", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.removeItem("1"));

    expect(result.current.items).toHaveLength(0);
  });

  it("updates quantity", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.updateQuantity("1", 5));

    expect(result.current.items[0].quantity).toBe(5);
  });

  it("removes item when quantity is set to 0", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.updateQuantity("1", 0));

    expect(result.current.items).toHaveLength(0);
  });

  it("calculates total price correctly", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.addItem({ ...mockProduct, id: "2", name: "Decaf", priceCents: 1500 }));

    expect(result.current.totalCents).toBe(3399);
    expect(result.current.totalItems).toBe(2);
  });

  it("clears the cart", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.clearCart());

    expect(result.current.items).toHaveLength(0);
    expect(result.current.totalCents).toBe(0);
  });

  it("never exceeds the maximum quantity", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.updateQuantity("1", 500));
    act(() => result.current.addItem(mockProduct));

    expect(result.current.items[0].quantity).toBe(99);
  });

  it("restores the cart after a reload", () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => first.result.current.addItem(mockProduct));
    first.unmount();

    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toEqual([{ ...mockProduct, quantity: 1 }]);
  });

  it.each([
    ["malformed JSON", "{"],
    ["the wrong shape", '{"id":"1"}'],
    ["a negative quantity", JSON.stringify([{ ...mockProduct, quantity: -1 }])],
    ["a fractional price", JSON.stringify([{ ...mockProduct, priceCents: 0.5, quantity: 1 }])],
  ])("ignores stored data with %s", (_, stored) => {
    localStorage.setItem("coffeein.cart.v1", stored);
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toEqual([]);
  });

  it("applies new prices, drops unavailable products and says so", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(mockProduct));
    act(() => result.current.addItem({ ...mockProduct, id: "2", name: "Decaf" }));
    act(() => result.current.updateQuantity("1", 3));
    act(() =>
      result.current.applyQuote({
        items: [{ ...mockProduct, priceCents: 2000, quantity: 1 }],
        unavailable: ["2"],
        totalCents: 2000,
      })
    );

    expect(result.current.totalCents).toBe(6000);
    expect(result.current.items).toHaveLength(1);
    expect(result.current.notice).toContain("removed: Decaf");
    expect(result.current.notice).toContain("Price updated: Ethiopia Yirgacheffe");
  });
});
