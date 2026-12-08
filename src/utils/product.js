// src/utils/product.js

// A product is a "set" if the word "set" appears anywhere in its name
export const isSetProduct = p => /set/i.test(p.name || '');

export const getMinPrice = p =>
  p.sizes?.length ? Math.min(...p.sizes.map(s => Number(s.price))) : null;

// stock may arrive as a string ("0"), so always coerce with Number()
export const isProductOutOfStock = p =>
  !p.sizes?.length || p.sizes.every(s => Number(s.stock) <= 0);
