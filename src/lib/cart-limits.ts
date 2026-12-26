/** Shared by browser and server. Kept free of Zod, which would add to every page. */
export const MAX_QUANTITY = 99;
export const MAX_CART_LINES = 50;
export const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;
