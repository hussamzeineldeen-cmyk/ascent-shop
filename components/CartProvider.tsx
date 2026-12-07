'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartItem } from '../lib/cart';

const STORAGE_KEY = 'ascent-cart-v1';
interface CartContextValue {
  items: CartItem[];
  ready: boolean;
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { version?: number; items?: CartItem[] };
        if (parsed.version === 1 && Array.isArray(parsed.items)) setItems(parsed.items);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, items }));
  }, [items, ready]);

  const addItem = useCallback((item: CartItem) => setItems((current) => [...current, item]), []);
  const removeItem = useCallback((id: string) => setItems((current) => current.filter((item) => item.id !== id)), []);
  const setQuantity = useCallback((id: string, quantity: number) => {
    const bounded = Math.max(1, Math.min(50, Math.floor(quantity) || 1));
    setItems((current) => current.map((item) => item.id === id ? { ...item, quantity: bounded } : item));
  }, []);
  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(() => ({ items, ready, addItem, removeItem, setQuantity, clearCart }), [items, ready, addItem, removeItem, setQuantity, clearCart]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider.');
  return context;
}
