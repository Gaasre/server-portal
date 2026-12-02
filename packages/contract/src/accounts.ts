import { oc } from '@orpc/contract';
import { z } from 'zod';

export const Role = z.enum(['admin', 'member']);
export type Role = z.infer<typeof Role>;

export const Account = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: Role,
});
export type Account = z.infer<typeof Account>;

export const Member = Account.extend({
  signInAllowed: z.boolean(),
  createdAt: z.number(),
});
export type Member = z.infer<typeof Member>;

export const Password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.');

export const NewAccount = z.object({
  name: z.string().trim().min(1, 'Add a name.').max(60, 'Use at most 60 characters.'),
  email: z.string().trim().toLowerCase().pipe(z.email('This is not an email address.')),
  password: Password,
});
export type NewAccount = z.infer<typeof NewAccount>;

const ById = z.object({ id: z.string() });

export const setup = {
  /** Public. True while no account exists, which is when the setup screen shows. */
  status: oc.output(z.object({ needed: z.boolean() })),
  /** Public, and works only once: creates the one admin. */
  createAdmin: oc.input(NewAccount).output(Account),
};

export const me = {
  get: oc.output(Account),
  changePassword: oc.input(z.object({ currentPassword: z.string().min(1), newPassword: Password })),
};

export const members = {
  list: oc.output(z.array(Member)),
  create: oc.input(NewAccount).output(Member),
  setPassword: oc.input(ById.extend({ password: Password })),
  setSignIn: oc.input(ById.extend({ allowed: z.boolean() })),
  remove: oc.input(ById),
};
