const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const trimmed = (min, max, label = 'This field') => z.string().trim().min(min, `${label} is required.`).max(max);

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')
  .regex(/[a-z]/, 'Add a lowercase letter.')
  .regex(/[A-Z]/, 'Add an uppercase letter.')
  .regex(/\d/, 'Add a number.');

const register = z
  .object({
    firstName: trimmed(1, 50, 'First name'),
    lastName: trimmed(1, 50, 'Last name'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
    password,
    confirmPassword: z.string(),
    phone: z.string().trim().max(20).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });

const login = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

const forgot = z.object({ email: z.string().trim().toLowerCase().email() });
const reset = z.object({ password, confirmPassword: z.string() }).refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });

const profile = z.object({
  firstName: trimmed(1, 50).optional(),
  lastName: trimmed(1, 50).optional(),
  phone: z.string().trim().max(20).optional(),
  address: z.object({ line1: z.string().max(200).optional(), line2: z.string().max(200).optional(), city: z.string().max(80).optional(), state: z.string().max(80).optional(), postalCode: z.string().max(12).optional(), country: z.string().max(60).optional() }).optional(),
});

const address = z.object({
  fullName: trimmed(2, 100, 'Full name'),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{8,14}$/, 'Enter a valid phone number.'),
  line1: trimmed(3, 200, 'Address'),
  line2: z.string().trim().max(200).optional().default(''),
  city: trimmed(2, 80, 'City'),
  state: trimmed(2, 80, 'State'),
  postalCode: z.string().trim().regex(/^[A-Za-z0-9 -]{4,10}$/, 'Enter a valid PIN / postal code.'),
  country: z.string().trim().max(60).default('India'),
});

const createOrder = z.object({
  shippingAddress: address,
  billingAddress: address.optional(),
  couponCode: z.string().trim().max(40).optional(),
});

const cartAdd = z.object({ productId: objectId, quantity: z.coerce.number().int().min(1).max(10).default(1) });
const cartUpdate = z.object({ quantity: z.coerce.number().int().min(1).max(10) });
const cartMerge = z.object({ items: z.array(z.object({ productId: objectId, quantity: z.coerce.number().int().min(1).max(10) })).max(50) });

const reviewCreate = z.object({
  rating: z.coerce.number().int().min(1, 'Pick a star rating.').max(5),
  title: z.string().trim().max(100).optional(),
  reviewText: trimmed(5, 2000, 'Review'),
});

const productListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
  brand: z.string().trim().max(60).optional(),
  color: z.string().trim().max(30).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  deals: z.enum(['true', 'false']).optional(),
  ids: z.string().max(600).optional(),
  sort: z.enum(['relevance', 'newest', 'price_asc', 'price_desc', 'popular', 'rating']).optional(),
});

const productBody = z.object({
  name: trimmed(2, 160, 'Name'),
  description: trimmed(10, 4000, 'Description'),
  price: z.coerce.number().min(0),
  comparePrice: z.coerce.number().min(0).optional().nullable(),
  category: trimmed(2, 60, 'Category'),
  brand: z.string().trim().max(60).optional(),
  colors: z.array(z.string().trim().max(30)).max(12).optional(),
  sizes: z.array(z.string().trim().max(20)).max(12).optional(),
  stock: z.coerce.number().int().min(0),
  images: z.array(z.string().trim().max(500)).max(8).default([]),
  specs: z.array(z.object({ key: z.string().trim().max(60), value: z.string().trim().max(200) })).max(20).optional(),
  tags: z.array(z.string().trim().max(30)).max(15).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sku: trimmed(2, 40, 'SKU'),
});

const couponBody = z.object({
  code: z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, - or _.'),
  description: z.string().trim().max(200).optional(),
  type: z.enum(['percent', 'fixed']),
  value: z.coerce.number().min(0),
  maxDiscount: z.coerce.number().min(0).optional().nullable(),
  minOrderAmount: z.coerce.number().min(0).optional(),
  startsAt: z.coerce.date().optional().nullable(),
  expiresAt: z.coerce.date().optional().nullable(),
  usageLimit: z.coerce.number().int().min(0).optional().nullable(),
  active: z.boolean().optional(),
}).refine((c) => c.type !== 'percent' || c.value <= 100, { path: ['value'], message: 'A percentage cannot exceed 100.' });

const statusUpdate = z.object({
  status: z.enum(['Processing', 'Shipped', 'Delivered', 'Cancelled']),
  trackingNumber: z.string().trim().max(60).optional(),
  note: z.string().trim().max(200).optional(),
});

module.exports = { objectId, register, login, forgot, reset, profile, address, createOrder, cartAdd, cartUpdate, cartMerge, reviewCreate, productListQuery, productBody, couponBody, statusUpdate };
