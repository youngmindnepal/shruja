// lib/graphql/context.js
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function createContext({ request }) {
  const session = await getServerSession(authOptions);
  return {
    user: session?.user || null,
    session,
    request,
  };
}
