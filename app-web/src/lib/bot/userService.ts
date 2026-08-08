import { prisma } from "../prisma";

export interface TelegramLinkedUser {
  id: string;
  name: string | null;
  role: string;
  householdId: string;
  telegramUserId: string;
}

export async function findUserByTelegramId(
  telegramUserId: string
): Promise<TelegramLinkedUser | null> {
  const user = await prisma.user.findFirst({
    where: {
      telegramUserId,
      deletedAt: null,
    },
  });
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    householdId: user.householdId!,
    telegramUserId: user.telegramUserId!,
  };
}

export async function linkTelegramToUser(
  telegramUserId: string,
  email: string
): Promise<{ linked: TelegramLinkedUser; previousName?: string | null } | null> {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
  });
  if (!user) return null;

  const previous = await prisma.user.findFirst({
    where: { telegramUserId, deletedAt: null },
  });

  if (previous && previous.id !== user.id) {
    await prisma.user.update({
      where: { id: previous.id },
      data: { telegramUserId: null },
    });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { telegramUserId },
  });

  return {
    linked: {
      id: updated.id,
      name: updated.name,
      role: updated.role,
      householdId: updated.householdId!,
      telegramUserId: updated.telegramUserId!,
    },
    previousName: previous && previous.id !== user.id ? previous.name : null,
  };
}
