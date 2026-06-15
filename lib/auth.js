// lib/auth.js
import { prisma } from '@/lib/prisma';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';

// Constants outside to avoid recreation
const isProduction = process.env.NODE_ENV === 'production';

export const authOptions = {
  // Fixed: strategy/maxAge should be inside `session` object, not top-level
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 Days
  },

  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },

  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        // Early return pattern
        if (!credentials?.email || !credentials?.password) return null;

        const email = credentials.email.toLowerCase();

        try {
          const user = await prisma.user.findUnique({
            where: { email },
            select: {
              id: true,
              name: true,
              email: true,
              password: true,
              phone: true,
              address: true,
              profilePicture: true,
              status: true,
              needsPasswordReset: true,
              createdAt: true,
            },
          });

          // Combined check for speed
          if (!user?.password || user.status !== 'active') return null;

          const isValid = await bcrypt.compare(
            credentials.password,
            user.password
          );
          if (!isValid) return null;

          // Destructure once
          const { password: _, ...safeUser } = user;
          return {
            ...safeUser,
            needsPasswordReset: safeUser.needsPasswordReset ?? false,
          };
        } catch (error) {
          // Only log in development
          if (!isProduction) console.error('Auth error:', error);
          return null;
        }
      },
    }),
  ],

  callbacks: {
    // Make jwt synchronous for better performance
    jwt({ token, user, trigger, session }) {
      // Initial sign-in
      if (user) {
        Object.assign(token, user);
        return token;
      }

      // Session updates from client
      if (trigger === 'update' && session) {
        Object.assign(token, session);
      }

      return token;
    },

    // Make session synchronous
    session({ session, token }) {
      if (session.user && token) {
        session.user = {
          id: token.id,
          name: token.name,
          email: token.email,
          phone: token.phone,
          address: token.address,
          profilePicture: token.profilePicture,
          status: token.status,
          needsPasswordReset: token.needsPasswordReset,
          createdAt: token.createdAt,
        };
      }
      return session;
    },
  },

  events: {
    signOut({ token }) {
      if (!isProduction) console.log('🔐 Logout:', token?.email);
    },
    signIn({ user }) {
      if (!isProduction) console.log('👤 Login:', user?.email);
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
  debug: false,
  useSecureCookies: isProduction,
};
