import bcrypt from "bcryptjs";
import { MongoServerError, ObjectId } from "mongodb";
import type { User } from "../../../shared/types";
import type { Collections, UserDoc, WithObjectId } from "../db";
import { HttpError } from "../errors";

const BCRYPT_ROUNDS = 12;

/** Compared against when no account matches, so response time does not reveal which emails exist. */
const DECOY_HASH = bcrypt.hashSync(
  "no account has this password",
  BCRYPT_ROUNDS,
);

export function toUser(doc: UserDoc): User {
  return { email: doc.email, createdAt: doc.createdAt?.toISOString() ?? null };
}

export function createUserService({
  users,
  sessions,
  transactions,
  budgets,
  goals,
}: Collections) {
  async function verifyPassword(
    userId: string,
    password: string,
    field: string,
  ) {
    const user = await users.findOne({ _id: new ObjectId(userId) });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new HttpError(
        400,
        "validation_failed",
        "That password is not correct.",
        {
          [field]: "That password is not correct.",
        },
      );
    }
  }

  return {
    async register(
      email: string,
      password: string,
    ): Promise<WithObjectId<UserDoc>> {
      const doc = {
        email,
        password: await bcrypt.hash(password, BCRYPT_ROUNDS),
        createdAt: new Date(),
      };
      try {
        const { insertedId } = await users.insertOne(doc);
        return { ...doc, _id: insertedId };
      } catch (err) {
        // The unique index decides, so two simultaneous sign-ups cannot both succeed.
        if (err instanceof MongoServerError && err.code === 11000) {
          throw new HttpError(
            409,
            "email_taken",
            "An account with this email already exists.",
            {
              email: "An account with this email already exists.",
            },
          );
        }
        throw err;
      }
    },

    async authenticate(
      email: string,
      password: string,
    ): Promise<WithObjectId<UserDoc>> {
      const user =
        (await users.findOne({ email })) ??
        (await users.findOne({ email: email.toLowerCase() }));
      const matches = await bcrypt.compare(
        password,
        user?.password ?? DECOY_HASH,
      );
      if (!user || !matches) {
        throw new HttpError(
          401,
          "invalid_credentials",
          "That email and password do not match.",
        );
      }
      return user;
    },

    findById(userId: string) {
      return users.findOne({ _id: new ObjectId(userId) });
    },

    async changePassword(
      userId: string,
      currentPassword: string,
      newPassword: string,
    ) {
      await verifyPassword(userId, currentPassword, "currentPassword");
      const password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      await users.updateOne(
        { _id: new ObjectId(userId) },
        { $set: { password } },
      );
    },

    /**
     * Sessions go first so nothing new can be written; the account goes last, so
     * after a failure part-way the person can sign in and delete it again.
     */
    async deleteAccount(userId: string, password: string) {
      await verifyPassword(userId, password, "password");
      await sessions.deleteMany({ userId });
      await transactions.deleteMany({ userId });
      await budgets.deleteMany({ userId });
      await goals.deleteMany({ userId });
      await users.deleteOne({ _id: new ObjectId(userId) });
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
